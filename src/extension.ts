import * as vscode from 'vscode';
import { GoldSpineController } from './goldSpineController';
import { FractureWeldController, TelemetryStats } from './fractureWeldController';
import { ForgeWebviewPanel } from './forgeWebviewPanel';
import {
  disableWorkbenchOverlay,
  enableWorkbenchOverlay,
  syncInstalledOverlayIfPresent,
} from './workbenchOverlay';
import {
  isKnownKintsugiTheme,
  KINTSUGI_THEME_PROFILES,
  KintsugiThemeProfile,
  resolveThemeProfile,
} from './themeRegistry';

function getActiveThemeProfile(): KintsugiThemeProfile {
  const current = vscode.workspace.getConfiguration('workbench').get<string>('colorTheme', '');
  return resolveThemeProfile(current);
}

function isKintsugiThemeActive(): boolean {
  const current = vscode.workspace.getConfiguration('workbench').get<string>('colorTheme', '');
  return isKnownKintsugiTheme(current);
}

export function activate(context: vscode.ExtensionContext): void {
  const extVersion = (context.extension.packageJSON as { version?: string })?.version ?? '2.4.0';
  const goldSpine = new GoldSpineController(context.extensionPath);
  const fractureWeld = new FractureWeldController(context.extensionPath);
  const forgePanel = new ForgeWebviewPanel(context.extensionPath);
  let lastFractureCount = 0;
  let lastWeldCount = 0;
  let cachedThemeProfile: KintsugiThemeProfile = getActiveThemeProfile();
  let cachedSpineEnabled = true;
  let saveFlashTimer: NodeJS.Timeout | undefined;

  const statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 120);
  statusItem.command = 'kintsugi.openControlCenter';
  statusItem.tooltip = 'KINTSUGI — The Living Obsidian IDE (Click to open Control Center)';

  const syncConfiguration = (): void => {
    const cfg = vscode.workspace.getConfiguration('kintsugi');
    const onlyOnKintsugi = cfg.get<boolean>('onlyWhenKintsugiThemeActive', false);
    const themeGate = !onlyOnKintsugi || isKintsugiThemeActive();

    const spineEnabled = themeGate && cfg.get<boolean>('goldSpine.enabled', true);
    const dimInactiveCode = themeGate && cfg.get<boolean>('focusMode.dimInactiveCode', false);
    const inactiveOpacity = cfg.get<number>('focusMode.inactiveOpacity', 0.62);
    const fractureEnabled = themeGate && cfg.get<boolean>('fractureWeld.enabled', true);
    const inlineTelemetry = cfg.get<boolean>('fractureWeld.inlineTelemetry', true);
    const scarDurationMinutes = cfg.get<number>('fractureWeld.scarDurationMinutes', 45);
    const showStatusBar = themeGate && cfg.get<boolean>('statusBar.enabled', true);

    const themeProfile = getActiveThemeProfile();
    cachedThemeProfile = themeProfile;
    cachedSpineEnabled = spineEnabled;
    goldSpine.configure({
      enabled: spineEnabled,
      dimInactiveCode,
      inactiveOpacity,
      themeProfile,
    });
    forgePanel.notifyTheme(themeProfile);
    fractureWeld.configure({
      enabled: fractureEnabled,
      inlineTelemetry,
      scarDurationMinutes,
    });

    if (showStatusBar) {
      renderStatusBar(statusItem, fractureWeld.getStats(), cachedSpineEnabled);
      statusItem.show();
    } else {
      statusItem.hide();
    }
  };

  const renderStatusBar = (
    item: vscode.StatusBarItem,
    stats: TelemetryStats,
    spineEnabled: boolean
  ): void => {
    const spineLabel = spineEnabled ? 'Spine Active' : 'Spine Standby';
    const seamWord = stats.goldSeamsWelded === 1 ? 'seam' : 'seams';
    const fracWord = stats.activeFractures === 1 ? 'fracture' : 'fractures';
    item.text = `$(sparkle) ${spineLabel} · ${stats.goldSeamsWelded} ${seamWord} · ${stats.activeFractures} ${fracWord}`;
    item.color = stats.activeFractures > 0 ? cachedThemeProfile.error : cachedThemeProfile.accentBright;
  };

  context.subscriptions.push(
    goldSpine,
    fractureWeld,
    forgePanel,
    statusItem,
    fractureWeld.onStatsChanged((stats) => {
      renderStatusBar(statusItem, stats, cachedSpineEnabled);

      // Live-sync real editor diagnostics to the Three.js 3D Forge stage
      if (stats.goldSeamsWelded > lastWeldCount) {
        forgePanel.notifyEvent('weld');
      } else if (stats.activeFractures > lastFractureCount) {
        forgePanel.notifyEvent('fracture');
      }
      lastWeldCount = stats.goldSeamsWelded;
      lastFractureCount = stats.activeFractures;
    }),
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      goldSpine.scheduleRefresh(editor);
      fractureWeld.refreshAllVisibleEditors();
    }),
    vscode.window.onDidChangeTextEditorSelection((event) => {
      goldSpine.scheduleRefresh(event.textEditor);
    }),
    vscode.workspace.onDidCloseTextDocument((doc) => {
      goldSpine.handleDocumentClosed(doc.uri);
      fractureWeld.handleDocumentClosed(doc.uri);
    }),
    vscode.workspace.onDidSaveTextDocument(() => {
      forgePanel.notifyEvent('save');
      if (saveFlashTimer) {
        clearTimeout(saveFlashTimer);
      }
      statusItem.text = '$(flame) FORGED IN 24K GOLD';
      statusItem.color = '#FFF4C2';
      saveFlashTimer = setTimeout(() => {
        saveFlashTimer = undefined;
        renderStatusBar(statusItem, fractureWeld.getStats(), cachedSpineEnabled);
      }, 1100);
    }),
    {
      dispose: () => {
        if (saveFlashTimer) clearTimeout(saveFlashTimer);
      },
    },
    vscode.languages.onDidChangeDiagnostics((event) => {
      fractureWeld.handleDiagnosticsChange(event);
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (
        event.affectsConfiguration('kintsugi') ||
        event.affectsConfiguration('workbench.colorTheme')
      ) {
        syncConfiguration();
      }
    })
  );

  // Register Commands
  context.subscriptions.push(
    vscode.commands.registerCommand('kintsugi.open3dForge', () => {
      forgePanel.open(getActiveThemeProfile());
    }),

    vscode.commands.registerCommand('kintsugi.toggleGoldSpine', async () => {
      const cfg = vscode.workspace.getConfiguration('kintsugi');
      const next = !cfg.get<boolean>('goldSpine.enabled', true);
      await cfg.update('goldSpine.enabled', next, vscode.ConfigurationTarget.Global);
      void vscode.window.showInformationMessage(
        `KINTSUGI Gold Spine & 3D Scope Elevation: ${next ? 'Enabled' : 'Disabled'}`
      );
    }),

    vscode.commands.registerCommand('kintsugi.toggleFocusDimming', async () => {
      const cfg = vscode.workspace.getConfiguration('kintsugi');
      const next = !cfg.get<boolean>('focusMode.dimInactiveCode', false);
      await cfg.update('focusMode.dimInactiveCode', next, vscode.ConfigurationTarget.Global);
      void vscode.window.showInformationMessage(
        `KINTSUGI Deep Focus Dimming: ${next ? 'Enabled' : 'Disabled'}`
      );
    }),

    vscode.commands.registerCommand('kintsugi.toggleFractureWeld', async () => {
      const cfg = vscode.workspace.getConfiguration('kintsugi');
      const next = !cfg.get<boolean>('fractureWeld.enabled', true);
      await cfg.update('fractureWeld.enabled', next, vscode.ConfigurationTarget.Global);
      void vscode.window.showInformationMessage(
        `KINTSUGI Error Fractures & Molten Gold Welds: ${next ? 'Enabled' : 'Disabled'}`
      );
    }),

    vscode.commands.registerCommand('kintsugi.triggerDemoWeld', () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        void vscode.window.showWarningMessage(
          'KINTSUGI: Open any code file first to trigger the live Fracture → Gold Weld demo.'
        );
        return;
      }
      fractureWeld.triggerDemoWeld(editor);
    }),

    vscode.commands.registerCommand('kintsugi.clearGoldScars', () => {
      fractureWeld.clearAllScars();
      void vscode.window.showInformationMessage('KINTSUGI: Cleared all session gold battle scars.');
    }),

    vscode.commands.registerCommand('kintsugi.enableWorkbenchOverlay', async () => {
      await enableWorkbenchOverlay(context.extensionPath, extVersion);
    }),

    vscode.commands.registerCommand('kintsugi.disableWorkbenchOverlay', async () => {
      await disableWorkbenchOverlay();
    }),

    vscode.commands.registerCommand('kintsugi.openControlCenter', async () => {
      const cfg = vscode.workspace.getConfiguration('kintsugi');
      const spineOn = cfg.get<boolean>('goldSpine.enabled', true);
      const focusDimOn = cfg.get<boolean>('focusMode.dimInactiveCode', false);
      const weldOn = cfg.get<boolean>('fractureWeld.enabled', true);
      const stats = fractureWeld.getStats();

      const picks: Array<vscode.QuickPickItem & { action: string }> = [
        {
          label: `$(eye) Deep Focus Dimming (Inactive Code): ${focusDimOn ? 'ON' : 'OFF'}`,
          description: 'Softly dim lines outside active function for tunnel-vision focus',
          action: 'toggleFocusDim',
        },
        {
          label: '$(globe) Open 3D Dragon & Obsidian Forge (Three.js Live Stage)',
          description: 'Interactive 3D GLSL Voronoi Obsidian Monolith + 3D Golden Dragon',
          action: 'open3dForge',
        },
        {
          label: '$(zap) Trigger Live Demo: Fracture → Molten 24K Gold Weld',
          description: 'Crack current line red, then weld it in liquid gold',
          action: 'demo',
        },
        {
          label: `$(sparkle) Gold Spine & 3D Scope Elevation: ${spineOn ? 'ON' : 'OFF'}`,
          description: 'Toggle vertical 24K scope clamp & molten cursor bead',
          action: 'toggleSpine',
        },
        {
          label: `$(zap) Error Fractures & Molten Gold Welds: ${weldOn ? 'ON' : 'OFF'}`,
          description: `${stats.goldSeamsWelded} gold seams · ${stats.activeFractures} fractures`,
          action: 'toggleWeld',
        },
        {
          label: '$(symbol-color) Switch KINTSUGI Elemental Theme (13 Themes)',
          description: 'Obsidian · Vermilion · Jade · Abyssal · Sakuragi · Telemetry · Washi Light...',
          action: 'switchTheme',
        },
        {
          label: '$(layers) Enable Full Surface Shader Overlay (Opt-In)',
          description: 'Lightweight Three.js 3D sash guardian, horizontal wave & Cmd+S save seal',
          action: 'enableOverlay',
        },
        {
          label: '$(close-all) Disable Full Surface Shader Overlay',
          description: 'Restore clean unmodified workbench.html',
          action: 'disableOverlay',
        },
        {
          label: '$(trash) Clear Session Gold Scars',
          description: 'Reset brushed-gold repair history for this session',
          action: 'clearScars',
        },
      ];

      const chosen = await vscode.window.showQuickPick(picks, {
        title: 'KINTSUGI — The Living Obsidian IDE',
        placeHolder: 'Errors fracture the stone. Fixes weld it in gold.',
      });

      if (!chosen) return;

      switch (chosen.action) {
        case 'toggleFocusDim':
          await vscode.commands.executeCommand('kintsugi.toggleFocusDimming');
          break;
        case 'open3dForge':
          await vscode.commands.executeCommand('kintsugi.open3dForge');
          break;
        case 'demo':
          await vscode.commands.executeCommand('kintsugi.triggerDemoWeld');
          break;
        case 'toggleSpine':
          await vscode.commands.executeCommand('kintsugi.toggleGoldSpine');
          break;
        case 'toggleWeld':
          await vscode.commands.executeCommand('kintsugi.toggleFractureWeld');
          break;
        case 'switchTheme': {
          const variant = await vscode.window.showQuickPick(
            KINTSUGI_THEME_PROFILES.map((t) => ({
              label: t.label,
              description: t.element,
              detail: t.description,
            })),
            {
              title: 'KINTSUGI — The 13 Elements Collection',
              placeHolder: 'Pick a living theme (3D Dragons, Focus Rail & Forge morph automatically)',
            }
          );
          if (variant) {
            await vscode.workspace
              .getConfiguration('workbench')
              .update('colorTheme', variant.label, vscode.ConfigurationTarget.Global);
          }
          break;
        }
        case 'enableOverlay':
          await vscode.commands.executeCommand('kintsugi.enableWorkbenchOverlay');
          break;
        case 'disableOverlay':
          await vscode.commands.executeCommand('kintsugi.disableWorkbenchOverlay');
          break;
        case 'clearScars':
          await vscode.commands.executeCommand('kintsugi.clearGoldScars');
          break;
      }
    })
  );

  syncConfiguration();
  goldSpine.scheduleRefresh(vscode.window.activeTextEditor);
  fractureWeld.refreshAllVisibleEditors();
  // Auto-refresh stale copied overlay assets if the user previously enabled Overlay
  void syncInstalledOverlayIfPresent(context.extensionPath, extVersion);
}

export function deactivate(): void {
  // All resources cleaned up via context.subscriptions
}
