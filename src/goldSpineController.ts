import * as path from 'node:path';
import * as vscode from 'vscode';
import {
  extractBraceScopes,
  findEnclosingScope,
  findSmallestScope,
  LineScope,
} from './scopeDetector';
import { hexToRgba, KintsugiThemeProfile } from './themeRegistry';

const MAX_LINES_FOR_BRACE_SCAN = 4000;

const SCOPE_KINDS = new Set<vscode.SymbolKind>([
  vscode.SymbolKind.Function,
  vscode.SymbolKind.Method,
  vscode.SymbolKind.Constructor,
  vscode.SymbolKind.Class,
  vscode.SymbolKind.Interface,
  vscode.SymbolKind.Struct,
  vscode.SymbolKind.Module,
  vscode.SymbolKind.Namespace,
]);

export interface GoldSpineConfig {
  readonly enabled: boolean;
  readonly dimInactiveCode: boolean;
  readonly inactiveOpacity: number;
  readonly themeProfile: KintsugiThemeProfile;
}

export class GoldSpineController implements vscode.Disposable {
  private readonly topCapDecoration: vscode.TextEditorDecorationType;
  private readonly midSpineDecoration: vscode.TextEditorDecorationType;
  private readonly bottomCapDecoration: vscode.TextEditorDecorationType;
  private readonly singleScopeDecoration: vscode.TextEditorDecorationType;
  private cursorBeadDecoration: vscode.TextEditorDecorationType;
  private elevatedTopBorderDecoration: vscode.TextEditorDecorationType;
  private elevatedBodyDecoration: vscode.TextEditorDecorationType;
  private elevatedBottomBorderDecoration: vscode.TextEditorDecorationType;
  private inactiveDimDecoration: vscode.TextEditorDecorationType;

  private readonly disposables: vscode.Disposable[] = [];
  private enabled = true;
  private dimInactiveCode = false;
  private inactiveOpacity = 0.62;
  private accentHex = '#E8BE63';
  private accentBrightHex = '#F6C453';
  private activeTimer: NodeJS.Timeout | undefined;
  private lastRenderedKey = '';
  private lastScopeFrameKey = '';
  private scopeCache: {
    uri: string;
    version: number;
    symbols: vscode.DocumentSymbol[] | null;
    braceScopes: LineScope[] | null;
  } | null = null;

  constructor(private readonly extensionPath: string) {
    const gutterDir = path.join(this.extensionPath, 'media', 'gutter');

    this.topCapDecoration = vscode.window.createTextEditorDecorationType({
      gutterIconPath: vscode.Uri.file(path.join(gutterDir, 'spine-top.svg')),
      gutterIconSize: 'contain',
    });

    this.midSpineDecoration = vscode.window.createTextEditorDecorationType({
      gutterIconPath: vscode.Uri.file(path.join(gutterDir, 'spine-mid.svg')),
      gutterIconSize: 'contain',
    });

    this.bottomCapDecoration = vscode.window.createTextEditorDecorationType({
      gutterIconPath: vscode.Uri.file(path.join(gutterDir, 'spine-bottom.svg')),
      gutterIconSize: 'contain',
    });

    this.singleScopeDecoration = vscode.window.createTextEditorDecorationType({
      gutterIconPath: vscode.Uri.file(path.join(gutterDir, 'spine-single.svg')),
      gutterIconSize: 'contain',
    });

    this.cursorBeadDecoration = this.createCursorDecoration(gutterDir, this.accentBrightHex);
    this.elevatedTopBorderDecoration = this.createElevatedTop(this.accentHex);
    this.elevatedBodyDecoration = this.createElevatedBody(this.accentHex);
    this.elevatedBottomBorderDecoration = this.createElevatedBottom(this.accentHex);
    this.inactiveDimDecoration = this.createDimDecoration(this.inactiveOpacity);

    this.disposables.push(
      this.topCapDecoration,
      this.midSpineDecoration,
      this.bottomCapDecoration,
      this.singleScopeDecoration
    );
  }

  private createCursorDecoration(
    gutterDir: string,
    accentBright: string
  ): vscode.TextEditorDecorationType {
    return vscode.window.createTextEditorDecorationType({
      gutterIconPath: vscode.Uri.file(path.join(gutterDir, 'molten-bead.svg')),
      gutterIconSize: 'contain',
      isWholeLine: true,
      backgroundColor: hexToRgba(accentBright, 0.055),
      borderWidth: '0 0 0 2px',
      borderStyle: 'solid',
      borderColor: hexToRgba(accentBright, 0.88),
    });
  }

  private createElevatedTop(accent: string): vscode.TextEditorDecorationType {
    return vscode.window.createTextEditorDecorationType({
      isWholeLine: true,
      backgroundColor: hexToRgba(accent, 0.028),
      borderWidth: '1px 0 0 1px',
      borderStyle: 'solid',
      borderColor: hexToRgba(accent, 0.24),
    });
  }

  private createElevatedBody(accent: string): vscode.TextEditorDecorationType {
    return vscode.window.createTextEditorDecorationType({
      isWholeLine: true,
      backgroundColor: hexToRgba(accent, 0.022),
      borderWidth: '0 0 0 1px',
      borderStyle: 'solid',
      borderColor: hexToRgba(accent, 0.16),
    });
  }

  private createElevatedBottom(accent: string): vscode.TextEditorDecorationType {
    return vscode.window.createTextEditorDecorationType({
      isWholeLine: true,
      backgroundColor: hexToRgba(accent, 0.028),
      borderWidth: '0 0 1px 1px',
      borderStyle: 'solid',
      borderColor: hexToRgba(accent, 0.24),
    });
  }

  private createDimDecoration(opacity: number): vscode.TextEditorDecorationType {
    const clamped = Math.max(0.25, Math.min(0.95, opacity));
    return vscode.window.createTextEditorDecorationType({
      opacity: clamped.toFixed(2),
    });
  }

  public configure(config: GoldSpineConfig): void {
    this.enabled = config.enabled;
    this.dimInactiveCode = config.dimInactiveCode;

    if (
      config.themeProfile.accent !== this.accentHex ||
      config.themeProfile.accentBright !== this.accentBrightHex
    ) {
      this.clearAllEditors();
      this.cursorBeadDecoration.dispose();
      this.elevatedTopBorderDecoration.dispose();
      this.elevatedBodyDecoration.dispose();
      this.elevatedBottomBorderDecoration.dispose();

      this.accentHex = config.themeProfile.accent;
      this.accentBrightHex = config.themeProfile.accentBright;
      const gutterDir = path.join(this.extensionPath, 'media', 'gutter');
      this.cursorBeadDecoration = this.createCursorDecoration(gutterDir, this.accentBrightHex);
      this.elevatedTopBorderDecoration = this.createElevatedTop(this.accentHex);
      this.elevatedBodyDecoration = this.createElevatedBody(this.accentHex);
      this.elevatedBottomBorderDecoration = this.createElevatedBottom(this.accentHex);
    }

    if (Math.abs(config.inactiveOpacity - this.inactiveOpacity) > 0.01) {
      this.inactiveOpacity = config.inactiveOpacity;
      this.clearDimAllEditors();
      this.inactiveDimDecoration.dispose();
      this.inactiveDimDecoration = this.createDimDecoration(this.inactiveOpacity);
    }

    if (!this.enabled) {
      this.clearAllEditors();
    } else {
      this.lastRenderedKey = '';
      this.lastScopeFrameKey = '';
      if (!this.dimInactiveCode) {
        this.clearDimAllEditors();
      }
      this.scheduleRefresh(vscode.window.activeTextEditor);
    }
  }

  public scheduleRefresh(editor: vscode.TextEditor | undefined): void {
    if (this.activeTimer) {
      clearTimeout(this.activeTimer);
    }
    this.activeTimer = setTimeout(() => {
      void this.refreshEditor(editor);
    }, 110);
  }

  private clearDimAllEditors(): void {
    for (const editor of vscode.window.visibleTextEditors) {
      editor.setDecorations(this.inactiveDimDecoration, []);
    }
  }

  public clearEditor(editor: vscode.TextEditor): void {
    this.lastRenderedKey = '';
    this.lastScopeFrameKey = '';
    editor.setDecorations(this.topCapDecoration, []);
    editor.setDecorations(this.midSpineDecoration, []);
    editor.setDecorations(this.bottomCapDecoration, []);
    editor.setDecorations(this.singleScopeDecoration, []);
    editor.setDecorations(this.cursorBeadDecoration, []);
    editor.setDecorations(this.elevatedTopBorderDecoration, []);
    editor.setDecorations(this.elevatedBodyDecoration, []);
    editor.setDecorations(this.elevatedBottomBorderDecoration, []);
    editor.setDecorations(this.inactiveDimDecoration, []);
  }

  public clearAllEditors(): void {
    for (const editor of vscode.window.visibleTextEditors) {
      this.clearEditor(editor);
    }
  }

  public async refreshEditor(editor: vscode.TextEditor | undefined): Promise<void> {
    if (!editor || !this.enabled) {
      return;
    }

    const doc = editor.document;
    if (doc.uri.scheme !== 'file' && doc.uri.scheme !== 'untitled') {
      this.clearEditor(editor);
      return;
    }

    const cursorLine = editor.selection.active.line;
    const renderKey = `${doc.uri.toString()}:${doc.version}:${cursorLine}:${this.dimInactiveCode}`;
    if (renderKey === this.lastRenderedKey) {
      return;
    }
    this.lastRenderedKey = renderKey;

    const realScope = await this.resolveActiveScope(doc, cursorLine);

    // Always place the surgical 24K Focus Pointer on the active line
    const cursorRange = [new vscode.Range(cursorLine, 0, cursorLine, 0)];
    editor.setDecorations(this.cursorBeadDecoration, cursorRange);

    // If not inside a function/block, use a calm +-2 line reading window for the gutter focus clamp
    const lastLine = Math.max(0, doc.lineCount - 1);
    const visualScope: LineScope =
      realScope && realScope.endLine > realScope.startLine
        ? realScope
        : {
            startLine: Math.max(0, cursorLine - 2),
            endLine: Math.min(lastLine, cursorLine + 2),
          };

    const { startLine, endLine } = visualScope;
    const topRanges: vscode.Range[] = [];
    const midRanges: vscode.Range[] = [];
    const bottomRanges: vscode.Range[] = [];

    if (endLine > startLine) {
      if (startLine !== cursorLine) {
        topRanges.push(new vscode.Range(startLine, 0, startLine, 0));
      }
      if (endLine !== cursorLine) {
        bottomRanges.push(new vscode.Range(endLine, 0, endLine, 0));
      }
      for (let line = startLine + 1; line < endLine; line++) {
        if (line !== cursorLine) {
          midRanges.push(new vscode.Range(line, 0, line, 0));
        }
      }
    }

    editor.setDecorations(this.topCapDecoration, topRanges);
    editor.setDecorations(this.midSpineDecoration, midRanges);
    editor.setDecorations(this.bottomCapDecoration, bottomRanges);
    editor.setDecorations(this.singleScopeDecoration, []);

    const hasRealScope = Boolean(realScope && realScope.endLine > realScope.startLine);
    const scopeFrameKey = `${doc.uri.toString()}:${doc.version}:${hasRealScope ? `${startLine}-${endLine}` : 'none'}:${this.dimInactiveCode}`;

    // Skip expensive full-block & whole-file opacity decoration IPC if cursor stayed in the same scope
    if (scopeFrameKey !== this.lastScopeFrameKey) {
      this.lastScopeFrameKey = scopeFrameKey;
      if (hasRealScope) {
        const fullBody: vscode.Range[] = [];
        for (let line = startLine + 1; line < endLine; line++) {
          fullBody.push(new vscode.Range(line, 0, line, 0));
        }
        editor.setDecorations(
          this.elevatedTopBorderDecoration,
          [new vscode.Range(startLine, 0, startLine, 0)]
        );
        editor.setDecorations(this.elevatedBodyDecoration, fullBody);
        editor.setDecorations(
          this.elevatedBottomBorderDecoration,
          [new vscode.Range(endLine, 0, endLine, 0)]
        );

        if (this.dimInactiveCode) {
          const dimRanges: vscode.Range[] = [];
          if (startLine > 0) {
            dimRanges.push(
              new vscode.Range(0, 0, startLine - 1, doc.lineAt(startLine - 1).text.length)
            );
          }
          if (endLine < lastLine) {
            dimRanges.push(
              new vscode.Range(endLine + 1, 0, lastLine, doc.lineAt(lastLine).text.length)
            );
          }
          editor.setDecorations(this.inactiveDimDecoration, dimRanges);
        } else {
          editor.setDecorations(this.inactiveDimDecoration, []);
        }
      } else {
        editor.setDecorations(this.elevatedTopBorderDecoration, []);
        editor.setDecorations(this.elevatedBodyDecoration, []);
        editor.setDecorations(this.elevatedBottomBorderDecoration, []);
        editor.setDecorations(this.inactiveDimDecoration, []);
      }
    }
  }

  public handleDocumentClosed(uri: vscode.Uri): void {
    const uriStr = uri.toString();
    if (this.scopeCache?.uri === uriStr) {
      this.scopeCache = null;
    }
    if (this.lastRenderedKey.startsWith(`${uriStr}:`)) {
      this.lastRenderedKey = '';
    }
  }

  private async resolveActiveScope(
    doc: vscode.TextDocument,
    cursorLine: number
  ): Promise<LineScope | null> {
    const uriStr = doc.uri.toString();

    // Fast O(S) cached hit: never re-query LSP or re-scan thousands of lines while moving cursor!
    if (
      this.scopeCache &&
      this.scopeCache.uri === uriStr &&
      this.scopeCache.version === doc.version
    ) {
      if (this.scopeCache.symbols) {
        return this.findTightestSymbol(this.scopeCache.symbols, cursorLine);
      }
      if (this.scopeCache.braceScopes) {
        return findSmallestScope(this.scopeCache.braceScopes, cursorLine);
      }
    }

    // Cache miss (new file or document edited): try LSP DocumentSymbol first
    try {
      const symbols = await vscode.commands.executeCommand<
        Array<vscode.DocumentSymbol | vscode.SymbolInformation> | undefined
      >('vscode.executeDocumentSymbolProvider', doc.uri);

      if (symbols && symbols.length > 0 && 'range' in symbols[0]) {
        const docSymbols = symbols as vscode.DocumentSymbol[];
        this.scopeCache = {
          uri: uriStr,
          version: doc.version,
          symbols: docSymbols,
          braceScopes: null,
        };
        return this.findTightestSymbol(docSymbols, cursorLine);
      }
    } catch {
      // Fallback cleanly to cached brace scanner below
    }

    if (doc.lineCount > MAX_LINES_FOR_BRACE_SCAN) {
      this.scopeCache = { uri: uriStr, version: doc.version, symbols: null, braceScopes: [] };
      return null;
    }

    const lines: string[] = [];
    for (let i = 0; i < doc.lineCount; i++) {
      lines.push(doc.lineAt(i).text);
    }

    const braceScopes = extractBraceScopes(lines);
    if (braceScopes.length > 0) {
      this.scopeCache = { uri: uriStr, version: doc.version, symbols: null, braceScopes };
      return findSmallestScope(braceScopes, cursorLine);
    }

    // Indentation-only language (e.g. Python/YAML without LSP symbols)
    return findEnclosingScope(lines, cursorLine);
  }

  private findTightestSymbol(
    symbols: readonly vscode.DocumentSymbol[],
    cursorLine: number
  ): LineScope | null {
    let best: LineScope | null = null;

    const visit = (nodes: readonly vscode.DocumentSymbol[]): void => {
      for (const sym of nodes) {
        const startLine = sym.range.start.line;
        const endLine = sym.range.end.line;
        if (cursorLine >= startLine && cursorLine <= endLine) {
          if (SCOPE_KINDS.has(sym.kind) && endLine > startLine) {
            const span = endLine - startLine;
            if (!best || span < best.endLine - best.startLine) {
              best = { startLine, endLine };
            }
          }
          if (sym.children && sym.children.length > 0) {
            visit(sym.children);
          }
        }
      }
    };

    visit(symbols);
    return best;
  }

  public dispose(): void {
    if (this.activeTimer) {
      clearTimeout(this.activeTimer);
    }
    this.cursorBeadDecoration.dispose();
    this.elevatedTopBorderDecoration.dispose();
    this.elevatedBodyDecoration.dispose();
    this.elevatedBottomBorderDecoration.dispose();
    this.inactiveDimDecoration.dispose();
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
