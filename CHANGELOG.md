# Changelog

## [1.2.0] - 2026-12-10

### Added
- **3D Horizontal Sash Molten Horizon Wave (`HorizontalSashWave3D`)**: Targets every visible `.monaco-sash.horizontal` (`class="monaco-sash mac horizontal"`, e.g. Editor–Terminal divider and horizontal splits) with a custom GLSL molten plasma beam + a 3D helical liquid-gold flame ribbon gliding left↔right, flaring brightly with sparks on hover/resize.
- **3D Sacred Kintsugi Save Seal (`Cmd+S` / `Ctrl+S`) & Keystroke Forge Anvil Sparks (`ForgeShockwaveSystem3D`)**:
  - Typing inside the editor emits subtle 3D golden anvil micro-sparks from the live caret pixel and dynamically heats up both the Gold Spine and Horizontal Horizon waves.
  - Pressing `Enter` triggers a crisp molten mini-shockwave.
  - Pressing `Cmd+S` / `Ctrl+S` ignites a **3D tilted counter-rotating Sacred Kintsugi Gold Seal + radial molten shockwave** around the cursor and flashes `FORGED IN 24K GOLD` in the Status Bar.
- **3D Forge Webview Sync**: Added the 3D Horizontal Horizon Wave, `✦ Forge Seal (Cmd+S)` trigger button, and live `onDidSaveTextDocument` synchronization.

## [1.1.0] - 2026-12-10

### Added
- **Three.js 3D Engine (Offline Bundled)**: True 3D volumetric molten 24K Golden Dragon (`36`-joint articulated tube mesh + custom Fresnel GLSL shader + 3D antler horns, whiskers, dorsal flame crest, and GPU ember particles).
- **3D Helical Sash Guardian Dragons**: Persistent 3D Golden Dragons coiling helically up and down around visible `.monaco-sash.vertical` (`class="monaco-sash mac vertical"`) pillars, accelerating and glowing brighter on sash hover/resize.
- **Built-In Three.js 3D Forge Stage (`KINTSUGI: Open 3D Dragon & Obsidian Forge`)**: Zero-hack interactive 3D Obsidian Monolith with GLSL Voronoi fractures & liquid-gold weld shader, live-synced with real editor clicks, diagnostics, and fixes.
- **Native Click Dragon & Control Center Commands**: `KINTSUGI: Summon Golden Dragon at Cursor` and `KINTSUGI: Toggle Golden Dragon on Editor Click`.

### Fixed
- **Zero Text Clipping on Editor Click**: Reduced native SVG dragon frame intrinsic size to `84×14px` with `DecorationRangeBehavior.ClosedClosed` and double-buffered frame swapping so Monaco's `.view-line` baseline never shifts or hides code text.
- **CSP-Safe Workbench Overlay**: Copies `kintsugi-3d-overlay.js` and `kintsugi-overlay.css` alongside `workbench.html` using external same-origin tags compatible with Electron's `script-src 'self'`.

## [1.0.0] - 2026-12-10
- Initial release with 3 themes (`KINTSUGI Obsidian`, `KINTSUGI Molten`, `KINTSUGI Kiln`), The Gold Spine & 3D Scope Elevation, Live Error Fractures → Molten Gold Welds, and Status Bar Telemetry Conduit.
