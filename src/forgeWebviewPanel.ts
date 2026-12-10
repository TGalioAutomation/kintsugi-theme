import * as crypto from 'node:crypto';
import * as path from 'node:path';
import * as vscode from 'vscode';
import { KintsugiThemeProfile } from './themeRegistry';

export class ForgeWebviewPanel implements vscode.Disposable {
  private panel: vscode.WebviewPanel | undefined;
  private lastTheme: KintsugiThemeProfile | undefined;

  constructor(private readonly extensionPath: string) {}

  public open(initialTheme?: KintsugiThemeProfile): void {
    if (initialTheme) {
      this.lastTheme = initialTheme;
    }
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.Beside);
      if (this.lastTheme) {
        this.notifyTheme(this.lastTheme);
      }
      return;
    }

    this.panel = vscode.window.createWebviewPanel(
      'kintsugi3dForge',
      'KINTSUGI 3D Forge',
      vscode.ViewColumn.Beside,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [vscode.Uri.file(path.join(this.extensionPath, 'dist'))],
      }
    );

    const scriptUri = this.panel.webview.asWebviewUri(
      vscode.Uri.file(path.join(this.extensionPath, 'dist', 'forge-webview.js'))
    );
    const nonce = crypto.randomBytes(16).toString('hex');

    this.panel.webview.html = this.buildHtml(this.panel.webview.cspSource, scriptUri.toString(), nonce);
    if (this.lastTheme) {
      setTimeout(() => {
        if (this.lastTheme) this.notifyTheme(this.lastTheme);
      }, 250);
    }
    this.panel.onDidChangeViewState((e) => {
      void this.panel?.webview.postMessage({
        type: 'visibility',
        visible: e.webviewPanel.visible,
      });
    });
    this.panel.onDidDispose(() => {
      this.panel = undefined;
    });
  }

  public notifyTheme(profile: KintsugiThemeProfile): void {
    this.lastTheme = profile;
    if (!this.panel) return;
    void this.panel.webview.postMessage({
      type: 'theme',
      name: profile.label,
      element: profile.element,
      accent: profile.accent,
      accentBright: profile.accentBright,
      error: profile.error,
      isLight: profile.isLight,
    });
  }

  public notifyEvent(type: 'dragon' | 'fracture' | 'weld' | 'save'): void {
    if (!this.panel) return;
    void this.panel.webview.postMessage({ type });
  }

  private buildHtml(cspSource: string, scriptSrc: string, nonce: string): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta
    http-equiv="Content-Security-Policy"
    content="default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src ${cspSource} data:;"
  />
  <title>KINTSUGI 3D Forge</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body, #stage {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #050608;
      color: #ece7dd;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    canvas { display: block; cursor: crosshair; }
    .hud-top {
      position: fixed;
      top: 16px;
      left: 18px;
      right: 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      pointer-events: none;
      z-index: 10;
    }
    .brand {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .brand-title {
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 0.18em;
      color: #f6c453;
    }
    .brand-sub {
      font-size: 11px;
      color: #8f96a3;
    }
    .hud-bottom {
      position: fixed;
      bottom: 18px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      gap: 10px;
      padding: 8px 12px;
      background: rgba(15, 17, 21, 0.82);
      border: 1px solid rgba(232, 190, 99, 0.28);
      border-radius: 999px;
      backdrop-filter: blur(12px);
      z-index: 10;
    }
    button {
      appearance: none;
      border: 1px solid rgba(232, 190, 99, 0.35);
      background: rgba(232, 190, 99, 0.1);
      color: #f6c453;
      padding: 6px 14px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.16s ease;
    }
    button:hover {
      background: rgba(246, 196, 83, 0.25);
      border-color: #f6c453;
      box-shadow: 0 0 14px rgba(246, 196, 83, 0.32);
    }
    button.danger {
      border-color: rgba(242, 95, 76, 0.45);
      background: rgba(242, 95, 76, 0.12);
      color: #ff8c7d;
    }
    button.danger:hover {
      background: rgba(242, 95, 76, 0.28);
      border-color: #f25f4c;
      box-shadow: 0 0 14px rgba(242, 95, 76, 0.35);
    }
  </style>
</head>
<body>
  <div id="stage"></div>
  <div class="hud-top">
    <div class="brand">
      <span class="brand-title">KINTSUGI · THREE.JS 3D FORGE</span>
      <span id="hud-status" class="brand-sub">Click anywhere on the obsidian monolith to summon the 3D Golden Dragon</span>
    </div>
  </div>
  <div class="hud-bottom">
    <button id="btn-dragon">🐉 Summon 3D Dragon</button>
    <button id="btn-seal">✦ Forge Seal (Cmd+S)</button>
    <button id="btn-fracture" class="danger">⚡ Crack Stone</button>
    <button id="btn-weld">✧ Weld in 24K Gold</button>
  </div>
  <script nonce="${nonce}" src="${scriptSrc}"></script>
</body>
</html>`;
  }

  public dispose(): void {
    this.panel?.dispose();
  }
}
