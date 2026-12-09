import * as THREE from 'three';
import { EmberSystem3D, GoldenDragon3D } from './dragon3d';
import { HelicalSashDragon3D, SashBoundsWorld } from './sashDragon3d';
import { HorizontalSashBoundsWorld, HorizontalSashWave3D } from './horizontalSash3d';
import { ForgeShockwaveSystem3D } from './forgeShockwave3d';
import { KintsugiReplicaLayer } from './kintsugiReplicaLayer';
import { LiveElementalPalette, sampleWorkbenchPalette } from './liveThemePalette';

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
  let activePalette: LiveElementalPalette = sampleWorkbenchPalette();
  const embers = new EmberSystem3D();
  embers.setColors(activePalette.accent, activePalette.accentHot, activePalette.isLight);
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
  let lastDomPoll = 0;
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

      // Cmd+S / Ctrl+S -> 3D Tilted Sacred Kintsugi Save Seal + Radial Shockwave!
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        const origin = getCaretWorldPos();
        shockwaves.trigger(origin, { radius: 290, isSaveSeal: true, palette: activePalette });
        embers.burst(origin, 38, 3.6);
        typingHeat = Math.min(1.5, typingHeat + 0.65);
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Typing momentum heats up Focus Rail & Horizontal Horizon Waves
      typingHeat = Math.min(1.3, typingHeat + 0.09);

      if (e.key === 'Enter') {
        const origin = getCaretWorldPos();
        shockwaves.trigger(origin, { radius: 95, isSaveSeal: false, palette: activePalette });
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

  let lastPalettePoll = 0;

  function pollWorkbench(now: number): void {
    if (now - lastPalettePoll > 500) {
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

    if (now - lastDomPoll < 160) return;
    lastDomPoll = now;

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
        calmFactor: Math.max(0.32, 1 - typingHeat * 0.62),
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

    // Render pixel-exact Kintsugi Focus Rail, Explorer Feed, 3D Scope Card, Veins & Error Fractures
    replicaLayer.render(nowMs, mouseX, mouseY, typingHeat, activePalette);

    shockwaves.update(dt, nowSec);
    embers.update(dt);
    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
})();
