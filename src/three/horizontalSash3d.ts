import * as THREE from 'three';
import { EmberSystem3D } from './dragon3d';
import { LiveElementalPalette } from './liveThemePalette';

const HORIZ_RIBBON_SEGMENTS = 48;

const HORIZ_BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HORIZ_BEAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uBoost;
  uniform float uPulseX;
  uniform vec3 uColorDeep;
  uniform vec3 uColorMain;
  uniform vec3 uColorHot;
  varying vec2 vUv;

  void main() {
    float waveA = sin(vUv.x * 18.0 - uTime * 3.8) * 0.5 + 0.5;
    float waveB = sin(vUv.x * 31.0 + uTime * 5.2) * 0.5 + 0.5;
    float plasma = 0.45 + 0.55 * (waveA * 0.65 + waveB * 0.35);

    float cometA = exp(-pow((vUv.x - uPulseX) * 11.0, 2.0));
    float cometB = exp(-pow((vUv.x - (1.0 - uPulseX)) * 14.0, 2.0)) * 0.65;

    float coreY = exp(-pow((vUv.y - 0.5) * 4.8, 2.0));
    float edgeFade = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);

    vec3 col = mix(uColorDeep, uColorMain, plasma);
    col = mix(col, uColorHot, clamp(cometA * 0.95 + cometB * 0.65, 0.0, 1.0));

    float alpha = clamp((0.18 + plasma * 0.20 + cometA * 0.75 + cometB * 0.45) * coreY * edgeFade * uBoost, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

const HORIZ_SERPENT_VERT = /* glsl */ `
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    vUv = uv;
    vDepth = position.z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HORIZ_SERPENT_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uBoost;
  uniform vec3 uColorMain;
  uniform vec3 uColorHot;
  varying vec2 vUv;
  varying float vDepth;

  void main() {
    float front = smoothstep(-14.0, 12.0, vDepth);
    float depthShade = mix(0.28, 1.0, front);
    float core = exp(-pow((vUv.y - 0.5) * 3.6, 2.0));
    float headHot = pow(1.0 - vUv.x, 3.0);
    float tailFade = smoothstep(1.0, 0.72, vUv.x);
    float shimmer = 0.7 + 0.3 * sin(vUv.x * 42.0 - uTime * 9.0);

    vec3 col = mix(uColorMain, uColorHot, clamp(headHot * 0.9 + shimmer * 0.25, 0.0, 1.0)) * depthShade * uBoost;

    float alpha = clamp((0.55 + headHot * 0.45) * core * tailFade * depthShade * min(1.35, uBoost), 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

export interface HorizontalSashBoundsWorld {
  readonly leftX: number;
  readonly rightX: number;
  readonly barY: number;
  readonly hovered: boolean;
}

/**
 * Renders a 3D molten liquid-gold horizon plasma beam + a 3D horizontal serpentine
 * flame ribbon coiling smoothly left <-> right along any `.monaco-sash.horizontal`.
 */
export class HorizontalSashWave3D {
  public readonly group = new THREE.Group();
  private readonly beamGeo: THREE.BufferGeometry;
  private readonly beamMat: THREE.ShaderMaterial;
  private readonly beamMesh: THREE.Mesh;

  private readonly serpentGeo: THREE.BufferGeometry;
  private readonly serpentMat: THREE.ShaderMaterial;
  private readonly serpentMesh: THREE.Mesh;
  private readonly serpentPosAttr: THREE.BufferAttribute;

  private sweepPhase: number;
  private smoothBoost = 1.0;

  constructor(phaseOffset = 0) {
    this.sweepPhase = phaseOffset;

    // 1. Full-width molten horizon plasma beam
    this.beamGeo = new THREE.PlaneGeometry(1, 1, 1, 1);
    this.beamMat = new THREE.ShaderMaterial({
      vertexShader: HORIZ_BEAM_VERT,
      fragmentShader: HORIZ_BEAM_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uBoost: { value: 1.0 },
        uPulseX: { value: 0.5 },
        uColorDeep: { value: new THREE.Color('#B5791E') },
        uColorMain: { value: new THREE.Color('#F6C453') },
        uColorHot: { value: new THREE.Color('#FFF6CC') },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.beamMesh = new THREE.Mesh(this.beamGeo, this.beamMat);
    this.beamMesh.frustumCulled = false;
    this.group.add(this.beamMesh);

    // 2. 3D Helical horizontal flame ribbon weaving around the horizontal sash
    const vertCount = HORIZ_RIBBON_SEGMENTS * 2;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    for (let i = 0; i < HORIZ_RIBBON_SEGMENTS; i++) {
      const u = i / (HORIZ_RIBBON_SEGMENTS - 1);
      uvs[i * 4] = u;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u;
      uvs[i * 4 + 3] = 1;

      if (i < HORIZ_RIBBON_SEGMENTS - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }

    this.serpentGeo = new THREE.BufferGeometry();
    this.serpentPosAttr = new THREE.BufferAttribute(positions, 3);
    this.serpentGeo.setAttribute('position', this.serpentPosAttr);
    this.serpentGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.serpentGeo.setIndex(indices);

    this.serpentMat = new THREE.ShaderMaterial({
      vertexShader: HORIZ_SERPENT_VERT,
      fragmentShader: HORIZ_SERPENT_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uBoost: { value: 1.0 },
        uColorMain: { value: new THREE.Color('#F6C453') },
        uColorHot: { value: new THREE.Color('#FFF6CC') },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.serpentMesh = new THREE.Mesh(this.serpentGeo, this.serpentMat);
    this.serpentMesh.frustumCulled = false;
    this.group.add(this.serpentMesh);
  }

  public setPalette(palette: LiveElementalPalette): void {
    const blending = palette.isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    (this.beamMat.uniforms.uColorDeep.value as THREE.Color).copy(palette.accentDeep);
    (this.beamMat.uniforms.uColorMain.value as THREE.Color).copy(palette.accent);
    (this.beamMat.uniforms.uColorHot.value as THREE.Color).copy(palette.accentHot);
    this.beamMat.blending = blending;

    (this.serpentMat.uniforms.uColorMain.value as THREE.Color).copy(palette.accent);
    (this.serpentMat.uniforms.uColorHot.value as THREE.Color).copy(palette.accentHot);
    this.serpentMat.blending = blending;
  }

  public update(
    dt: number,
    nowSec: number,
    bounds: HorizontalSashBoundsWorld,
    embers: EmberSystem3D
  ): void {
    const targetBoost = bounds.hovered ? 1.85 : 1.0;
    this.smoothBoost += (targetBoost - this.smoothBoost) * Math.min(1, dt * 8);

    const speed = bounds.hovered ? 1.05 : 0.36;
    this.sweepPhase += dt * speed;

    const span = Math.max(80, bounds.rightX - bounds.leftX);
    const centerX = (bounds.leftX + bounds.rightX) * 0.5;
    const pulseNorm = Math.sin(this.sweepPhase) * 0.45 + 0.5;

    // Position and scale the molten horizon beam
    this.beamMesh.position.set(centerX, bounds.barY, -1);
    this.beamMesh.scale.set(span, bounds.hovered ? 10 : 6.5, 1);
    this.beamMat.uniforms.uTime.value = nowSec;
    this.beamMat.uniforms.uBoost.value = this.smoothBoost;
    this.beamMat.uniforms.uPulseX.value = pulseNorm;

    // Update 3D helical horizontal serpent ribbon coiling around the horizontal divider
    const posArr = this.serpentPosAttr.array as Float32Array;
    const coilRadius = bounds.hovered ? 13.5 : 9.5;
    const halfSpan = Math.max(40, span * 0.46);
    const tailArc = 0.65;

    for (let i = 0; i < HORIZ_RIBBON_SEGMENTS; i++) {
      const frac = i / (HORIZ_RIBBON_SEGMENTS - 1);
      const a = this.sweepPhase - frac * tailArc;
      const x = centerX + Math.sin(a) * halfSpan;
      const theta = a * 9.5;
      const y = bounds.barY + Math.cos(theta) * coilRadius;
      const z = Math.sin(theta) * coilRadius;

      const halfW = Math.max(0.6, Math.sin(Math.pow(1 - frac, 0.72) * Math.PI * 0.85) * (bounds.hovered ? 4.2 : 3.0));
      const base = i * 6;
      posArr[base] = x;
      posArr[base + 1] = y - halfW;
      posArr[base + 2] = z;
      posArr[base + 3] = x;
      posArr[base + 4] = y + halfW;
      posArr[base + 5] = z;
    }

    this.serpentPosAttr.needsUpdate = true;
    this.serpentMat.uniforms.uTime.value = nowSec;
    this.serpentMat.uniforms.uBoost.value = this.smoothBoost;

    // Emit molten sparks along the horizontal bar (bursts when hovered/dragged!)
    if (Math.random() < (bounds.hovered ? 0.55 : 0.1)) {
      const headX = centerX + Math.sin(this.sweepPhase) * halfSpan;
      embers.emit(new THREE.Vector3(headX, bounds.barY, 4), bounds.hovered ? 1.0 : 0.5);
    }
  }

  public dispose(): void {
    this.beamGeo.dispose();
    this.beamMat.dispose();
    this.serpentGeo.dispose();
    this.serpentMat.dispose();
  }
}
