import * as THREE from 'three';
import { EmberSystem3D } from './dragon3d';
import { HelicalSashDragon3D, SashBoundsWorld } from './sashDragon3d';
import { HorizontalSashBoundsWorld, HorizontalSashWave3D } from './horizontalSash3d';
import { ForgeShockwaveSystem3D } from './forgeShockwave3d';
import { LiveElementalPalette, sampleWorkbenchPalette } from './liveThemePalette';

declare global {
  interface Window {
    __KINTSUGI_3D_OVERLAY_ACTIVE__?: boolean;
  }
}

interface MutableSashBounds {
  pillarX: number;
  topY: number;
  bottomY: number;
  hovered: boolean;
  calmFactor: number;
}

interface MutableHorizBounds {
  leftX: number;
  rightX: number;
  barY: number;
  hovered: boolean;
}

// ============================================================================
// KINTSUGI v2.3 — Audited Zero-Lag Three.js Workbench Overlay
// - Event-driven MutationObserver theme sync (zero periodic getComputedStyle!)
// - Zero per-frame heap allocations & zero idle GPU particle buffer uploads
// - Smart FPS governor: 60fps Save Seal burst, 28fps ambient, 10fps idle
// - Instant yield during scroll & fast typing so editor stays locked smooth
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

  const MAX_SASH_DRAGONS = 1;
  const MAX_HORIZ_WAVES = 1;
  const sashDragons: HelicalSashDragon3D[] = [];
  const horizWaves: HorizontalSashWave3D[] = [];
  let activeSashes: MutableSashBounds[] = [];
  let activeHorizSashes: MutableHorizBounds[] = [];

  function syncPaletteNow(): void {
    activePalette = sampleWorkbenchPalette();
    embers.setColors(activePalette.accent, activePalette.accentHot, activePalette.isLight);
    for (let i = 0; i < sashDragons.length; i++) {
      sashDragons[i].setPalette(activePalette);
    }
    for (let i = 0; i < horizWaves.length; i++) {
      horizWaves[i].setPalette(activePalette);
    }
  }

  // Event-driven MutationObserver replaces 1.2s periodic getComputedStyle() polling!
  let paletteTimer: number | undefined;
  const schedulePaletteSync = (): void => {
    if (paletteTimer !== undefined) {
      window.clearTimeout(paletteTimer);
    }
    paletteTimer = window.setTimeout(() => {
      paletteTimer = undefined;
      syncPaletteNow();
    }, 140);
  };

  const themeObserver = new MutationObserver(schedulePaletteSync);
  themeObserver.observe(document.body, {
    attributes: true,
    attributeFilter: ['class', 'style'],
  });
  const wbNode = document.querySelector('.monaco-workbench');
  if (wbNode) {
    themeObserver.observe(wbNode, {
      attributes: true,
      attributeFilter: ['class', 'style'],
    });
  }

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

  let mouseX = width * 0.5;
  let mouseY = height * 0.5;
  let lastActivityAt = performance.now();
  let lastScrollAt = 0;
  let lastTypingAt = 0;
  let lastDomPoll = 0;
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

  window.addEventListener(
    'keydown',
    (e) => {
      const now = performance.now();
      lastActivityAt = now;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        const active = document.activeElement as HTMLElement | null;
        if (active && active.closest && active.closest('.part.editor')) {
          const origin = getCaretWorldPos();
          shockwaves.trigger(origin, { radius: 240, isSaveSeal: true, palette: activePalette });
          embers.burst(origin, 24, 3.2);
        }
        return;
      }

      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        lastTypingAt = now;
        typingHeat = Math.min(1.2, typingHeat + 0.14);
      }
    },
    { passive: true }
  );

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

  function pollSashes(now: number): void {
    if (!forceDomRefresh && now - lastDomPoll < 2000) return;
    forceDomRefresh = false;
    lastDomPoll = now;

    const sashNodes = document.querySelectorAll('.monaco-sash.vertical:not(.disabled)');
    const discovered: MutableSashBounds[] = [];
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

    const hNodes = document.querySelectorAll('.monaco-sash.horizontal:not(.disabled)');
    const discoveredH: MutableHorizBounds[] = [];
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
    const hasSaveBurst = shockwaves.activeCount > 0;

    // Yield immediately during active wheel scroll or rapid typing bursts (zero input latency!)
    if (!hasSaveBurst && (nowMs - lastScrollAt < 180 || nowMs - lastTypingAt < 200)) {
      return;
    }

    const isIdle = !hasSaveBurst && embers.activeCount === 0 && nowMs - lastActivityAt > 8000;

    // True FPS governor (no longer trapped at 60fps by ambient embers!):
    // 60fps only for Cmd+S Save Seal burst, 28fps ambient, 10fps idle
    const minIntervalMs = hasSaveBurst ? 16 : isIdle ? 100 : 36;
    if (nowMs - prevRenderMs < minIntervalMs) return;

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevRenderMs) * 0.001));
    prevRenderMs = nowMs;
    const nowSec = nowMs * 0.001;

    typingHeat = Math.max(0, typingHeat - dt * 0.35);
    pollSashes(nowMs);

    if (
      sashDragons.length === 0 &&
      horizWaves.length === 0 &&
      !hasSaveBurst &&
      embers.activeCount === 0
    ) {
      return;
    }

    const calm = Math.max(0.28, 1 - typingHeat * 0.65);

    // Mutate reusable bounds in place (zero per-frame object allocations)
    for (let i = 0; i < sashDragons.length && i < activeSashes.length; i++) {
      const s = activeSashes[i];
      s.hovered = Math.abs(mouseX - (s.pillarX + width * 0.5)) < 16;
      s.calmFactor = calm;
      sashDragons[i].update(dt, nowSec, s as SashBoundsWorld, embers);
    }

    for (let i = 0; i < horizWaves.length && i < activeHorizSashes.length; i++) {
      const h = activeHorizSashes[i];
      h.hovered = Math.abs(mouseY - (height * 0.5 - h.barY)) < 16;
      horizWaves[i].update(dt, nowSec, h as HorizontalSashBoundsWorld, embers);
    }

    shockwaves.update(dt, nowSec);
    embers.update(dt);
    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
})();
