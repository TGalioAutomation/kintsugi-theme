import * as THREE from 'three';
import { LiveElementalPalette } from './liveThemePalette';

const SHOCKWAVE_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// 3D Expanding Molten Kintsugi Shockwave + Rotating Sacred Geometry Gold Seal
const SHOCKWAVE_FRAG = /* glsl */ `
  uniform float uProgress;
  uniform float uTime;
  uniform float uIsSeal;
  uniform vec3 uColorMain;
  uniform vec3 uColorHot;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float angle = atan(p.y, p.x);
    float fade = (1.0 - uProgress) * smoothstep(0.0, 0.08, uProgress);

    float ringPos = mix(0.06, 0.96, pow(uProgress, 0.62));
    float ringWidth = mix(0.09, 0.025, uProgress);
    float primaryRing = exp(-pow((r - ringPos) / ringWidth, 2.0));

    float ring2Pos = max(0.02, ringPos - 0.14);
    float secondRing = exp(-pow((r - ring2Pos) / (ringWidth * 1.4), 2.0)) * 0.45;

    float sealRing = 0.0;
    if (uIsSeal > 0.5) {
      float ticks = smoothstep(0.55, 0.92, sin(angle * 24.0 + uTime * 3.5));
      float innerSeal = exp(-pow((r - ringPos * 0.72) / 0.018, 2.0)) * (0.45 + 0.55 * ticks);
      float outerArcs = exp(-pow((r - ringPos * 0.86) / 0.012, 2.0)) * smoothstep(0.0, 0.4, sin(angle * 6.0 - uTime * 2.4));
      sealRing = (innerSeal + outerArcs) * 0.9;
    }

    float energy = primaryRing + secondRing + sealRing;
    vec3 col = mix(uColorMain, uColorHot, clamp(primaryRing * 0.85 + sealRing * 0.4, 0.0, 1.0));

    gl_FragColor = vec4(col, clamp(energy * fade * 0.92, 0.0, 1.0));
  }
`;

interface ActivePulse {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;
  readonly bornAt: number;
  readonly durationSec: number;
  readonly spinZ: number;
}

/**
 * Renders 3D tilted molten-gold Kintsugi shockwave rings and rotating sacred gold seals
 * triggered on Cmd+S (Save Forge Ritual) or Enter key anvil strikes.
 */
export class ForgeShockwaveSystem3D {
  public readonly group = new THREE.Group();
  private readonly sharedGeo = new THREE.PlaneGeometry(1, 1);
  private readonly pulses: ActivePulse[] = [];

  public trigger(
    origin: THREE.Vector3,
    options?: { radius?: number; isSaveSeal?: boolean; palette?: LiveElementalPalette }
  ): void {
    const isSaveSeal = options?.isSaveSeal ?? false;
    const radius = options?.radius ?? (isSaveSeal ? 260 : 120);
    const colorMain = options?.palette?.accent.clone() ?? new THREE.Color('#F6C453');
    const colorHot = options?.palette?.accentHot.clone() ?? new THREE.Color('#FFF6CC');
    const blending = options?.palette?.isLight ? THREE.NormalBlending : THREE.AdditiveBlending;

    if (this.pulses.length >= 6) {
      const old = this.pulses.shift();
      if (old) {
        this.group.remove(old.mesh);
        old.material.dispose();
      }
    }

    const material = new THREE.ShaderMaterial({
      vertexShader: SHOCKWAVE_VERT,
      fragmentShader: SHOCKWAVE_FRAG,
      uniforms: {
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uIsSeal: { value: isSaveSeal ? 1.0 : 0.0 },
        uColorMain: { value: colorMain },
        uColorHot: { value: colorHot },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending,
    });

    const mesh = new THREE.Mesh(this.sharedGeo, material);
    mesh.position.copy(origin);
    mesh.scale.set(radius * 2, radius * 2, 1);
    // Subtle 3D perspective tilt so the golden seal feels physically sculpted in space
    mesh.rotation.x = isSaveSeal ? 0.36 : 0.22;
    mesh.rotation.y = isSaveSeal ? -0.22 : 0.1;

    this.group.add(mesh);
    this.pulses.push({
      mesh,
      material,
      bornAt: performance.now() * 0.001,
      durationSec: isSaveSeal ? 1.35 : 0.72,
      spinZ: isSaveSeal ? 0.85 : 0.35,
    });
  }

  public get activeCount(): number {
    return this.pulses.length;
  }

  public update(dt: number, nowSec: number): void {
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      const progress = (nowSec - p.bornAt) / p.durationSec;
      if (progress >= 1) {
        this.group.remove(p.mesh);
        p.material.dispose();
        this.pulses.splice(i, 1);
        continue;
      }
      p.material.uniforms.uProgress.value = progress;
      p.material.uniforms.uTime.value = nowSec;
      p.mesh.rotation.z += dt * p.spinZ;
    }
  }

  public dispose(): void {
    for (const p of this.pulses) {
      this.group.remove(p.mesh);
      p.material.dispose();
    }
    this.pulses.length = 0;
    this.sharedGeo.dispose();
  }
}
