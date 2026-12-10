import * as THREE from 'three';
import { EmberSystem3D, GoldenDragon3D } from './dragon3d';
import { HelicalSashDragon3D } from './sashDragon3d';
import { HorizontalSashWave3D } from './horizontalSash3d';
import { ForgeShockwaveSystem3D } from './forgeShockwave3d';
import { buildElementalPalette, LiveElementalPalette } from './liveThemePalette';

const MONOLITH_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

// Real-time GLSL Voronoi Kintsugi Fracture + Elemental Molten Weld + Specular Monolith Shader
const MONOLITH_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uFracture;
  uniform float uWeld;
  uniform vec2 uMouse;
  uniform vec3 uColorMain;
  uniform vec3 uColorHot;
  uniform vec3 uColorError;
  uniform float uIsLight;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453);
  }

  // Returns distance to nearest Voronoi cell border (true stone fracture cracks!)
  float voronoiEdge(vec2 x) {
    vec2 n = floor(x);
    vec2 f = fract(x);
    vec2 mg, mr;
    float md = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = hash2(n + g);
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < md) {
          md = d;
          mr = r;
          mg = g;
        }
      }
    }
    md = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = mg + vec2(float(i), float(j));
        vec2 o = hash2(n + g);
        vec2 r = g + o - f;
        if (dot(mr - r, mr - r) > 0.00001) {
          md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
        }
      }
    }
    return md;
  }

  void main() {
    float grain = fract(sin(dot(vUv * 420.0, vec2(12.9898, 78.233))) * 43758.5453) * 0.025;
    vec3 darkStone = vec3(0.045, 0.052, 0.068) + grain;
    vec3 lightPaper = vec3(0.92, 0.89, 0.84) - grain * 0.8;
    vec3 baseSurface = mix(darkStone, lightPaper, uIsLight);

    vec3 lightPos = vec3(uMouse.x * 260.0, uMouse.y * 160.0, 170.0);
    vec3 L = normalize(lightPos - vWorldPos);
    vec3 V = normalize(vec3(0.0, 0.0, 420.0) - vWorldPos);
    vec3 H = normalize(L + V);
    float diff = max(dot(vNormal, L), 0.0);
    float spec = pow(max(dot(vNormal, H), 0.0), 36.0);

    vec3 col = baseSurface * (0.72 + 0.35 * diff) + mix(vec3(0.24, 0.21, 0.16), vec3(0.12, 0.10, 0.08), uIsLight) * spec * 0.45;

    vec2 warped = vUv * vec2(5.2, 3.2) + vec2(sin(vUv.y * 6.0) * 0.12, cos(vUv.x * 5.0) * 0.12);
    float edge1 = voronoiEdge(warped);
    float edge2 = voronoiEdge(warped * 2.1 + 1.7);
    float crackLine = smoothstep(0.048, 0.006, edge1) + 0.45 * smoothstep(0.032, 0.004, edge2);
    float crackGlow = smoothstep(0.16, 0.0, edge1);

    float spineCore = exp(-pow((vUv.x - 0.08) * 58.0, 2.0));
    float spineHalo = exp(-pow((vUv.x - 0.08) * 14.0, 2.0));
    float spineFlow = 0.72 + 0.28 * sin(vUv.y * 22.0 - uTime * 4.2);

    float weldWave = smoothstep(uWeld * 1.35 + 0.05, uWeld * 1.35 - 0.28, vUv.x);
    vec3 crackColor = mix(uColorError * (1.15 + 0.3 * sin(uTime * 5.0)), mix(uColorMain, uColorHot, spec * 1.4 + 0.2), weldWave);
    float crackIntensity = clamp(max(uFracture, uWeld * 0.92), 0.18, 1.0);

    if (uIsLight > 0.5) {
      col = mix(col, crackColor, clamp(crackLine * 0.85 * crackIntensity, 0.0, 0.95));
      col = mix(col, uColorMain, clamp((spineCore * 0.95 + spineHalo * 0.2) * spineFlow, 0.0, 0.95));
    } else {
      col += crackColor * crackLine * (1.35 * crackIntensity);
      col += crackColor * crackGlow * (0.28 * crackIntensity);
      col += mix(uColorMain, uColorHot, spineCore) * (spineCore * 1.25 + spineHalo * 0.32) * spineFlow;
    }

    float rimX = smoothstep(0.46, 0.5, abs(vUv.x - 0.5));
    float rimY = smoothstep(0.45, 0.5, abs(vUv.y - 0.5));
    col = mix(col, uColorMain, max(rimX, rimY) * 0.28);

    gl_FragColor = vec4(col, 1.0);
  }
`;

(function initKintsugiForgeStage() {
  const container = document.getElementById('stage');
  if (!container) return;

  const statusText = document.getElementById('hud-status');
  const setStatus = (text: string): void => {
    if (statusText) statusText.textContent = text;
  };

  let width = container.clientWidth || window.innerWidth;
  let height = container.clientHeight || window.innerHeight;

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height);
  renderer.setClearColor(0x050608, 1);
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, width / Math.max(1, height), 1, 2200);
  camera.position.set(0, 0, 440);

  // 3D Sculpted Volcanic Obsidian / Washi Monolith Slab
  let activePalette: LiveElementalPalette = buildElementalPalette('#F6C453', '#F26655', false);
  const slabUniforms = {
    uTime: { value: 0 },
    uFracture: { value: 0.35 },
    uWeld: { value: 1.0 },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uColorMain: { value: activePalette.accent.clone() },
    uColorHot: { value: activePalette.accentHot.clone() },
    uColorError: { value: activePalette.error.clone() },
    uIsLight: { value: 0.0 },
  };

  const slabGeo = new THREE.BoxGeometry(460, 270, 18, 1, 1, 1);
  const slabMat = new THREE.ShaderMaterial({
    vertexShader: MONOLITH_VERTEX,
    fragmentShader: MONOLITH_FRAGMENT,
    uniforms: slabUniforms,
  });
  const monolith = new THREE.Mesh(slabGeo, slabMat);
  monolith.position.set(0, 0, -45);
  scene.add(monolith);

  // 3D Molten Ember Particles, Click Dragons, Left-Spine Guardian, Horizontal Horizon Wave & Save Seal
  const embers = new EmberSystem3D();
  scene.add(embers.points);
  const shockwaves = new ForgeShockwaveSystem3D();
  scene.add(shockwaves.group);
  const dragons: GoldenDragon3D[] = [];
  const spineGuardian = new HelicalSashDragon3D(0.4, 17, 0.66);
  const horizonWave = new HorizontalSashWave3D(0.9);
  monolith.add(spineGuardian.group);
  monolith.add(horizonWave.group);

  let targetFracture = 0.35;
  let targetWeld = 1.0;
  const mouseNdc = new THREE.Vector2(0, 0);

  function summonDragon(worldOrigin?: THREE.Vector3): void {
    const origin =
      worldOrigin ??
      new THREE.Vector3((Math.random() - 0.5) * 180, (Math.random() - 0.5) * 90, 20);
    embers.burst(origin, 54, 3.0);

    if (dragons.length >= 3) {
      const oldest = dragons.shift();
      if (oldest) {
        scene.remove(oldest.group);
        oldest.dispose();
      }
    }

    const dragon = new GoldenDragon3D(origin, {
      scale: 0.85,
      durationSec: 3.1,
      directionX: origin.x > 60 ? -1 : 1,
      colorMain: activePalette.accent,
      colorDeep: activePalette.accentDeep,
      colorHot: activePalette.accentHot,
      isLight: activePalette.isLight,
    });
    scene.add(dragon.group);
    dragons.push(dragon);
  }

  function applyThemePalette(msg: {
    name?: string;
    element?: string;
    accent?: string;
    accentBright?: string;
    error?: string;
    isLight?: boolean;
  }): void {
    activePalette = buildElementalPalette(
      msg.accentBright ?? msg.accent ?? '#F6C453',
      msg.error ?? '#F26655',
      Boolean(msg.isLight)
    );
    (slabUniforms.uColorMain.value as THREE.Color).copy(activePalette.accent);
    (slabUniforms.uColorHot.value as THREE.Color).copy(activePalette.accentHot);
    (slabUniforms.uColorError.value as THREE.Color).copy(activePalette.error);
    slabUniforms.uIsLight.value = activePalette.isLight ? 1.0 : 0.0;

    renderer.setClearColor(activePalette.isLight ? 0xebe5d8 : 0x050608, 1);
    embers.setColors(activePalette.accent, activePalette.accentHot, activePalette.isLight);
    spineGuardian.setPalette(activePalette);
    horizonWave.setPalette(activePalette);

    const titleEl = document.querySelector('.brand-title') as HTMLElement | null;
    if (titleEl && msg.name) {
      titleEl.textContent = `${msg.name.toUpperCase()} · THREE.JS 3D FORGE`;
      titleEl.style.color = msg.accentBright ?? '#F6C453';
    }
    if (msg.element) {
      setStatus(`✦ ${msg.element} — Click monolith to summon 3D Elemental Dragon`);
    }
  }

  function triggerFracture(): void {
    targetFracture = 1.0;
    targetWeld = 0.0;
    setStatus('⚡ OBSIDIAN FRACTURED — Cinnabar tension active');
  }

  function triggerGoldWeld(): void {
    targetFracture = 0.85;
    targetWeld = 1.0;
    setStatus('✦ WELDED IN 24K LIQUID GOLD — Celestial Dragon summoned');
    summonDragon(new THREE.Vector3(-120, 0, 18));
  }

  // Click anywhere on the 3D viewport -> raycast to z=15 plane & summon 3D Golden Dragon!
  const raycaster = new THREE.Raycaster();
  const clickPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -15);
  const hitPoint = new THREE.Vector3();

  renderer.domElement.addEventListener('pointerdown', (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
    if (raycaster.ray.intersectPlane(clickPlane, hitPoint)) {
      summonDragon(hitPoint.clone());
      setStatus('🐉 3D GOLDEN DRAGON SUMMONED AT CLICK');
    }
  });

  let panelVisible = true;
  let lastPointerMoveAt = performance.now();

  window.addEventListener(
    'pointermove',
    (e) => {
      lastPointerMoveAt = performance.now();
      mouseNdc.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      mouseNdc.y = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    },
    { passive: true }
  );

  function triggerSaveSeal(): void {
    const center = new THREE.Vector3(0, 0, 22);
    shockwaves.trigger(center, { radius: 240, isSaveSeal: true, palette: activePalette });
    embers.burst(center, 46, 3.4);
    setStatus('✦ FORGE SAVE SEAL IGNITED — 3D Sacred Kintsugi Shockwave');
  }

  // HUD Buttons
  document.getElementById('btn-dragon')?.addEventListener('click', () => {
    summonDragon();
    setStatus('🐉 3D GOLDEN DRAGON SUMMONED');
  });
  document.getElementById('btn-seal')?.addEventListener('click', triggerSaveSeal);
  document.getElementById('btn-fracture')?.addEventListener('click', triggerFracture);
  document.getElementById('btn-weld')?.addEventListener('click', triggerGoldWeld);

  // Live Sync Messages from VS Code Extension Host!
  window.addEventListener('message', (event) => {
    const msg = event.data as
      | {
          type?: string;
          visible?: boolean;
          name?: string;
          element?: string;
          accent?: string;
          accentBright?: string;
          error?: string;
          isLight?: boolean;
        }
      | undefined;
    if (!msg?.type) return;
    if (msg.type === 'visibility') {
      panelVisible = Boolean(msg.visible);
    } else if (msg.type === 'theme') {
      applyThemePalette(msg);
    } else if (msg.type === 'dragon') {
      summonDragon();
      setStatus('🐉 EDITOR CLICK SYNC — 3D Elemental Dragon summoned');
    } else if (msg.type === 'save') {
      triggerSaveSeal();
    } else if (msg.type === 'fracture') {
      triggerFracture();
    } else if (msg.type === 'weld') {
      triggerGoldWeld();
    }
  });

  window.addEventListener('resize', () => {
    width = container.clientWidth || window.innerWidth;
    height = container.clientHeight || window.innerHeight;
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  });

  // Launch an introductory 3D Golden Dragon sweep on stage open
  setTimeout(() => summonDragon(new THREE.Vector3(-130, -15, 22)), 250);

  let prevRenderMs = performance.now();
  const spineBounds = { pillarX: -193, topY: 132, bottomY: -132, hovered: false };
  const horizonBounds = { leftX: -185, rightX: 222, barY: -98, hovered: false };

  function animate(): void {
    requestAnimationFrame(animate);
    // Pause GPU completely when Webview tab is hidden or window minimized!
    if (document.hidden || !panelVisible) return;

    const nowMs = performance.now();
    const hasBurst = dragons.length > 0 || shockwaves.activeCount > 0;
    const isIdle = !hasBurst && nowMs - lastPointerMoveAt > 6000;
    const minIntervalMs = hasBurst ? 16 : isIdle ? 50 : 33;
    if (nowMs - prevRenderMs < minIntervalMs) return;

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevRenderMs) * 0.001));
    prevRenderMs = nowMs;
    const nowSec = nowMs * 0.001;

    slabUniforms.uTime.value = nowSec;
    slabUniforms.uFracture.value += (targetFracture - slabUniforms.uFracture.value) * 0.06;
    slabUniforms.uWeld.value += (targetWeld - slabUniforms.uWeld.value) * 0.045;
    slabUniforms.uMouse.value.lerp(mouseNdc, 0.08);

    // Subtle 3D architectural parallax tilt following pointer
    monolith.rotation.y += (mouseNdc.x * 0.22 - monolith.rotation.y) * 0.06;
    monolith.rotation.x += (-mouseNdc.y * 0.14 - monolith.rotation.x) * 0.06;

    // Update the Helical Guardian Dragon & Horizontal Horizon Wave with zero heap allocs
    spineBounds.hovered = mouseNdc.x < -0.45;
    spineGuardian.update(dt, nowSec, spineBounds, embers);

    horizonBounds.hovered = mouseNdc.y < -0.35;
    horizonWave.update(dt, nowSec, horizonBounds, embers);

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

  animate();
})();
