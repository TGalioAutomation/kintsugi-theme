import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import { findEnclosingScope } from '../src/scopeDetector';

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

describe('generated KINTSUGI color themes', () => {
  const themeFiles = [
    'kintsugi-obsidian-color-theme.json',
    'kintsugi-molten-color-theme.json',
    'kintsugi-kiln-color-theme.json',
  ];

  for (const file of themeFiles) {
    it(`produces valid theme JSON for ${file}`, () => {
      const fullPath = path.resolve(process.cwd(), 'themes', file);
      const raw = fs.readFileSync(fullPath, 'utf8');
      const parsed = JSON.parse(raw) as {
        name: string;
        type: string;
        semanticHighlighting: boolean;
        colors: Record<string, string>;
        tokenColors: unknown[];
      };

      expect(parsed.name).toContain('KINTSUGI');
      expect(parsed.type).toBe('dark');
      expect(parsed.semanticHighlighting).toBe(true);
      expect(parsed.colors['editor.background']).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(parsed.colors['tab.activeBorderTop']).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(parsed.tokenColors.length).toBeGreaterThan(15);
    });
  }
});

describe('Golden Dragon SVG assets', () => {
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

  it('bundles Three.js 3D overlay with exact Kintsugi replica layer and sash targets', () => {
    const bundlePath = path.resolve(process.cwd(), 'overlay', 'kintsugi-3d-overlay.js');
    const code = fs.readFileSync(bundlePath, 'utf8');
    expect(code).toContain('.monaco-sash.vertical');
    expect(code).toContain('.monaco-sash.horizontal');
    expect(code).toContain('kintsugi-replica-canvas');
    expect(code).toContain('.squiggly-error');
    expect(code).toContain('keydown');
  });
});

