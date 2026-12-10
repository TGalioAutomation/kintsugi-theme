export const START_MARKER_PREFIX = '<!-- KINTSUGI-OVERLAY-START';
export const END_MARKER = '<!-- KINTSUGI-OVERLAY-END -->';
export const CSS_FILE = 'kintsugi-overlay.css';
export const JS_FILE = 'kintsugi-3d-overlay.js';

export type OverlayMode = 'css-only' | '3d-webgl';

const BLOCK_REGEX = /<!-- KINTSUGI-OVERLAY-START[^>]*-->[\s\S]*?<!-- KINTSUGI-OVERLAY-END -->\s*/g;
const HEADER_REGEX = /<!-- KINTSUGI-OVERLAY-START(?:\s+v([^\s]+))?(?:\s+mode=([^\s]+))?\s*-->/;

export interface InstalledOverlayMeta {
  readonly version: string | null;
  readonly mode: OverlayMode;
}

export function stripKintsugiBlock(html: string): string {
  return html.replace(BLOCK_REGEX, '');
}

export function detectInstalledOverlay(html: string): InstalledOverlayMeta | null {
  const match = html.match(HEADER_REGEX);
  if (!match) return null;
  const version = match[1] ?? null;
  const rawMode = match[2];
  const mode: OverlayMode = rawMode === 'css-only' ? 'css-only' : '3d-webgl';
  return { version, mode };
}

export function injectKintsugiBlock(
  html: string,
  version: string,
  mode: OverlayMode = '3d-webgl'
): string {
  const cleaned = stripKintsugiBlock(html);
  const vQuery = encodeURIComponent(version);
  const lines = [
    `<!-- KINTSUGI-OVERLAY-START v${version} mode=${mode} -->`,
    `<link rel="stylesheet" href="./${CSS_FILE}?v=${vQuery}" />`,
  ];
  if (mode === '3d-webgl') {
    lines.push(`<script src="./${JS_FILE}?v=${vQuery}"></script>`);
  }
  lines.push(END_MARKER);
  const payload = lines.join('\n');

  if (cleaned.includes('</html>')) {
    return cleaned.replace('</html>', `${payload}\n</html>`);
  }
  return `${cleaned}\n${payload}\n`;
}
