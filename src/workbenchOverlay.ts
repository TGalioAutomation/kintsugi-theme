import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';

const START_MARKER = '<!-- KINTSUGI-OVERLAY-START -->';
const END_MARKER = '<!-- KINTSUGI-OVERLAY-END -->';
const CSS_FILE = 'kintsugi-overlay.css';
const JS_FILE = 'kintsugi-3d-overlay.js';

const CANDIDATE_RELATIVE_PATHS = [
  'out/vs/code/electron-sandbox/workbench/workbench.html',
  'out/vs/code/electron-sandbox/workbench/workbench-esm.html',
  'out/vs/code/electron-browser/workbench/workbench.html',
  'out/vs/workbench/workbench.desktop.main.html',
];

export function locateWorkbenchHtml(): string | null {
  const appRoot = vscode.env.appRoot;
  for (const rel of CANDIDATE_RELATIVE_PATHS) {
    const full = path.join(appRoot, rel);
    if (fs.existsSync(full)) {
      return full;
    }
  }
  return null;
}

export function stripKintsugiBlock(html: string): string {
  const pattern = new RegExp(`${START_MARKER}[\\s\\S]*?${END_MARKER}\\s*`, 'g');
  return html.replace(pattern, '');
}

export function injectKintsugiBlock(html: string): string {
  const cleaned = stripKintsugiBlock(html);
  // External same-directory tags obey Electron's strict `script-src 'self'` CSP
  const payload = [
    START_MARKER,
    `<link rel="stylesheet" href="./${CSS_FILE}" />`,
    `<script src="./${JS_FILE}"></script>`,
    END_MARKER,
  ].join('\n');

  if (cleaned.includes('</html>')) {
    return cleaned.replace('</html>', `${payload}\n</html>`);
  }
  return `${cleaned}\n${payload}\n`;
}

export async function enableWorkbenchOverlay(extensionPath: string): Promise<void> {
  const htmlPath = locateWorkbenchHtml();
  if (!htmlPath) {
    void vscode.window.showErrorMessage(
      'KINTSUGI: Could not locate the editor workbench.html file for this host build.'
    );
    return;
  }

  const confirm = await vscode.window.showWarningMessage(
    'Enable KINTSUGI 3D Three.js Surface Overlay (includes 3D Golden Dragons coiling around vertical monaco-sash dividers + click dragons)? A .kintsugi.bak backup is created automatically.',
    { modal: true },
    'Enable 3D Overlay'
  );

  if (confirm !== 'Enable 3D Overlay') {
    return;
  }

  try {
    const workbenchDir = path.dirname(htmlPath);
    const srcCss = path.join(extensionPath, 'overlay', CSS_FILE);
    const srcJs = path.join(extensionPath, 'overlay', JS_FILE);

    // Copy overlay assets right alongside workbench.html for CSP-safe loading
    fs.copyFileSync(srcCss, path.join(workbenchDir, CSS_FILE));
    fs.copyFileSync(srcJs, path.join(workbenchDir, JS_FILE));

    const backupPath = `${htmlPath}.kintsugi.bak`;
    const currentHtml = fs.readFileSync(htmlPath, 'utf8');
    if (!fs.existsSync(backupPath)) {
      fs.writeFileSync(backupPath, stripKintsugiBlock(currentHtml), 'utf8');
    }

    const updatedHtml = injectKintsugiBlock(currentHtml);
    fs.writeFileSync(htmlPath, updatedHtml, 'utf8');

    const reload = await vscode.window.showInformationMessage(
      'KINTSUGI 3D Surface Overlay enabled (Gold Spine + Sash Coiling Dragons + Click Dragons). Reload window to activate.',
      'Reload Window'
    );
    if (reload === 'Reload Window') {
      await vscode.commands.executeCommand('workbench.action.reloadWindow');
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    void vscode.window.showErrorMessage(
      `KINTSUGI: Failed to update workbench.html (${message}). Ensure you have write permission to ${htmlPath}.`
    );
  }
}

export async function disableWorkbenchOverlay(): Promise<void> {
  const htmlPath = locateWorkbenchHtml();
  if (!htmlPath) {
    void vscode.window.showErrorMessage(
      'KINTSUGI: Could not locate the editor workbench.html file.'
    );
    return;
  }

  try {
    const workbenchDir = path.dirname(htmlPath);
    const currentHtml = fs.readFileSync(htmlPath, 'utf8');
    const restored = stripKintsugiBlock(currentHtml);
    fs.writeFileSync(htmlPath, restored, 'utf8');

    for (const f of [CSS_FILE, JS_FILE]) {
      const target = path.join(workbenchDir, f);
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
    }

    const reload = await vscode.window.showInformationMessage(
      'KINTSUGI 3D Surface Overlay removed cleanly. Reload window to restore default workbench.',
      'Reload Window'
    );
    if (reload === 'Reload Window') {
      await vscode.commands.executeCommand('workbench.action.reloadWindow');
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    void vscode.window.showErrorMessage(
      `KINTSUGI: Failed to clean workbench.html (${message}).`
    );
  }
}
