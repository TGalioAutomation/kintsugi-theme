import * as THREE from 'three';
import { EmberSystem3D } from './dragon3d';
import { LiveElementalPalette } from './liveThemePalette';

const SASH_SPINE_SEGMENTS = 24;
const SASH_RADIAL_SEGMENTS = 6;

const HELIX_DRAGON_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vDepth = position.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const HELIX_DRAGON_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uBoost;
  uniform float uRadius;
  uniform vec3 uColorDeep;
  uniform vec3 uColorMain;
  uniform vec3 uColorHot;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec2 vUv;
  varying float vDepth;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPos);
    float fresnel = pow(1.0 - abs(dot(N, V)), 2.0);

    // Depth factor: brighter when coiling in FRONT of the vertical sash (z > 0),
    // subtly dimmed when wrapping BEHIND the pillar (z < 0) for unmistakable 3D illusion!
    float frontWrap = smoothstep(-uRadius * 1.15, uRadius * 0.9, vDepth);
    float depthShade = mix(0.28, 1.0, frontWrap);

    // Flowing molten elemental dragon scales along the coiled body
    float scales = sin(vUv.x * 54.0 - uTime * 7.5) * 0.5 + 0.5;
    float shimmer = 0.62 + 0.38 * scales;

    vec3 col = mix(uColorDeep, uColorMain, shimmer);
    col = mix(col, uColorHot, clamp(fresnel * 1.1 + pow(1.0 - vUv.x, 2.8) * 0.45, 0.0, 1.0));
    col *= depthShade * uBoost;

    float tailFade = smoothstep(1.0, 0.78, vUv.x);
    float alpha = clamp((0.55 + fresnel * 0.42) * depthShade * tailFade * min(1.35, uBoost), 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

export interface SashBoundsWorld {
  readonly pillarX: number;
  readonly topY: number;
  readonly bottomY: number;
  readonly hovered: boolean;
  readonly calmFactor?: number;
}

/**
 * A 3D volumetric 24K liquid-gold guardian dragon that coils helically
 * up and down around any vertical `monaco-sash` pillar.
 */
export class HelicalSashDragon3D {
  public readonly group = new THREE.Group();
  private readonly spine: THREE.Vector3[] = [];
  private readonly bodyGeo: THREE.BufferGeometry;
  private readonly bodyMat: THREE.ShaderMaterial;
  private readonly bodyMesh: THREE.Mesh;
  private readonly crestLine: THREE.LineSegments;
  private readonly headGroup: THREE.Group;
  private readonly headTintMaterials: THREE.MeshBasicMaterial[] = [];
  private readonly headAllMaterials: THREE.MeshBasicMaterial[] = [];
  private readonly whiskerL: THREE.Line;
  private readonly whiskerR: THREE.Line;

  private readonly posAttr: THREE.BufferAttribute;
  private readonly normAttr: THREE.BufferAttribute;
  private readonly crestAttr: THREE.BufferAttribute;

  private arcProgress: number;
  private readonly phaseOffset: number;
  private smoothBoost = 1.0;

  // Scratch vectors to prevent GC churn
  private readonly tmpTan = new THREE.Vector3();
  private readonly tmpNorm = new THREE.Vector3();
  private readonly tmpBinorm = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpAltUp = new THREE.Vector3(1, 0, 0);
  private readonly tmpLook = new THREE.Vector3();

  constructor(phaseOffset = 0, private readonly baseRadius = 15, private readonly scale = 0.62) {
    this.phaseOffset = phaseOffset;
    this.arcProgress = phaseOffset;

    for (let i = 0; i < SASH_SPINE_SEGMENTS; i++) {
      this.spine.push(new THREE.Vector3());
    }

    const vertCount = SASH_SPINE_SEGMENTS * (SASH_RADIAL_SEGMENTS + 1);
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    for (let i = 0; i < SASH_SPINE_SEGMENTS; i++) {
      const u = i / (SASH_SPINE_SEGMENTS - 1);
      for (let j = 0; j <= SASH_RADIAL_SEGMENTS; j++) {
        const v = j / SASH_RADIAL_SEGMENTS;
        const idx = i * (SASH_RADIAL_SEGMENTS + 1) + j;
        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = v;
      }
    }

    for (let i = 0; i < SASH_SPINE_SEGMENTS - 1; i++) {
      for (let j = 0; j < SASH_RADIAL_SEGMENTS; j++) {
        const a = i * (SASH_RADIAL_SEGMENTS + 1) + j;
        const b = (i + 1) * (SASH_RADIAL_SEGMENTS + 1) + j;
        const c = (i + 1) * (SASH_RADIAL_SEGMENTS + 1) + (j + 1);
        const d = i * (SASH_RADIAL_SEGMENTS + 1) + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }

    this.bodyGeo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(positions, 3);
    this.normAttr = new THREE.BufferAttribute(normals, 3);
    this.bodyGeo.setAttribute('position', this.posAttr);
    this.bodyGeo.setAttribute('normal', this.normAttr);
    this.bodyGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.bodyGeo.setIndex(indices);

    this.bodyMat = new THREE.ShaderMaterial({
      vertexShader: HELIX_DRAGON_VERT,
      fragmentShader: HELIX_DRAGON_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uBoost: { value: 1.0 },
        uRadius: { value: this.baseRadius },
        uColorDeep: { value: new THREE.Color('#B5791E') },
        uColorMain: { value: new THREE.Color('#F6C453') },
        uColorHot: { value: new THREE.Color('#FFF6CC') },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    this.bodyMesh = new THREE.Mesh(this.bodyGeo, this.bodyMat);
    this.bodyMesh.frustumCulled = false;
    this.group.add(this.bodyMesh);

    // 3D Dorsal Flame Crest along coiled spine
    const crestPositions = new Float32Array(SASH_SPINE_SEGMENTS * 2 * 3);
    const crestGeo = new THREE.BufferGeometry();
    this.crestAttr = new THREE.BufferAttribute(crestPositions, 3);
    crestGeo.setAttribute('position', this.crestAttr);
    const crestMat = new THREE.LineBasicMaterial({
      color: 0xffd86b,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.crestLine = new THREE.LineSegments(crestGeo, crestMat);
    this.crestLine.frustumCulled = false;
    this.group.add(this.crestLine);

    // Sculpted 3D Guardian Head + Antlers + Flowing Whiskers
    this.headGroup = this.buildHead(this.scale);
    this.headGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mat = obj.material as THREE.MeshBasicMaterial;
        if (!this.headAllMaterials.includes(mat)) {
          this.headAllMaterials.push(mat);
          if (mat.color.getHex() !== 0xffffff) {
            this.headTintMaterials.push(mat);
          }
        }
      }
    });
    this.whiskerL = this.buildWhisker();
    this.whiskerR = this.buildWhisker();
    this.headGroup.add(this.whiskerL, this.whiskerR);
    this.group.add(this.headGroup);
  }

  private buildHead(s: number): THREE.Group {
    const head = new THREE.Group();

    const snoutGeo = new THREE.ConeGeometry(6.8 * s, 21 * s, 6);
    snoutGeo.rotateX(Math.PI * 0.5);
    const snoutMat = new THREE.MeshBasicMaterial({
      color: 0xffe8a3,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const snout = new THREE.Mesh(snoutGeo, snoutMat);
    snout.position.z = 7.5 * s;
    head.add(snout);

    const hornMat = new THREE.MeshBasicMaterial({
      color: 0xf6c453,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (const side of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 3.2 * s, 2.8 * s, -1 * s),
        new THREE.Vector3(side * 9.5 * s, 9.5 * s, -10 * s),
        new THREE.Vector3(side * 14 * s, 14 * s, -20 * s),
      ]);
      head.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 7, 1.3 * s, 5, false), hornMat));
    }

    const eyeGeo = new THREE.SphereGeometry(1.65 * s, 8, 8);
    const eyeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(3.5 * s, 2 * s, 5 * s);
    const eyeR = eyeL.clone();
    eyeR.position.x = -3.5 * s;
    head.add(eyeL, eyeR);

    return head;
  }

  private buildWhisker(): THREE.Line {
    const pts = new Float32Array(10 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xffdf7a,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    return new THREE.Line(geo, mat);
  }

  public setPalette(palette: LiveElementalPalette): void {
    const blending = palette.isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    (this.bodyMat.uniforms.uColorDeep.value as THREE.Color).copy(palette.accentDeep);
    (this.bodyMat.uniforms.uColorMain.value as THREE.Color).copy(palette.accent);
    (this.bodyMat.uniforms.uColorHot.value as THREE.Color).copy(palette.accentHot);
    this.bodyMat.blending = blending;

    const crestMat = this.crestLine.material as THREE.LineBasicMaterial;
    crestMat.color.copy(palette.accent);
    crestMat.blending = blending;

    (this.whiskerL.material as THREE.LineBasicMaterial).color.copy(palette.accent);
    (this.whiskerL.material as THREE.LineBasicMaterial).blending = blending;
    (this.whiskerR.material as THREE.LineBasicMaterial).color.copy(palette.accent);
    (this.whiskerR.material as THREE.LineBasicMaterial).blending = blending;

    for (const m of this.headAllMaterials) {
      m.blending = blending;
    }
    for (const m of this.headTintMaterials) {
      m.color.copy(palette.accentHot);
    }
  }

  public update(dt: number, nowSec: number, bounds: SashBoundsWorld, embers: EmberSystem3D): void {
    const calm = bounds.hovered ? 1.0 : (bounds.calmFactor ?? 1.0);
    const targetBoost = (bounds.hovered ? 1.55 : 0.88) * calm;
    this.smoothBoost += (targetBoost - this.smoothBoost) * Math.min(1, dt * 8);

    // Patrol smoothly up & down the vertical sash; slows calmly during active typing focus
    const travelSpeed = bounds.hovered ? 1.15 : 0.34 * Math.max(0.45, calm);
    this.arcProgress += dt * travelSpeed;

    const span = Math.max(80, Math.abs(bounds.topY - bounds.bottomY) - 70);
    const centerY = (bounds.topY + bounds.bottomY) * 0.5;
    const halfSpan = span * 0.48;
    const radius = this.baseRadius * (bounds.hovered ? 1.28 : 1.0);

    // Compute 40 spine joints forming a continuous 3D cylindrical helix wrapping the vertical sash
    const tailArcSpan = 0.72;
    for (let i = 0; i < SASH_SPINE_SEGMENTS; i++) {
      const frac = i / (SASH_SPINE_SEGMENTS - 1);
      const a = this.arcProgress - frac * tailArcSpan;

      // Vertical glide along the sash pillar (smooth sinusoidal ascent & descent)
      const y = centerY + Math.sin(a) * halfSpan;
      // 3.8 full helical coils per vertical sweep
      const coilTheta = a * 7.8 + this.phaseOffset;
      const rMod = radius * (0.86 + 0.14 * Math.sin(frac * Math.PI));

      this.spine[i].set(
        bounds.pillarX + Math.cos(coilTheta) * rMod,
        y,
        Math.sin(coilTheta) * rMod
      );
    }

    this.bodyMat.uniforms.uTime.value = nowSec;
    this.bodyMat.uniforms.uBoost.value = this.smoothBoost;
    this.bodyMat.uniforms.uRadius.value = radius;

    this.rebuildTube(nowSec);

    // Orient head along tangent
    this.headGroup.position.copy(this.spine[0]);
    this.tmpLook.copy(this.spine[0]).sub(this.spine[2]).add(this.spine[0]);
    this.headGroup.lookAt(this.tmpLook);

    const headDepthFade = THREE.MathUtils.smoothstep(this.spine[0].z, -radius * 1.1, radius * 0.85);
    const headOpacity = THREE.MathUtils.lerp(0.35, 0.96, headDepthFade);
    for (let i = 0; i < this.headAllMaterials.length; i++) {
      this.headAllMaterials[i].opacity = headOpacity;
    }

    this.animateWhisker(this.whiskerL, 1, nowSec, headOpacity);
    this.animateWhisker(this.whiskerR, -1, nowSec + 0.8, headOpacity);

    // Only emit sparks on active hover/drag so idle embers stay 0 (zero GPU idle load!)
    if (bounds.hovered && Math.random() < 0.35) {
      const pick = this.spine[Math.floor(Math.random() * 10)];
      embers.emit(pick, 0.95);
    }
  }

  private animateWhisker(line: THREE.Line, side: number, nowSec: number, alpha: number): void {
    const attr = line.geometry.attributes.position as THREE.BufferAttribute;
    const s = this.scale;
    for (let i = 0; i < 10; i++) {
      const t = i / 9;
      const waveY = Math.sin(nowSec * 9.0 - t * 4.2) * 5.2 * t * s;
      const waveX = Math.cos(nowSec * 6.5 - t * 3.1) * 2.8 * t * s;
      attr.setXYZ(i, side * (3 + t * 19) * s + waveX, -1.2 * t * s + waveY, (11 - t * 24) * s);
    }
    attr.needsUpdate = true;
    (line.material as THREE.LineBasicMaterial).opacity = 0.78 * alpha;
  }

  private rebuildTube(nowSec: number): void {
    const posArr = this.posAttr.array as Float32Array;
    const normArr = this.normAttr.array as Float32Array;
    const crestArr = this.crestAttr.array as Float32Array;

    for (let i = 0; i < SASH_SPINE_SEGMENTS; i++) {
      const p = this.spine[i];
      if (i === 0) {
        this.tmpTan.copy(this.spine[0]).sub(this.spine[1]);
      } else if (i === SASH_SPINE_SEGMENTS - 1) {
        this.tmpTan.copy(this.spine[i - 1]).sub(this.spine[i]);
      } else {
        this.tmpTan.copy(this.spine[i - 1]).sub(this.spine[i + 1]);
      }
      this.tmpTan.normalize();

      const refUp = Math.abs(this.tmpTan.y) > 0.92 ? this.tmpAltUp : this.tmpUp;
      this.tmpNorm.crossVectors(this.tmpTan, refUp).normalize();
      this.tmpBinorm.crossVectors(this.tmpTan, this.tmpNorm).normalize();

      const t = i / (SASH_SPINE_SEGMENTS - 1);
      const radius = Math.max(0.55, Math.sin(Math.pow(1 - t, 0.72) * Math.PI * 0.86) * 5.6 * this.scale);

      for (let j = 0; j <= SASH_RADIAL_SEGMENTS; j++) {
        const ang = (j / SASH_RADIAL_SEGMENTS) * Math.PI * 2;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const nx = this.tmpNorm.x * cosA + this.tmpBinorm.x * sinA;
        const ny = this.tmpNorm.y * cosA + this.tmpBinorm.y * sinA;
        const nz = this.tmpNorm.z * cosA + this.tmpBinorm.z * sinA;

        const vIdx = (i * (SASH_RADIAL_SEGMENTS + 1) + j) * 3;
        posArr[vIdx] = p.x + nx * radius;
        posArr[vIdx + 1] = p.y + ny * radius;
        posArr[vIdx + 2] = p.z + nz * radius;
        normArr[vIdx] = nx;
        normArr[vIdx + 1] = ny;
        normArr[vIdx + 2] = nz;
      }

      const crestLen = (1 - t) * (8.5 + Math.sin(nowSec * 7.5 - i * 0.45) * 2.5) * this.scale;
      const cIdx = i * 6;
      crestArr[cIdx] = p.x;
      crestArr[cIdx + 1] = p.y;
      crestArr[cIdx + 2] = p.z;
      crestArr[cIdx + 3] = p.x + this.tmpBinorm.x * crestLen - this.tmpTan.x * crestLen * 0.45;
      crestArr[cIdx + 4] = p.y + this.tmpBinorm.y * crestLen - this.tmpTan.y * crestLen * 0.45;
      crestArr[cIdx + 5] = p.z + this.tmpBinorm.z * crestLen - this.tmpTan.z * crestLen * 0.45;
    }

    this.posAttr.needsUpdate = true;
    this.normAttr.needsUpdate = true;
    this.crestAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.bodyGeo.dispose();
    this.bodyMat.dispose();
    this.crestLine.geometry.dispose();
    (this.crestLine.material as THREE.Material).dispose();
    this.headGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
    });
  }
}
