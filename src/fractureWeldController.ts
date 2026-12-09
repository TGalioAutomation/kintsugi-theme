import * as path from 'node:path';
import * as vscode from 'vscode';

export interface TelemetryStats {
  readonly activeFractures: number;
  readonly goldSeamsWelded: number;
}

interface GoldScarEntry {
  readonly line: number;
  readonly expiresAt: number;
}

export class FractureWeldController implements vscode.Disposable {
  private readonly fractureDecoration: vscode.TextEditorDecorationType;
  private readonly weldFlashDecoration: vscode.TextEditorDecorationType;
  private readonly goldScarDecoration: vscode.TextEditorDecorationType;
  private readonly disposables: vscode.Disposable[] = [];

  private readonly previousErrorLines = new Map<string, Set<number>>();
  private readonly activeWeldFlashLines = new Map<string, Set<number>>();
  private readonly cooledScars = new Map<string, Map<number, GoldScarEntry>>();
  private readonly demoErrorLines = new Map<string, Set<number>>();

  private enabled = true;
  private inlineTelemetry = true;
  private scarDurationMs = 45 * 60 * 1000;
  private totalGoldSeamsWelded = 0;

  private readonly onStatsChangedEmitter = new vscode.EventEmitter<TelemetryStats>();
  public readonly onStatsChanged = this.onStatsChangedEmitter.event;

  private readonly cleanupInterval: NodeJS.Timeout;

  constructor(private readonly extensionPath: string) {
    const gutterDir = path.join(this.extensionPath, 'media', 'gutter');

    this.fractureDecoration = vscode.window.createTextEditorDecorationType({
      gutterIconPath: vscode.Uri.file(path.join(gutterDir, 'fracture-node.svg')),
      gutterIconSize: 'contain',
      isWholeLine: true,
      backgroundColor: 'rgba(242, 95, 76, 0.085)',
      borderWidth: '0 0 0 2px',
      borderStyle: 'solid',
      borderColor: '#F25F4C',
      overviewRulerColor: '#F25F4C',
      overviewRulerLane: vscode.OverviewRulerLane.Right,
    });

    this.weldFlashDecoration = vscode.window.createTextEditorDecorationType({
      gutterIconPath: vscode.Uri.file(path.join(gutterDir, 'weld-flash.svg')),
      gutterIconSize: 'contain',
      isWholeLine: true,
      backgroundColor: 'rgba(246, 196, 83, 0.19)',
      borderWidth: '1px 0 1px 2px',
      borderStyle: 'solid',
      borderColor: '#FFD86B',
      overviewRulerColor: '#FFD86B',
      overviewRulerLane: vscode.OverviewRulerLane.Right,
    });

    this.goldScarDecoration = vscode.window.createTextEditorDecorationType({
      gutterIconPath: vscode.Uri.file(path.join(gutterDir, 'gold-scar.svg')),
      gutterIconSize: 'contain',
      isWholeLine: true,
      backgroundColor: 'rgba(232, 190, 99, 0.038)',
      borderWidth: '0 0 0 1.5px',
      borderStyle: 'solid',
      borderColor: 'rgba(232, 190, 99, 0.55)',
      overviewRulerColor: '#E8BE63',
      overviewRulerLane: vscode.OverviewRulerLane.Right,
    });

    this.disposables.push(
      this.fractureDecoration,
      this.weldFlashDecoration,
      this.goldScarDecoration,
      this.onStatsChangedEmitter
    );

    this.cleanupInterval = setInterval(() => {
      this.pruneExpiredScars();
    }, 60_000);
  }

  public configure(options: {
    enabled: boolean;
    inlineTelemetry: boolean;
    scarDurationMinutes: number;
  }): void {
    this.enabled = options.enabled;
    this.inlineTelemetry = options.inlineTelemetry;
    this.scarDurationMs = Math.max(1, options.scarDurationMinutes) * 60 * 1000;

    if (!this.enabled) {
      this.clearAllDecorations();
    } else {
      this.refreshAllVisibleEditors();
    }
    this.emitStats();
  }

  public getStats(): TelemetryStats {
    let activeFractures = 0;
    for (const [uri, diagnostics] of vscode.languages.getDiagnostics()) {
      const key = uri.toString();
      for (const diag of diagnostics) {
        if (diag.severity === vscode.DiagnosticSeverity.Error) {
          activeFractures += 1;
        }
      }
      const demo = this.demoErrorLines.get(key);
      if (demo) {
        activeFractures += demo.size;
      }
    }
    return {
      activeFractures,
      goldSeamsWelded: this.totalGoldSeamsWelded,
    };
  }

  public handleDiagnosticsChange(event: vscode.DiagnosticChangeEvent): void {
    if (!this.enabled) {
      return;
    }

    for (const uri of event.uris) {
      this.processUriDiagnostics(uri);
    }

    this.refreshAllVisibleEditors();
    this.emitStats();
  }

  public refreshAllVisibleEditors(): void {
    for (const editor of vscode.window.visibleTextEditors) {
      this.renderEditor(editor);
    }
  }

  public clearAllScars(): void {
    this.cooledScars.clear();
    this.activeWeldFlashLines.clear();
    this.totalGoldSeamsWelded = 0;
    this.refreshAllVisibleEditors();
    this.emitStats();
  }

  /**
   * Live interactive demo: cracks the current line with a glowing cinnabar fracture
   * for 1.1s, then floods it with a 24K molten gold weld that cools into a gold scar.
   */
  public triggerDemoWeld(editor: vscode.TextEditor): void {
    const key = editor.document.uri.toString();
    const line = editor.selection.active.line;

    let demoSet = this.demoErrorLines.get(key);
    if (!demoSet) {
      demoSet = new Set<number>();
      this.demoErrorLines.set(key, demoSet);
    }
    demoSet.add(line);
    this.renderEditor(editor);
    this.emitStats();

    setTimeout(() => {
      const currentDemo = this.demoErrorLines.get(key);
      if (currentDemo) {
        currentDemo.delete(line);
      }
      this.triggerGoldWeld(key, line);
      this.refreshAllVisibleEditors();
      this.emitStats();
    }, 1100);
  }

  private processUriDiagnostics(uri: vscode.Uri): void {
    const key = uri.toString();
    const diagnostics = vscode.languages.getDiagnostics(uri);
    const currentErrors = new Set<number>();

    for (const diag of diagnostics) {
      if (diag.severity === vscode.DiagnosticSeverity.Error) {
        currentErrors.add(diag.range.start.line);
      }
    }

    const prevErrors = this.previousErrorLines.get(key);
    if (prevErrors) {
      for (const oldLine of prevErrors) {
        if (!currentErrors.has(oldLine)) {
          this.triggerGoldWeld(key, oldLine);
        }
      }
    }

    // If an error reappears on a scarred line, crack the scar open again
    const scarMap = this.cooledScars.get(key);
    if (scarMap) {
      for (const errLine of currentErrors) {
        scarMap.delete(errLine);
      }
    }

    this.previousErrorLines.set(key, currentErrors);
  }

  private triggerGoldWeld(uriKey: string, line: number): void {
    this.totalGoldSeamsWelded += 1;

    let flashSet = this.activeWeldFlashLines.get(uriKey);
    if (!flashSet) {
      flashSet = new Set<number>();
      this.activeWeldFlashLines.set(uriKey, flashSet);
    }
    flashSet.add(line);

    setTimeout(() => {
      const currentFlash = this.activeWeldFlashLines.get(uriKey);
      if (currentFlash) {
        currentFlash.delete(line);
      }

      let scarMap = this.cooledScars.get(uriKey);
      if (!scarMap) {
        scarMap = new Map<number, GoldScarEntry>();
        this.cooledScars.set(uriKey, scarMap);
      }
      scarMap.set(line, {
        line,
        expiresAt: Date.now() + this.scarDurationMs,
      });

      this.refreshAllVisibleEditors();
      this.emitStats();
    }, 950);
  }

  private renderEditor(editor: vscode.TextEditor): void {
    if (!this.enabled) {
      editor.setDecorations(this.fractureDecoration, []);
      editor.setDecorations(this.weldFlashDecoration, []);
      editor.setDecorations(this.goldScarDecoration, []);
      return;
    }

    const doc = editor.document;
    const key = doc.uri.toString();
    const maxLine = Math.max(0, doc.lineCount - 1);

    // 1. Collect active error lines (real diagnostics + demo fracture)
    const errorLines = new Set<number>();
    for (const diag of vscode.languages.getDiagnostics(doc.uri)) {
      if (diag.severity === vscode.DiagnosticSeverity.Error) {
        errorLines.add(Math.min(diag.range.start.line, maxLine));
      }
    }
    const demoLines = this.demoErrorLines.get(key);
    if (demoLines) {
      for (const l of demoLines) {
        errorLines.add(Math.min(l, maxLine));
      }
    }

    const fractureOptions: vscode.DecorationOptions[] = [];
    for (const line of errorLines) {
      const endCol = doc.lineAt(line).text.length;
      fractureOptions.push({
        range: new vscode.Range(line, 0, line, endCol),
        renderOptions: this.inlineTelemetry
          ? {
              after: {
                contentText: '   ⚡ fracture',
                color: 'rgba(242, 95, 76, 0.78)',
                fontStyle: 'italic',
              },
            }
          : undefined,
      });
    }

    // 2. Active molten weld flash lines
    const flashOptions: vscode.DecorationOptions[] = [];
    const flashSet = this.activeWeldFlashLines.get(key);
    if (flashSet) {
      for (const line of flashSet) {
        if (line > maxLine || errorLines.has(line)) continue;
        const endCol = doc.lineAt(line).text.length;
        flashOptions.push({
          range: new vscode.Range(line, 0, line, endCol),
          renderOptions: this.inlineTelemetry
            ? {
                after: {
                  contentText: '   ✦ welded in 24k gold',
                  color: '#FFD86B',
                  fontStyle: 'italic',
                },
              }
            : undefined,
        });
      }
    }

    // 3. Cooled brushed-gold Kintsugi scars
    const scarOptions: vscode.DecorationOptions[] = [];
    const scarMap = this.cooledScars.get(key);
    if (scarMap) {
      const now = Date.now();
      for (const [line, entry] of scarMap.entries()) {
        if (entry.expiresAt <= now) {
          scarMap.delete(line);
          continue;
        }
        if (line > maxLine || errorLines.has(line) || flashSet?.has(line)) continue;
        scarOptions.push({
          range: new vscode.Range(line, 0, line, doc.lineAt(line).text.length),
        });
      }
    }

    editor.setDecorations(this.fractureDecoration, fractureOptions);
    editor.setDecorations(this.weldFlashDecoration, flashOptions);
    editor.setDecorations(this.goldScarDecoration, scarOptions);
  }

  private pruneExpiredScars(): void {
    const now = Date.now();
    let changed = false;
    for (const scarMap of this.cooledScars.values()) {
      for (const [line, entry] of scarMap.entries()) {
        if (entry.expiresAt <= now) {
          scarMap.delete(line);
          changed = true;
        }
      }
    }
    if (changed) {
      this.refreshAllVisibleEditors();
    }
  }

  private clearAllDecorations(): void {
    for (const editor of vscode.window.visibleTextEditors) {
      editor.setDecorations(this.fractureDecoration, []);
      editor.setDecorations(this.weldFlashDecoration, []);
      editor.setDecorations(this.goldScarDecoration, []);
    }
  }

  private emitStats(): void {
    this.onStatsChangedEmitter.fire(this.getStats());
  }

  public dispose(): void {
    clearInterval(this.cleanupInterval);
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
