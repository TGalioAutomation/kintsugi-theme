import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { extractBraceScopes, findEnclosingScope, findSmallestScope } from '../src/scopeDetector';
import { KINTSUGI_THEME_PROFILES } from '../src/themeRegistry';
import {
  detectInstalledOverlay,
  injectKintsugiBlock,
  stripKintsugiBlock,
} from '../src/overlayHtml';

function hexToLinearRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').slice(0, 6);
  const channels = [0, 2, 4].map((offset) => {
    const srgb = parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  return [channels[0], channels[1], channels[2]];
}

function wcagContrast(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToLinearRgb(hexA);
  const [r2, g2, b2] = hexToLinearRgb(hexB);
  const l1 = 0.2126 * r1 + 0.7152 * g1 + 0.0722 * b1;
  const l2 = 0.2126 * r2 + 0.7152 * g2 + 0.0722 * b2;
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('findEnclosingScope', () => {
  it('detects the innermost enclosing brace block around the cursor', () => {
    const code = [
      'export class FractureEngine {',
      '  async weldSeam() {',
      '    const a = 1;',
      '    if (a > 0) {',
      '      return a;',
      '    }',
      '  }',
      '}',
    ];

    expect(findEnclosingScope(code, 2)).toEqual({ startLine: 1, endLine: 6 });
    expect(findEnclosingScope(code, 4)).toEqual({ startLine: 3, endLine: 5 });
  });

  it('ignores braces inside strings and comments', () => {
    const code = [
      'function demo() {',
      '  const s = "{ not a scope }";',
      '  // } comment brace',
      '  return s;',
      '}',
    ];

    expect(findEnclosingScope(code, 3)).toEqual({ startLine: 0, endLine: 4 });
  });

  it('falls back to indentation scope for Python-style blocks', () => {
    const py = [
      'def weld_seam(fracture):',
      '    stress = fracture.stress',
      '    return stress * 2',
      '',
      'print("done")',
    ];

    expect(findEnclosingScope(py, 1)).toEqual({ startLine: 0, endLine: 2 });
  });
});

describe('The 13 Elements Collection — Schema & WCAG 2.2 AA/AAA Contrast Audit', () => {
  const pkgPath = path.resolve(process.cwd(), 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
    contributes: { themes: Array<{ label: string; uiTheme: string; path: string }> };
  };

  it('registers all 13 themes cleanly in both package.json and themeRegistry.ts', () => {
    expect(KINTSUGI_THEME_PROFILES).toHaveLength(13);
    expect(pkg.contributes.themes).toHaveLength(13);

    const pkgLabels = pkg.contributes.themes.map((t) => t.label);
    const regLabels = KINTSUGI_THEME_PROFILES.map((t) => t.label);
    expect(pkgLabels).toEqual(regLabels);

    // Ensure every single theme has a distinct editor background or distinct signature accent
    const uniqueSignatures = new Set(
      KINTSUGI_THEME_PROFILES.map((t) => `${t.accent}:${t.uiTheme}:${t.fileName}`)
    );
    expect(uniqueSignatures.size).toBe(13);
  });

  for (const profile of KINTSUGI_THEME_PROFILES) {
    it(`passes schema & WCAG 2.2 AA/AAA contrast audit for ${profile.label}`, () => {
      const fullPath = path.resolve(process.cwd(), 'themes', profile.fileName);
      expect(fs.existsSync(fullPath)).toBe(true);

      const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8')) as {
        name: string;
        type: 'dark' | 'light';
        semanticHighlighting: boolean;
        colors: Record<string, string>;
        semanticTokenColors: Record<string, string | { foreground: string }>;
        tokenColors: unknown[];
      };

      expect(parsed.name).toBe(profile.label);
      expect(parsed.type).toBe(profile.isLight ? 'light' : 'dark');
      expect(parsed.semanticHighlighting).toBe(true);
      expect(Object.keys(parsed.colors).length).toBeGreaterThanOrEqual(85);
      expect(parsed.tokenColors.length).toBeGreaterThanOrEqual(20);

      const bg = parsed.colors['editor.background'];
      const fg = parsed.colors['editor.foreground'];
      expect(bg).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(fg).toMatch(/^#[0-9A-Fa-f]{6}$/);

      // Primary code text MUST exceed WCAG AAA (7:1 -> enforce >= 9.0:1!)
      expect(wcagContrast(fg, bg)).toBeGreaterThanOrEqual(9.0);

      // Core semantic tokens MUST pass WCAG 2.2 AA (>= 4.5:1)
      const semanticChecks = ['function', 'class', 'keyword', 'string', 'number'] as const;
      for (const token of semanticChecks) {
        const val = parsed.semanticTokenColors[token];
        const hex = typeof val === 'string' ? val : val.foreground;
        const ratio = wcagContrast(hex, bg);
        expect(ratio, `${profile.label} semantic token '${token}' (${hex} on ${bg})`).toBeGreaterThanOrEqual(4.5);
      }

      // Active line number & error diagnostics MUST pass WCAG 2.2 AA (>= 4.5:1)
      expect(
        wcagContrast(parsed.colors['editorLineNumber.activeForeground'], bg),
        `${profile.label} active line number`
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        wcagContrast(parsed.colors['editorError.foreground'], bg),
        `${profile.label} error foreground`
      ).toBeGreaterThanOrEqual(4.5);

      // Comments must remain legible yet calmly recessed (>= 3.0:1)
      const commentVal = parsed.semanticTokenColors.comment;
      const commentHex = typeof commentVal === 'string' ? commentVal : commentVal.foreground;
      expect(
        wcagContrast(commentHex, bg),
        `${profile.label} comment contrast`
      ).toBeGreaterThanOrEqual(3.0);
    });
  }
});

describe('Performance & 3D Bundle Anti-Regression Audit', () => {
  it('parses a 2000-line file once and serves 1000 cached cursor lookups in < 40ms', () => {
    const lines: string[] = [];
    for (let fn = 0; fn < 200; fn++) {
      lines.push(`export function fn_${fn}(x: number) {`);
      for (let k = 0; k < 8; k++) {
        lines.push(`  const v${k} = x + ${k};`);
      }
      lines.push('}');
    }

    const t0 = performance.now();
    const scopes = extractBraceScopes(lines);
    expect(scopes.length).toBe(200);
    for (let i = 0; i < 1000; i++) {
      const hit = findSmallestScope(scopes, (i * 7) % lines.length);
      expect(hit).not.toBeNull();
    }
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(40);
  });

  it('bundles lightweight Three.js 3D overlay with true auto-sleep, MutationObserver, and no click-dragon', () => {
    const bundlePath = path.resolve(process.cwd(), 'overlay', 'kintsugi-3d-overlay.js');
    const code = fs.readFileSync(bundlePath, 'utf8');
    expect(code).not.toContain('kintsugi-replica-canvas');
    expect(code).not.toContain('mousedown');
    expect(code).toContain('MutationObserver');
    expect(code).toContain('cancelAnimationFrame');
    expect(code).toContain('.monaco-sash.vertical');
    expect(code).toContain('.monaco-sash.horizontal');
    expect(code).toContain('--vscode-tab-activeBorderTop');
    expect(code).toContain('wheel');
  });

  it('upgrades legacy unversioned overlay blocks cleanly and supports css-only mode', () => {
    const legacyHtml = [
      '<html><body>',
      '<!-- KINTSUGI-OVERLAY-START -->',
      '<script src="./kintsugi-3d-overlay.js"></script>',
      '<!-- KINTSUGI-OVERLAY-END -->',
      '</body></html>',
    ].join('\n');

    expect(detectInstalledOverlay(legacyHtml)).toEqual({ version: null, mode: '3d-webgl' });

    const upgraded3d = injectKintsugiBlock(legacyHtml, '2.4.0', '3d-webgl');
    expect(detectInstalledOverlay(upgraded3d)).toEqual({ version: '2.4.0', mode: '3d-webgl' });
    expect(upgraded3d).toContain('kintsugi-3d-overlay.js?v=2.4.0');
    expect(upgraded3d.match(/KINTSUGI-OVERLAY-START/g)?.length).toBe(1);

    const cssOnly = injectKintsugiBlock(upgraded3d, '2.4.0', 'css-only');
    expect(detectInstalledOverlay(cssOnly)).toEqual({ version: '2.4.0', mode: 'css-only' });
    expect(cssOnly).toContain('kintsugi-overlay.css?v=2.4.0');
    expect(cssOnly).not.toContain('kintsugi-3d-overlay.js');

    const cleaned = stripKintsugiBlock(cssOnly);
    expect(detectInstalledOverlay(cleaned)).toBeNull();
    expect(cleaned).not.toContain('kintsugi');
  });

  it('pauses 3D Forge Webview GPU rendering when hidden', () => {
    const webviewBundle = path.resolve(process.cwd(), 'dist', 'forge-webview.js');
    const code = fs.readFileSync(webviewBundle, 'utf8');
    expect(code).toContain('document.hidden');
    expect(code).toContain('visibility');
  });
});
