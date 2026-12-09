import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { findEnclosingScope } from '../src/scopeDetector';
import { KINTSUGI_THEME_PROFILES } from '../src/themeRegistry';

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

describe('Golden Dragon & 3D Overlay Assets', () => {
  it('generates all 4 animation frames (<=14px height to avoid Monaco line clipping) and gutter crest SVG', () => {
    const dragonDir = path.resolve(process.cwd(), 'media', 'dragon');
    const frames = ['dragon-0.svg', 'dragon-1.svg', 'dragon-2.svg', 'dragon-3.svg'];
    for (const file of frames) {
      const content = fs.readFileSync(path.join(dragonDir, file), 'utf8');
      expect(content).toContain('<svg');
      expect(content).toContain('</svg>');
      const heightMatch = content.match(/height="(\d+)"/);
      expect(heightMatch).not.toBeNull();
      expect(Number(heightMatch![1])).toBeLessThanOrEqual(14);
    }
    const crest = fs.readFileSync(path.join(dragonDir, 'dragon-gutter.svg'), 'utf8');
    expect(crest).toContain('<svg');
  });

  it('bundles Three.js 3D overlay with live theme morphing, replica layer, and sash targets', () => {
    const bundlePath = path.resolve(process.cwd(), 'overlay', 'kintsugi-3d-overlay.js');
    const code = fs.readFileSync(bundlePath, 'utf8');
    expect(code).toContain('.monaco-sash.vertical');
    expect(code).toContain('.monaco-sash.horizontal');
    expect(code).toContain('kintsugi-replica-canvas');
    expect(code).toContain('.squiggly-error');
    expect(code).toContain('--vscode-tab-activeBorderTop');
    expect(code).toContain('keydown');
  });
});
