import * as THREE from 'three';

export interface LiveElementalPalette {
  readonly accent: THREE.Color;
  readonly accentDeep: THREE.Color;
  readonly accentHot: THREE.Color;
  readonly error: THREE.Color;
  readonly accentRgb: [number, number, number];
  readonly accentHotRgb: [number, number, number];
  readonly errorRgb: [number, number, number];
  readonly isLight: boolean;
}

function parseCssColor(raw: string, fallbackHex: string): THREE.Color {
  const trimmed = raw.trim();
  if (!trimmed) return new THREE.Color(fallbackHex);
  try {
    return new THREE.Color(trimmed);
  } catch {
    return new THREE.Color(fallbackHex);
  }
}

function colorToRgb255(c: THREE.Color): [number, number, number] {
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

export function buildElementalPalette(
  accentHex: string,
  errorHex: string,
  isLight: boolean
): LiveElementalPalette {
  const accent = parseCssColor(accentHex, '#F6C453');
  const accentDeep = accent.clone().multiplyScalar(isLight ? 0.72 : 0.68);
  const accentHot = isLight
    ? accent.clone().lerp(new THREE.Color('#3B2408'), 0.18)
    : accent.clone().lerp(new THREE.Color('#FFFBF0'), 0.68);
  const error = parseCssColor(errorHex, '#F26655');

  return {
    accent,
    accentDeep,
    accentHot,
    error,
    accentRgb: colorToRgb255(accent),
    accentHotRgb: colorToRgb255(accentHot),
    errorRgb: colorToRgb255(error),
    isLight,
  };
}

/**
 * Reads VS Code / Antigravity live computed CSS variables on `.monaco-workbench`
 * so switching between any of the 13 KINTSUGI themes morphs all 3D shaders instantaneously.
 */
export function sampleWorkbenchPalette(): LiveElementalPalette {
  const root =
    (document.querySelector('.monaco-workbench') as HTMLElement | null) ?? document.body;
  const style = window.getComputedStyle(root);

  const accentRaw =
    style.getPropertyValue('--vscode-tab-activeBorderTop').trim() ||
    style.getPropertyValue('--vscode-editorCursor-foreground').trim() ||
    '#F6C453';
  const errorRaw = style.getPropertyValue('--vscode-editorError-foreground').trim() || '#F26655';
  const bgRaw = style.getPropertyValue('--vscode-editor-background').trim() || '#0F1115';

  const bgColor = parseCssColor(bgRaw, '#0F1115');
  const bgLum = 0.2126 * bgColor.r + 0.7152 * bgColor.g + 0.0722 * bgColor.b;
  const isLight = bgLum > 0.45;

  return buildElementalPalette(accentRaw, errorRaw, isLight);
}

export function rgbaStr(rgb: readonly [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
}
