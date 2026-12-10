import * as THREE from 'three';
import { EmberSystem3D, GoldenDragon3D } from './dragon3d';
import { HelicalSashDragon3D, SashBoundsWorld } from './sashDragon3d';
import { HorizontalSashBoundsWorld, HorizontalSashWave3D } from './horizontalSash3d';
import { ForgeShockwaveSystem3D } from './forgeShockwave3d';
import { LiveElementalPalette, sampleWorkbenchPalette } from './liveThemePalette';

declare global {
  interface Window {
    __KINTSUGI_3D_OVERLAY_ACTIVE__?: boolean;
  }
}

// ============================================================================
// KINTSUGI v2.1 — Zero-Lag Lightweight Three.js Workbench Overlay
// - Single 1x-DPR WebGL layer (no stacked Canvas2D, no branching veins over code)
// - Smart FPS governor: 60fps on click/save bursts, 30fps ambient, yields on scroll
// - Lazy DOM sash polling (resize/mouseup/1500ms) -> zero layout thrashing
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
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
  } catch {
    return;
  }

  // Keep pixelRatio at 1.0 to cut Retina GPU fill-rate by 4x (zero editor stutter)
  renderer.setPixelRatio(1);
  renderer.setSize(width, height);
  renderer.setClearColor(0x000000, 0);

  const canvas = renderer.domElement;
  canvas.id = 'kintsugi-surface-canvas';
  document.body.appendChild(canvas);

  const scene = new THREE.Scene();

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

  let activePalette: LiveElementalPalette = sampleWorkbenchPalette();
  const embers = new EmberSystem3D();
  embers.setColors(activePalette.accent, activePalette.accentHot, activePalette.isLight);
  scene.add(embers.points);

  const shockwaves = new ForgeShockwaveSystem3D();
  scene.add(shockwaves.group);

  const dragons: GoldenDragon3D[] = [];

  // Keep ambient 3D pillars ultra-lean (1 primary vertical sash + 1 primary horizontal sash)
  const MAX_SASH_DRAGONS = 1;
  const MAX_HORIZ_WAVES = 1;
  const sashDragons: HelicalSashDragon3D[] = [];
  const horizWaves: HorizontalSashWave3D[] = [];
  let activeSashes: SashBoundsWorld[] = [];
  let activeHorizSashes: HorizontalSashBoundsWorld[] = [];

  function syncSashDragonPool(count: number): void {
    const target = Math.min(MAX_SASH_DRAGONS, count);
    while (sashDragons.length < target) {
      const guardian = new HelicalSashDragon3D(0.4, 13, 0.56);
      guardian.setPalette(activePalette);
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
      const wave = new HorizontalSashWave3D(0.7);
      wave.setPalette(activePalette);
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
    embers.burst(origin, 28, 2.8);

    if (dragons.length >= 2) {
      const oldest = dragons.shift();
      if (oldest) {
        scene.remove(oldest.group);
        oldest.dispose();
      }
    }

    const dragon = new GoldenDragon3D(origin, {
      scale: 0.9,
      durationSec: 2.3,
      directionX: clientX > width * 0.65 ? -1 : 1,
      colorMain: activePalette.accent,
      colorDeep: activePalette.accentDeep,
      colorHot: activePalette.accentHot,
      isLight: activePalette.isLight,
    });
    scene.add(dragon.group);
    dragons.push(dragon);
  }

  let mouseX = width * 0.5;
  let mouseY = height * 0.5;
  let lastActivityAt = performance.now();
  let lastScrollAt = 0;
  let lastDomPoll = 0;
  let lastPalettePoll = 0;
  let typingHeat = 0;
  let forceDomRefresh = true;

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

  // Only trigger heavy 3D pulse on Cmd+S (no per-keystroke DOM queries while fast-typing!)
  window.addEventListener(
    'keydown',
    (e) => {
      lastActivityAt = performance.now();
      typingHeat = Math.min(1.2, typingHeat + 0.12);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        const active = document.activeElement as HTMLElement | null;
        if (active && active.closest && active.closest('.part.editor')) {
          const origin = getCaretWorldPos();
          shockwaves.trigger(origin, { radius: 240, isSaveSeal: true, palette: activePalette });
          embers.burst(origin, 26, 3.2);
        }
      }
    },
    { passive: true }
  );

  // Yield WebGL ticks briefly while wheel-scrolling so Monaco scrolling stays silky smooth
  window.addEventListener(
    'wheel',
    () => {
      lastScrollAt = performance.now();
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
      forceDomRefresh = true;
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
    'mouseup',
    () => {
      forceDomRefresh = true;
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
    if (now - lastPalettePoll > 1200) {
      lastPalettePoll = now;
      activePalette = sampleWorkbenchPalette();
      embers.setColors(activePalette.accent, activePalette.accentHot, activePalette.isLight);
      for (const guardian of sashDragons) {
        guardian.setPalette(activePalette);
      }
      for (const wave of horizWaves) {
        wave.setPalette(activePalette);
      }
    }

    if (!forceDomRefresh && now - lastDomPoll < 1500) return;
    forceDomRefresh = false;
    lastDomPoll = now;

    // Discover primary vertical sash (`class="monaco-sash mac vertical"`)
    const sashNodes = document.querySelectorAll('.monaco-sash.vertical:not(.disabled)');
    const discovered: SashBoundsWorld[] = [];
    for (let i = 0; i < sashNodes.length && discovered.length < MAX_SASH_DRAGONS; i++) {
      const el = sashNodes[i] as HTMLElement;
      const r = el.getBoundingClientRect();
      if (r.height < 160) continue;
      const centerX = r.left + r.width * 0.5;
      if (centerX < 24 || centerX > width - 24) continue;

      const topWorld = screenToWorld(centerX, r.top, 0);
      const bottomWorld = screenToWorld(centerX, r.bottom, 0);
      discovered.push({
        pillarX: topWorld.x,
        topY: topWorld.y,
        bottomY: bottomWorld.y,
        hovered: false,
        calmFactor: 1,
      });
    }
    activeSashes = discovered;
    syncSashDragonPool(discovered.length);

    // Discover primary horizontal sash (`class="monaco-sash mac horizontal"`)
    const hNodes = document.querySelectorAll('.monaco-sash.horizontal:not(.disabled)');
    const discoveredH: HorizontalSashBoundsWorld[] = [];
    for (let i = 0; i < hNodes.length && discoveredH.length < MAX_HORIZ_WAVES; i++) {
      const el = hNodes[i] as HTMLElement;
      const r = el.getBoundingClientRect();
      if (r.width < 180) continue;
      const centerY = r.top + r.height * 0.5;
      if (centerY < 32 || centerY > height - 24) continue;

      const leftWorld = screenToWorld(r.left, centerY, 0);
      const rightWorld = screenToWorld(r.right, centerY, 0);
      discoveredH.push({
        leftX: leftWorld.x,
        rightX: rightWorld.x,
        barY: leftWorld.y,
        hovered: false,
      });
    }
    activeHorizSashes = discoveredH;
    syncHorizWavePool(discoveredH.length);
  }

  let prevRenderMs = performance.now();

  function animate(): void {
    requestAnimationFrame(animate);
    if (document.hidden) return;

    const nowMs = performance.now();

    // Yield immediately during active scroll bursts so editor scrolling is 100% butter-smooth
    if (nowMs - lastScrollAt < 160) return;

    const hasBurst = dragons.length > 0 || shockwaves.activeCount > 0 || embers.activeCount > 0;
    const isIdle = !hasBurst && nowMs - lastActivityAt > 8000;

    // Frame-rate governor: 60fps on click/save bursts, 30fps ambient, 12fps idle
    const minIntervalMs = hasBurst ? 16 : isIdle ? 80 : 33;
    if (nowMs - prevRenderMs < minIntervalMs) return;

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevRenderMs) * 0.001));
    prevRenderMs = nowMs;
    const nowSec = nowMs * 0.001;

    typingHeat = Math.max(0, typingHeat - dt * 0.35);
    pollWorkbench(nowMs);

    const calm = Math.max(0.28, 1 - typingHeat * 0.65);

    for (let i = 0; i < sashDragons.length && i < activeSashes.length; i++) {
      const s = activeSashes[i];
      const hovered = Math.abs(mouseX - (s.pillarX + width * 0.5)) < 16;
      sashDragons[i].update(dt, nowSec, { ...s, hovered, calmFactor: calm }, embers);
    }

    for (let i = 0; i < horizWaves.length && i < activeHorizSashes.length; i++) {
      const h = activeHorizSashes[i];
      const hovered = Math.abs(mouseY - (height * 0.5 - h.barY)) < 16;
      horizWaves[i].update(dt, nowSec, { ...h, hovered }, embers);
    }

    for (let i = dragons.length - 1; i >= 0; i--) {
      const alive = dragons[i].update(dt, nowSec, embers);
      if (!alive) {
        scene.remove(dragons[i].group);
        dragons[i].dispose();
        dragons.splice(i, 1);
      }
    }

    shockwaves.update(dt, nowSec);
    embers.update(dt);
    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
})();
