import * as THREE from 'three';

const SPINE_SEGMENTS = 36;
const RADIAL_SEGMENTS = 8;

const DRAGON_BODY_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const DRAGON_BODY_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColorDeep;
  uniform vec3 uColorMain;
  uniform vec3 uColorHot;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPos);
    float fresnel = pow(1.0 - abs(dot(N, V)), 2.2);

    // Flowing dragon-scale plasma wave along spine
    float scales = sin(vUv.x * 46.0 - uTime * 9.0) * 0.5 + 0.5;
    float rib = sin(vUv.y * 18.84955 + vUv.x * 16.0) * 0.5 + 0.5;
    float moltenPulse = 0.65 + 0.35 * scales * rib;

    vec3 color = mix(uColorDeep, uColorMain, moltenPulse);
    color = mix(color, uColorHot, clamp(fresnel * 1.15 + pow(1.0 - vUv.x, 3.0) * 0.5, 0.0, 1.0));

    // Taper alpha cleanly at the whip tail
    float tailFade = smoothstep(1.0, 0.78, vUv.x);
    float alpha = clamp((0.68 + fresnel * 0.32) * tailFade * uOpacity, 0.0, 1.0);
    gl_FragColor = vec4(color, alpha);
  }
`;

const EMBER_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  varying float vAlpha;

  void main() {
    vAlpha = aAlpha;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * (340.0 / max(10.0, -mvPosition.z)), 1.5, 24.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const EMBER_FRAGMENT = /* glsl */ `
  uniform vec3 uColorMain;
  uniform vec3 uColorHot;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float r = length(c);
    if (r > 0.5) discard;
    float glow = exp(-r * r * 14.0);
    vec3 col = mix(uColorMain, uColorHot, glow);
    gl_FragColor = vec4(col, glow * vAlpha);
  }
`;

interface EmberParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  decay: number;
  size: number;
}

export class EmberSystem3D {
  private readonly maxParticles = 200;
  private readonly particles: EmberParticle[] = [];
  private readonly positions: Float32Array;
  private readonly sizes: Float32Array;
  private readonly alphas: Float32Array;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  public readonly points: THREE.Points;
  private gpuDirty = false;

  constructor() {
    this.positions = new Float32Array(this.maxParticles * 3);
    this.sizes = new Float32Array(this.maxParticles);
    this.alphas = new Float32Array(this.maxParticles);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));

    this.material = new THREE.ShaderMaterial({
      vertexShader: EMBER_VERTEX,
      fragmentShader: EMBER_FRAGMENT,
      uniforms: {
        uColorMain: { value: new THREE.Color('#F6C453') },
        uColorHot: { value: new THREE.Color('#FFF7D6') },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  public setColors(main: THREE.Color, hot: THREE.Color, isLight = false): void {
    (this.material.uniforms.uColorMain.value as THREE.Color).copy(main);
    (this.material.uniforms.uColorHot.value as THREE.Color).copy(hot);
    this.material.blending = isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
  }

  public burst(origin: THREE.Vector3, count = 32, speed = 2.6): void {
    this.points.visible = true;
    this.gpuDirty = true;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) {
        this.particles[0] = this.particles[this.particles.length - 1];
        this.particles.pop();
      }
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = (0.4 + Math.random() * 1.1) * speed;
      this.particles.push({
        x: origin.x,
        y: origin.y,
        z: origin.z,
        vx: Math.sin(phi) * Math.cos(theta) * spd,
        vy: Math.sin(phi) * Math.sin(theta) * spd,
        vz: Math.cos(phi) * spd,
        life: 1,
        decay: 0.016 + Math.random() * 0.018,
        size: 5 + Math.random() * 8,
      });
    }
  }

  public emitXYZ(x: number, y: number, z: number, alphaScale = 1): void {
    this.points.visible = true;
    this.gpuDirty = true;
    if (this.particles.length >= this.maxParticles) {
      this.particles[0] = this.particles[this.particles.length - 1];
      this.particles.pop();
    }
    this.particles.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y + (Math.random() - 0.5) * 8,
      z: z + (Math.random() - 0.5) * 8,
      vx: (Math.random() - 0.5) * 0.7,
      vy: 0.25 + Math.random() * 0.65,
      vz: (Math.random() - 0.5) * 0.7,
      life: 0.85 * alphaScale,
      decay: 0.024 + Math.random() * 0.015,
      size: 4 + Math.random() * 6,
    });
  }

  public emit(pos: THREE.Vector3, alphaScale = 1): void {
    this.emitXYZ(pos.x, pos.y, pos.z, alphaScale);
  }

  public get activeCount(): number {
    return this.particles.length;
  }

  public update(dt: number): void {
    // Zero GPU buffer uploads when no particles exist!
    if (this.particles.length === 0) {
      if (!this.gpuDirty) return;
      this.gpuDirty = false;
      this.points.visible = false;
      this.geometry.setDrawRange(0, 0);
      return;
    }

    const scale = dt * 60;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * scale;
      p.y += p.vy * scale;
      p.z += p.vz * scale;
      p.vx *= 0.965;
      p.vy = p.vy * 0.965 + 0.018 * scale;
      p.vz *= 0.965;
      p.life -= p.decay * scale;
      if (p.life <= 0) {
        // O(1) swap-and-pop removal instead of O(N) splice
        const last = this.particles.length - 1;
        if (i !== last) {
          this.particles[i] = this.particles[last];
        }
        this.particles.pop();
      }
    }

    const count = this.particles.length;
    for (let i = 0; i < count; i++) {
      const p = this.particles[i];
      this.positions[i * 3] = p.x;
      this.positions[i * 3 + 1] = p.y;
      this.positions[i * 3 + 2] = p.z;
      this.sizes[i] = p.size * p.life;
      this.alphas[i] = p.life;
    }

    this.geometry.setDrawRange(0, count);
    this.points.visible = count > 0;
    (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    this.gpuDirty = count > 0;
  }

  public dispose(): void {
    this.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}

export class GoldenDragon3D {
  public readonly group = new THREE.Group();
  private readonly spine: THREE.Vector3[] = [];
  private readonly segLength: number;
  private readonly bodyGeo: THREE.BufferGeometry;
  private readonly bodyMat: THREE.ShaderMaterial;
  private readonly bodyMesh: THREE.Mesh;
  private readonly headGroup: THREE.Group;
  private readonly whiskerLeft: THREE.Line;
  private readonly whiskerRight: THREE.Line;
  private readonly crestLine: THREE.LineSegments;

  private readonly posAttr: THREE.BufferAttribute;
  private readonly normAttr: THREE.BufferAttribute;
  private readonly crestAttr: THREE.BufferAttribute;

  private readonly bornAt: number;
  private readonly durationSec: number;
  private headingYaw: number;
  private headingPitch: number;
  private phase: number;
  private readonly turnDir: number;
  private readonly speed: number;

  // Scratch vectors to avoid GC pressure at 60fps
  private readonly tmpTan = new THREE.Vector3();
  private readonly tmpNormal = new THREE.Vector3();
  private readonly tmpBinormal = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3(0, 1, 0);
  private readonly tmpFallbackUp = new THREE.Vector3(1, 0, 0);
  private readonly tmpLook = new THREE.Vector3();

  constructor(
    origin: THREE.Vector3,
    options?: {
      scale?: number;
      durationSec?: number;
      directionX?: number;
      colorMain?: THREE.Color;
      colorDeep?: THREE.Color;
      colorHot?: THREE.Color;
      isLight?: boolean;
    }
  ) {
    const scale = options?.scale ?? 1;
    const colorMain = options?.colorMain?.clone() ?? new THREE.Color('#F6C453');
    const colorDeep = options?.colorDeep?.clone() ?? new THREE.Color('#B87B1E');
    const colorHot = options?.colorHot?.clone() ?? new THREE.Color('#FFF6CC');
    const blending = options?.isLight ? THREE.NormalBlending : THREE.AdditiveBlending;
    this.segLength = 9.5 * scale;
    this.durationSec = options?.durationSec ?? 2.8;
    this.bornAt = performance.now() * 0.001;
    this.speed = 265 * scale;
    this.phase = Math.random() * Math.PI * 2;
    this.turnDir = Math.random() > 0.5 ? 1 : -1;

    const dirX = options?.directionX ?? (origin.x > 80 ? -1 : 1);
    this.headingYaw = dirX >= 0 ? (Math.random() - 0.5) * 0.55 : Math.PI + (Math.random() - 0.5) * 0.55;
    this.headingPitch = 0.25 + Math.random() * 0.25;

    // Initialize 36-joint 3D spine emerging from slightly behind z-plane toward viewer
    const initDir = new THREE.Vector3(
      Math.cos(this.headingYaw),
      Math.sin(this.headingYaw) * 0.35,
      0.55
    ).normalize();

    for (let i = 0; i < SPINE_SEGMENTS; i++) {
      this.spine.push(
        new THREE.Vector3(
          origin.x - initDir.x * i * this.segLength * 0.35,
          origin.y - initDir.y * i * this.segLength * 0.35,
          origin.z - 65 * scale - initDir.z * i * this.segLength * 0.35
        )
      );
    }

    // Build dynamic 3D dragon tube geometry
    const vertCount = SPINE_SEGMENTS * (RADIAL_SEGMENTS + 1);
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices: number[] = [];

    for (let i = 0; i < SPINE_SEGMENTS; i++) {
      const u = i / (SPINE_SEGMENTS - 1);
      for (let j = 0; j <= RADIAL_SEGMENTS; j++) {
        const v = j / RADIAL_SEGMENTS;
        const idx = i * (RADIAL_SEGMENTS + 1) + j;
        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = v;
      }
    }

    for (let i = 0; i < SPINE_SEGMENTS - 1; i++) {
      for (let j = 0; j < RADIAL_SEGMENTS; j++) {
        const a = i * (RADIAL_SEGMENTS + 1) + j;
        const b = (i + 1) * (RADIAL_SEGMENTS + 1) + j;
        const c = (i + 1) * (RADIAL_SEGMENTS + 1) + (j + 1);
        const d = i * (RADIAL_SEGMENTS + 1) + (j + 1);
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
      vertexShader: DRAGON_BODY_VERTEX,
      fragmentShader: DRAGON_BODY_FRAGMENT,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 1 },
        uColorDeep: { value: colorDeep },
        uColorMain: { value: colorMain },
        uColorHot: { value: colorHot },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending,
    });

    this.bodyMesh = new THREE.Mesh(this.bodyGeo, this.bodyMat);
    this.bodyMesh.frustumCulled = false;
    this.group.add(this.bodyMesh);

    // 3D Dorsal Flame Crest Spikes along spine
    const crestPositions = new Float32Array(SPINE_SEGMENTS * 2 * 3);
    const crestGeo = new THREE.BufferGeometry();
    this.crestAttr = new THREE.BufferAttribute(crestPositions, 3);
    crestGeo.setAttribute('position', this.crestAttr);
    const crestMat = new THREE.LineBasicMaterial({
      color: colorMain,
      transparent: true,
      opacity: 0.78,
      blending,
      depthWrite: false,
    });
    this.crestLine = new THREE.LineSegments(crestGeo, crestMat);
    this.crestLine.frustumCulled = false;
    this.group.add(this.crestLine);

    // Sculpted 3D Celestial Dragon Head Assembly
    this.headGroup = this.buildDragonHead(scale, colorMain, colorHot, blending);
    this.whiskerLeft = this.buildWhisker(scale, 1, colorMain, blending);
    this.whiskerRight = this.buildWhisker(scale, -1, colorMain, blending);
    this.headGroup.add(this.whiskerLeft, this.whiskerRight);
    this.group.add(this.headGroup);

    this.rebuildMesh(scale, 0);
  }

  private buildDragonHead(
    scale: number,
    colorMain: THREE.Color,
    colorHot: THREE.Color,
    blending: THREE.Blending
  ): THREE.Group {
    const head = new THREE.Group();

    // Sculpted angular snout (elongated octahedron / cone fusion)
    const snoutGeo = new THREE.ConeGeometry(7.2 * scale, 22 * scale, 6);
    snoutGeo.rotateX(Math.PI * 0.5);
    const snoutMat = new THREE.MeshBasicMaterial({
      color: colorHot,
      transparent: true,
      opacity: 0.92,
      blending,
      depthWrite: false,
    });
    const snout = new THREE.Mesh(snoutGeo, snoutMat);
    snout.position.z = 8 * scale;
    head.add(snout);

    // Twin sweeping 3D antler horns
    const hornMat = new THREE.MeshBasicMaterial({
      color: colorMain,
      transparent: true,
      opacity: 0.9,
      blending,
      depthWrite: false,
    });

    for (const side of [-1, 1]) {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 3.5 * scale, 3 * scale, -1 * scale),
        new THREE.Vector3(side * 10 * scale, 10 * scale, -11 * scale),
        new THREE.Vector3(side * 15 * scale, 15 * scale, -22 * scale),
      ]);
      const hornGeo = new THREE.TubeGeometry(hornCurve, 8, 1.35 * scale, 5, false);
      head.add(new THREE.Mesh(hornGeo, hornMat));

      // Antler tine branch
      const tineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 10 * scale, 10 * scale, -11 * scale),
        new THREE.Vector3(side * 14 * scale, 16 * scale, -12 * scale),
      ]);
      const tineGeo = new THREE.TubeGeometry(tineCurve, 4, 0.85 * scale, 4, false);
      head.add(new THREE.Mesh(tineGeo, hornMat));
    }

    // Incandescent white-gold dragon eyes
    const eyeGeo = new THREE.SphereGeometry(1.7 * scale, 8, 8);
    const eyeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(3.8 * scale, 2.2 * scale, 5.5 * scale);
    const eyeR = eyeL.clone();
    eyeR.position.x = -3.8 * scale;
    head.add(eyeL, eyeR);

    return head;
  }

  private buildWhisker(
    scale: number,
    side: number,
    colorMain: THREE.Color,
    blending: THREE.Blending
  ): THREE.Line {
    const pts = new Float32Array(12 * 3);
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      pts[i * 3] = side * (4 + t * 24) * scale;
      pts[i * 3 + 1] = -2 * t * scale;
      pts[i * 3 + 2] = (14 - t * 26) * scale;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({
      color: colorMain,
      transparent: true,
      opacity: 0.82,
      blending,
      depthWrite: false,
    });
    return new THREE.Line(geo, mat);
  }

  public update(dt: number, nowSec: number, embers: EmberSystem3D): boolean {
    const elapsed = nowSec - this.bornAt;
    const progress = elapsed / this.durationSec;
    if (progress >= 1) {
      return false;
    }

    const alpha =
      progress < 0.12
        ? progress / 0.12
        : progress > 0.72
          ? Math.max(0, (1 - progress) / 0.28)
          : 1;

    this.bodyMat.uniforms.uTime.value = nowSec;
    this.bodyMat.uniforms.uOpacity.value = alpha;
    (this.crestLine.material as THREE.LineBasicMaterial).opacity = 0.78 * alpha;

    // 3D Serpentine Celestial Flight (weaves in X, Y, AND dives through Z-depth!)
    this.phase += dt * 7.8;
    this.headingYaw += (Math.sin(this.phase) * 1.45 + this.turnDir * 0.42) * dt;
    this.headingPitch = Math.cos(this.phase * 0.82) * 0.62;

    const head = this.spine[0];
    const step = this.speed * dt;
    head.x += Math.cos(this.headingYaw) * Math.cos(this.headingPitch) * step;
    head.y += Math.sin(this.headingYaw) * Math.cos(this.headingPitch) * step * 0.82;
    // Arc dramatically toward camera then sweep back into obsidian depth
    const zWave = Math.sin(progress * Math.PI * 1.65) * 1.15;
    head.z += (Math.sin(this.headingPitch) * step * 0.95) + zWave * 35 * dt;

    // 3D follow-the-leader articulated spine kinematics
    for (let i = 1; i < SPINE_SEGMENTS; i++) {
      const prev = this.spine[i - 1];
      const curr = this.spine[i];
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const dz = curr.z - prev.z;
      const dist = Math.hypot(dx, dy, dz) || 0.001;
      curr.x = prev.x + (dx / dist) * this.segLength;
      curr.y = prev.y + (dy / dist) * this.segLength;
      curr.z = prev.z + (dz / dist) * this.segLength;
    }

    const scale = this.segLength / 9.5;
    this.rebuildMesh(scale, this.phase);

    // Orient 3D dragon head smoothly along flight vector
    this.headGroup.position.copy(this.spine[0]);
    this.tmpLook.copy(this.spine[0]).sub(this.spine[2]).add(this.spine[0]);
    this.headGroup.lookAt(this.tmpLook);

    // Animate 3D flowing whiskers
    this.animateWhisker(this.whiskerLeft, scale, 1, this.phase, alpha);
    this.animateWhisker(this.whiskerRight, scale, -1, this.phase + 0.7, alpha);

    // Fade head meshes smoothly
    this.headGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const m = obj.material as THREE.MeshBasicMaterial;
        m.opacity = 0.92 * alpha;
      }
    });

    // Shed 3D molten gold ember particles along the body
    if (Math.random() < 0.65 && alpha > 0.15) {
      const idx = Math.floor(Math.random() * 18);
      embers.emit(this.spine[idx], alpha);
    }

    return true;
  }

  private animateWhisker(line: THREE.Line, scale: number, side: number, phase: number, alpha: number): void {
    const attr = line.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const waveY = Math.sin(phase * 1.9 - t * 4.5) * 6.5 * t * scale;
      const waveX = Math.cos(phase * 1.4 - t * 3.5) * 3.5 * t * scale;
      attr.setXYZ(
        i,
        side * (3.5 + t * 22) * scale + waveX,
        (-1.5 * t * scale) + waveY,
        (12 - t * 28) * scale
      );
    }
    attr.needsUpdate = true;
    (line.material as THREE.LineBasicMaterial).opacity = 0.8 * alpha;
  }

  private rebuildMesh(scale: number, phase: number): void {
    const posArr = this.posAttr.array as Float32Array;
    const normArr = this.normAttr.array as Float32Array;
    const crestArr = this.crestAttr.array as Float32Array;

    for (let i = 0; i < SPINE_SEGMENTS; i++) {
      const p = this.spine[i];
      if (i === 0) {
        this.tmpTan.copy(this.spine[0]).sub(this.spine[1]);
      } else if (i === SPINE_SEGMENTS - 1) {
        this.tmpTan.copy(this.spine[i - 1]).sub(this.spine[i]);
      } else {
        this.tmpTan.copy(this.spine[i - 1]).sub(this.spine[i + 1]);
      }
      this.tmpTan.normalize();

      const refUp = Math.abs(this.tmpTan.y) > 0.92 ? this.tmpFallbackUp : this.tmpUp;
      this.tmpNormal.crossVectors(this.tmpTan, refUp).normalize();
      this.tmpBinormal.crossVectors(this.tmpTan, this.tmpNormal).normalize();

      const t = i / (SPINE_SEGMENTS - 1);
      // Muscular tapered dragon body silhouette
      const radius = Math.max(0.65, Math.sin(Math.pow(1 - t, 0.72) * Math.PI * 0.86) * 6.8 * scale);

      for (let j = 0; j <= RADIAL_SEGMENTS; j++) {
        const angle = (j / RADIAL_SEGMENTS) * Math.PI * 2;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const nx = this.tmpNormal.x * cosA + this.tmpBinormal.x * sinA;
        const ny = this.tmpNormal.y * cosA + this.tmpBinormal.y * sinA;
        const nz = this.tmpNormal.z * cosA + this.tmpBinormal.z * sinA;

        const vIdx = (i * (RADIAL_SEGMENTS + 1) + j) * 3;
        posArr[vIdx] = p.x + nx * radius;
        posArr[vIdx + 1] = p.y + ny * radius;
        posArr[vIdx + 2] = p.z + nz * radius;

        normArr[vIdx] = nx;
        normArr[vIdx + 1] = ny;
        normArr[vIdx + 2] = nz;
      }

      // Dorsal flame crest spike rising along binormal
      const crestLen = (1 - t) * (10 + Math.sin(phase - i * 0.5) * 3) * scale;
      const cIdx = i * 6;
      crestArr[cIdx] = p.x;
      crestArr[cIdx + 1] = p.y;
      crestArr[cIdx + 2] = p.z;
      crestArr[cIdx + 3] = p.x + this.tmpBinormal.x * crestLen - this.tmpTan.x * crestLen * 0.45;
      crestArr[cIdx + 4] = p.y + this.tmpBinormal.y * crestLen - this.tmpTan.y * crestLen * 0.45;
      crestArr[cIdx + 5] = p.z + this.tmpBinormal.z * crestLen - this.tmpTan.z * crestLen * 0.45;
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
