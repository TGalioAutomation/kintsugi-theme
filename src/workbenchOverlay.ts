import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vscode from 'vscode';
import {
  CSS_FILE,
  detectInstalledOverlay,
  injectKintsugiBlock,
  JS_FILE,
  OverlayMode,
  stripKintsugiBlock,
} from './overlayHtml';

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

function writeOverlayAssets(
  extensionPath: string,
  workbenchDir: string,
  mode: OverlayMode
): void {
  fs.copyFileSync(
    path.join(extensionPath, 'overlay', CSS_FILE),
    path.join(workbenchDir, CSS_FILE)
  );
  const targetJs = path.join(workbenchDir, JS_FILE);
  if (mode === '3d-webgl') {
    fs.copyFileSync(path.join(extensionPath, 'overlay', JS_FILE), targetJs);
  } else if (fs.existsSync(targetJs)) {
    fs.unlinkSync(targetJs);
  }
}

/**
 * Automatically updates already-installed overlay files in workbenchDir when the
 * user upgrades the KINTSUGI .vsix so stale old overlay scripts never linger.
 */
export async function syncInstalledOverlayIfPresent(
  extensionPath: string,
  version: string
): Promise<void> {
  const htmlPath = locateWorkbenchHtml();
  if (!htmlPath) return;

  try {
    const currentHtml = fs.readFileSync(htmlPath, 'utf8');
    const installed = detectInstalledOverlay(currentHtml);
    if (!installed) return;
    if (installed.version === version) return;

    const workbenchDir = path.dirname(htmlPath);
    writeOverlayAssets(extensionPath, workbenchDir, installed.mode);
    const updatedHtml = injectKintsugiBlock(currentHtml, version, installed.mode);
    fs.writeFileSync(htmlPath, updatedHtml, 'utf8');

    const reload = await vscode.window.showInformationMessage(
      `KINTSUGI auto-synced your active Surface Overlay to v${version} (cleared old laggy bundle). Reload Window to apply.`,
      'Reload Window'
    );
    if (reload === 'Reload Window') {
      await vscode.commands.executeCommand('workbench.action.reloadWindow');
    }
  } catch {
    // Non-fatal if workbench directory is read-only; user can run command manually
  }
}

export async function enableWorkbenchOverlay(
  extensionPath: string,
  version: string
): Promise<void> {
  const htmlPath = locateWorkbenchHtml();
  if (!htmlPath) {
    void vscode.window.showErrorMessage(
      'KINTSUGI: Could not locate the editor workbench.html file for this host build.'
    );
    return;
  }

  const pick = await vscode.window.showQuickPick<vscode.QuickPickItem & { mode: OverlayMode }>(
    [
      {
        label: '$(zap) CSS-Only Ultra-Fast Mode (Recommended — 0% GPU, Zero Lag)',
        description: 'Crisp elemental tab crown, sidebar bar & glowing resize sashes (no WebGL)',
        mode: 'css-only',
      },
      {
        label: '$(sparkle) Three.js 3D Sash & Save Seal Mode (Auto-Sleep WebGL)',
        description: '3D vertical sash dragon, horizontal wave & Cmd+S seal (sleeps to 0% GPU when idle)',
        mode: '3d-webgl',
      },
    ],
    {
      title: 'KINTSUGI Surface Overlay Mode',
      placeHolder: 'Choose zero-GPU CSS mode or Auto-Sleep Three.js 3D mode',
    }
  );
  if (!pick) return;

  const confirm = await vscode.window.showWarningMessage(
    `Enable KINTSUGI Overlay (${pick.mode === 'css-only' ? 'CSS-Only Ultra-Fast' : 'Three.js Auto-Sleep 3D'})? A .kintsugi.bak backup of workbench.html is created automatically.`,
    { modal: true },
    'Enable Overlay'
  );

  if (confirm !== 'Enable Overlay') {
    return;
  }

  try {
    const workbenchDir = path.dirname(htmlPath);
    writeOverlayAssets(extensionPath, workbenchDir, pick.mode);

    const backupPath = `${htmlPath}.kintsugi.bak`;
    const currentHtml = fs.readFileSync(htmlPath, 'utf8');
    if (!fs.existsSync(backupPath)) {
      fs.writeFileSync(backupPath, stripKintsugiBlock(currentHtml), 'utf8');
    }

    const updatedHtml = injectKintsugiBlock(currentHtml, version, pick.mode);
    fs.writeFileSync(htmlPath, updatedHtml, 'utf8');

    const reload = await vscode.window.showInformationMessage(
      `KINTSUGI Overlay v${version} (${pick.mode}) enabled cleanly. Reload window to apply.`,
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
      'KINTSUGI Surface Overlay removed cleanly. Reload window to restore default workbench.',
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
