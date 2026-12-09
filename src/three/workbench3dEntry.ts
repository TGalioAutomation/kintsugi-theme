import * as THREE from 'three';
import { EmberSystem3D, GoldenDragon3D } from './dragon3d';
import { HelicalSashDragon3D, SashBoundsWorld } from './sashDragon3d';
import { HorizontalSashBoundsWorld, HorizontalSashWave3D } from './horizontalSash3d';
import { ForgeShockwaveSystem3D } from './forgeShockwave3d';
import { KintsugiReplicaLayer } from './kintsugiReplicaLayer';

declare global {
  interface Window {
    __KINTSUGI_3D_OVERLAY_ACTIVE__?: boolean;
  }
}

// ============================================================================
// KINTSUGI — Full Workbench Transparent Three.js 3D Dragon & Gold Spine Overlay
// ============================================================================
(function initKintsugi3DOverlay() {
  if (window.__KINTSUGI_3D_OVERLAY_ACTIVE__) return;
  window.__KINTSUGI_3D_OVERLAY_ACTIVE__ = true;

  let width = window.innerWidth;
  let height = window.innerHeight;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  renderer.setClearColor(0x000000, 0);

  const canvas = renderer.domElement;
  canvas.id = 'kintsugi-surface-canvas';
  document.body.appendChild(canvas);

  // High-DPI exact Kintsugi visual replica layer (Spine + Explorer Feed + 3D Scope Card + Veins + Error Fractures)
  const replicaLayer = new KintsugiReplicaLayer();

  const scene = new THREE.Scene();

  // Perspective camera aligned 1:1 with CSS pixels at z = 0
  const FOV = 45;
  const camera = new THREE.PerspectiveCamera(FOV, width / Math.max(1, height), 1, 3000);
  const updateCameraDist = (): void => {
    const dist = height / (2 * Math.tan((FOV * Math.PI) / 360));
    camera.aspect = width / Math.max(1, height);
    camera.position.set(0, 0, dist);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  };
  updateCameraDist();

  function screenToWorld(clientX: number, clientY: number, z = 0): THREE.Vector3 {
    return new THREE.Vector3(clientX - width * 0.5, height * 0.5 - clientY, z);
  }

  // 3D Molten Ember Particle System & 3D Kintsugi Save Shockwaves
  const embers = new EmberSystem3D();
  scene.add(embers.points);
  const shockwaves = new ForgeShockwaveSystem3D();
  scene.add(shockwaves.group);

  // Active 3D Celestial Golden Dragons summoned on click (max 3 simultaneously)
  const dragons: GoldenDragon3D[] = [];

  // Persistent 3D Helical Guardian Dragons coiling around every `.monaco-sash.vertical`
  const MAX_SASH_DRAGONS = 3;
  const sashDragons: HelicalSashDragon3D[] = [];
  let activeSashes: SashBoundsWorld[] = [];

  // Persistent 3D Molten Horizon Waves gliding across every `.monaco-sash.horizontal`
  const MAX_HORIZ_WAVES = 3;
  const horizWaves: HorizontalSashWave3D[] = [];
  let activeHorizSashes: HorizontalSashBoundsWorld[] = [];

  function syncSashDragonPool(count: number): void {
    const target = Math.min(MAX_SASH_DRAGONS, count);
    while (sashDragons.length < target) {
      const guardian = new HelicalSashDragon3D(sashDragons.length * 2.1, 15, 0.62);
      scene.add(guardian.group);
      sashDragons.push(guardian);
    }
    while (sashDragons.length > target) {
      const removed = sashDragons.pop();
      if (removed) {
        scene.remove(removed.group);
        removed.dispose();
      }
    }
  }

  function syncHorizWavePool(count: number): void {
    const target = Math.min(MAX_HORIZ_WAVES, count);
    while (horizWaves.length < target) {
      const wave = new HorizontalSashWave3D(horizWaves.length * 1.7);
      scene.add(wave.group);
      horizWaves.push(wave);
    }
    while (horizWaves.length > target) {
      const removed = horizWaves.pop();
      if (removed) {
        scene.remove(removed.group);
        removed.dispose();
      }
    }
  }

  function summonDragonAtScreen(clientX: number, clientY: number): void {
    const origin = screenToWorld(clientX, clientY, 0);
    embers.burst(origin, 48, 3.1);

    if (dragons.length >= 3) {
      const oldest = dragons.shift();
      if (oldest) {
        scene.remove(oldest.group);
        oldest.dispose();
      }
    }

    const dragon = new GoldenDragon3D(origin, {
      scale: 0.95,
      durationSec: 2.75,
      directionX: clientX > width * 0.65 ? -1 : 1,
    });
    scene.add(dragon.group);
    dragons.push(dragon);
  }

  // Flowing 3D Gold Spine GLSL Ribbon (Sidebar <-> Editor Seam + 90° Status Bar Bend)
  const spineUniforms = {
    uTime: { value: 0 },
    uCursorT: { value: 0.45 },
    uBoost: { value: 1.0 },
  };

  const spineMat = new THREE.ShaderMaterial({
    uniforms: spineUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uCursorT;
      uniform float uBoost;
      varying vec2 vUv;

      void main() {
        float flow = sin(vUv.x * 24.0 - uTime * 4.5) * 0.5 + 0.5;
        float core = exp(-pow((vUv.y - 0.5) * 4.2, 2.0));
        float bead = exp(-pow((vUv.x - uCursorT) * 14.0, 2.0));

        vec3 gold = vec3(0.95, 0.75, 0.30);
        vec3 hot = vec3(1.0, 0.96, 0.80);
        vec3 col = mix(gold, hot, clamp(bead * 0.95 + flow * 0.25, 0.0, 1.0));
        float alpha = clamp((0.22 + 0.16 * flow + bead * 0.78) * core * uBoost, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const spineRibbonGeo = new THREE.BufferGeometry();
  const spineRibbonMesh = new THREE.Mesh(spineRibbonGeo, spineMat);
  spineRibbonMesh.frustumCulled = false;
  scene.add(spineRibbonMesh);

  let lastLayoutSig = '';
  function rebuildSpineRibbon(spineX: number, topY: number, bottomY: number, rightX: number): void {
    const sig = `${Math.round(spineX)}:${Math.round(topY)}:${Math.round(bottomY)}:${Math.round(rightX)}`;
    if (sig === lastLayoutSig) return;
    lastLayoutSig = sig;

    const r = 14;
    const pts: THREE.Vector3[] = [];
    const verticalSteps = 22;
    for (let i = 0; i <= verticalSteps; i++) {
      const y = topY + 34 + ((bottomY - r - (topY + 34)) * i) / verticalSteps;
      pts.push(screenToWorld(spineX, y, -2));
    }
    // 90-degree curved bend into Status Bar
    for (let i = 1; i <= 6; i++) {
      const a = Math.PI + (Math.PI * 0.5 * i) / 6;
      const cx = spineX + r + Math.cos(a) * r;
      const cy = bottomY - r - Math.sin(a) * r;
      pts.push(screenToWorld(cx, cy, -2));
    }
    const horizSteps = 14;
    for (let i = 1; i <= horizSteps; i++) {
      const x = spineX + r + ((rightX - 18 - (spineX + r)) * i) / horizSteps;
      pts.push(screenToWorld(x, bottomY, -2));
    }

    const halfW = 3.2;
    const positions = new Float32Array(pts.length * 2 * 3);
    const uvs = new Float32Array(pts.length * 2 * 2);
    const indices: number[] = [];

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const len = Math.hypot(tx, ty) || 1;
      const nx = (-ty / len) * halfW;
      const ny = (tx / len) * halfW;

      const base = i * 6;
      positions[base] = p.x - nx;
      positions[base + 1] = p.y - ny;
      positions[base + 2] = p.z;
      positions[base + 3] = p.x + nx;
      positions[base + 4] = p.y + ny;
      positions[base + 5] = p.z;

      const u = i / (pts.length - 1);
      const uvBase = i * 4;
      uvs[uvBase] = u;
      uvs[uvBase + 1] = 0;
      uvs[uvBase + 2] = u;
      uvs[uvBase + 3] = 1;

      if (i < pts.length - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);
      }
    }

    spineRibbonGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    spineRibbonGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    spineRibbonGeo.setIndex(indices);
  }

  let mouseX = width * 0.5;
  let mouseY = height * 0.5;
  let lastActivityAt = performance.now();
  let lastDomPoll = 0;
  let smoothCursorT = 0.42;
  let targetCursorT = 0.42;
  let typingHeat = 0;

  function getCaretWorldPos(): THREE.Vector3 {
    const cursorEl = document.querySelector('.part.editor .cursors-layer .cursor');
    if (cursorEl) {
      const r = cursorEl.getBoundingClientRect();
      if (r.height > 2) {
        return screenToWorld(r.left + 2, r.top + r.height * 0.5, 10);
      }
    }
    return screenToWorld(width * 0.5, height * 0.45, 10);
  }

  // Forge Keystroke Sparks + Enter Strike + Cmd+S Sacred 3D Kintsugi Save Seal!
  window.addEventListener(
    'keydown',
    (e) => {
      lastActivityAt = performance.now();
      const active = document.activeElement as HTMLElement | null;
      const inEditor = Boolean(active && active.closest && active.closest('.part.editor'));
      if (!inEditor) return;

      // Cmd+S / Ctrl+S -> 3D Tilted Sacred Kintsugi Gold Seal + Radial Shockwave!
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        const origin = getCaretWorldPos();
        shockwaves.trigger(origin, { radius: 290, isSaveSeal: true });
        embers.burst(origin, 38, 3.6);
        typingHeat = Math.min(1.5, typingHeat + 0.65);
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Typing momentum heats up Gold Spine & Horizontal Horizon Waves
      typingHeat = Math.min(1.3, typingHeat + 0.09);

      if (e.key === 'Enter') {
        const origin = getCaretWorldPos();
        shockwaves.trigger(origin, { radius: 95, isSaveSeal: false });
        embers.burst(origin, 10, 2.0);
      } else if (e.key.length === 1) {
        const origin = getCaretWorldPos();
        embers.burst(origin, 3, 1.35);
      }
    },
    { passive: true }
  );

  window.addEventListener(
    'resize',
    () => {
      width = window.innerWidth;
      height = window.innerHeight;
      renderer.setSize(width, height);
      updateCameraDist();
      replicaLayer.resize();
      lastLayoutSig = '';
    },
    { passive: true }
  );

  window.addEventListener(
    'mousemove',
    (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      lastActivityAt = performance.now();
    },
    { passive: true }
  );

  window.addEventListener(
    'mousedown',
    (e) => {
      if (e.button !== 0) return;
      lastActivityAt = performance.now();
      const target = e.target as HTMLElement | null;
      if (target && target.closest && target.closest('.part.editor')) {
        summonDragonAtScreen(e.clientX, e.clientY);
      }
    },
    { passive: true }
  );

  function pollWorkbench(now: number): void {
    if (now - lastDomPoll < 160) return;
    lastDomPoll = now;

    const editor = document.querySelector('.part.editor');
    const statusbar = document.querySelector('.part.statusbar');
    if (!editor) {
      spineRibbonMesh.visible = false;
      return;
    }

    const edRect = editor.getBoundingClientRect();
    const stRect = statusbar ? statusbar.getBoundingClientRect() : null;
    const spineX = edRect.left;
    const topY = edRect.top;
    const bottomY = stRect ? stRect.top : edRect.bottom;

    spineRibbonMesh.visible = true;
    rebuildSpineRibbon(spineX, topY, bottomY, edRect.right);

    const cursorEl = editor.querySelector('.cursors-layer .cursor');
    if (cursorEl) {
      const cr = cursorEl.getBoundingClientRect();
      if (cr.height > 2 && cr.top >= topY && cr.bottom <= bottomY) {
        const yFrac = (cr.top + cr.height * 0.5 - topY) / Math.max(1, bottomY - topY);
        targetCursorT = Math.max(0.02, Math.min(0.62, yFrac * 0.62));
      }
    }

    const distToSpine = Math.abs(mouseX - spineX);
    spineUniforms.uBoost.value = (distToSpine < 18 ? 1.85 : 1.0) + typingHeat * 0.45;

    // Discover all visible vertical sashes (including `class="monaco-sash mac vertical"`)
    const sashNodes = document.querySelectorAll('.monaco-sash.vertical:not(.disabled)');
    const discovered: SashBoundsWorld[] = [];
    const seenX: number[] = [];

    for (let i = 0; i < sashNodes.length && discovered.length < MAX_SASH_DRAGONS; i++) {
      const el = sashNodes[i] as HTMLElement;
      const r = el.getBoundingClientRect();
      if (r.height < 120) continue;
      const centerX = r.left + r.width * 0.5;
      if (centerX < 24 || centerX > width - 24) continue;
      if (seenX.some((x) => Math.abs(x - centerX) < 18)) continue;
      seenX.push(centerX);

      const isHovered =
        el.classList.contains('hover') ||
        el.classList.contains('active') ||
        (Math.abs(mouseX - centerX) < 16 && mouseY >= r.top && mouseY <= r.bottom);

      const topWorld = screenToWorld(centerX, r.top, 0);
      const bottomWorld = screenToWorld(centerX, r.bottom, 0);
      discovered.push({
        pillarX: topWorld.x,
        topY: topWorld.y,
        bottomY: bottomWorld.y,
        hovered: isHovered,
      });
    }

    activeSashes = discovered;
    syncSashDragonPool(discovered.length);

    // Discover all visible horizontal sashes (including `class="monaco-sash mac horizontal"`)
    const hNodes = document.querySelectorAll('.monaco-sash.horizontal:not(.disabled)');
    const discoveredH: HorizontalSashBoundsWorld[] = [];
    const seenY: number[] = [];

    for (let i = 0; i < hNodes.length && discoveredH.length < MAX_HORIZ_WAVES; i++) {
      const el = hNodes[i] as HTMLElement;
      const r = el.getBoundingClientRect();
      if (r.width < 160) continue;
      const centerY = r.top + r.height * 0.5;
      if (centerY < 32 || centerY > height - 24) continue;
      if (seenY.some((y) => Math.abs(y - centerY) < 18)) continue;
      seenY.push(centerY);

      const isHovered =
        el.classList.contains('hover') ||
        el.classList.contains('active') ||
        (Math.abs(mouseY - centerY) < 16 && mouseX >= r.left && mouseX <= r.right);

      const leftWorld = screenToWorld(r.left, centerY, 0);
      const rightWorld = screenToWorld(r.right, centerY, 0);
      discoveredH.push({
        leftX: leftWorld.x,
        rightX: rightWorld.x,
        barY: leftWorld.y,
        hovered: isHovered || typingHeat > 0.75,
      });
    }

    activeHorizSashes = discoveredH;
    syncHorizWavePool(discoveredH.length);
  }

  let prevTime = performance.now() * 0.001;

  function animate(): void {
    requestAnimationFrame(animate);
    if (document.hidden) return;

    const nowMs = performance.now();
    const nowSec = nowMs * 0.001;
    const dt = Math.min(0.05, Math.max(0.001, nowSec - prevTime));
    prevTime = nowSec;

    // Cool down typing forge momentum smoothly
    typingHeat = Math.max(0, typingHeat - dt * 0.24);

    const hasMotion =
      dragons.length > 0 ||
      embers.activeCount > 0 ||
      shockwaves.activeCount > 0 ||
      sashDragons.length > 0 ||
      horizWaves.length > 0;
    if (!hasMotion && nowMs - lastActivityAt > 12_000) {
      return;
    }

    pollWorkbench(nowMs);
    smoothCursorT += (targetCursorT - smoothCursorT) * 0.14;
    spineUniforms.uTime.value = nowSec;
    spineUniforms.uCursorT.value = smoothCursorT;

    // Update persistent 3D Guardian Dragons coiling around `.monaco-sash.vertical`
    for (let i = 0; i < sashDragons.length && i < activeSashes.length; i++) {
      sashDragons[i].update(dt, nowSec, activeSashes[i], embers);
    }

    // Update persistent 3D Molten Horizon Waves gliding across `.monaco-sash.horizontal`
    for (let i = 0; i < horizWaves.length && i < activeHorizSashes.length; i++) {
      horizWaves[i].update(dt, nowSec, activeHorizSashes[i], embers);
    }

    for (let i = dragons.length - 1; i >= 0; i--) {
      const alive = dragons[i].update(dt, nowSec, embers);
      if (!alive) {
        scene.remove(dragons[i].group);
        dragons[i].dispose();
        dragons.splice(i, 1);
      }
    }

    // Render pixel-exact Kintsugi Gold Spine, Active Explorer Feed, 3D Scope Card, 24K Veins & Cinnabar Fractures
    replicaLayer.render(nowMs, mouseX, mouseY, typingHeat);

    shockwaves.update(dt, nowSec);
    embers.update(dt);
    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
})();
