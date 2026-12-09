import * as path from 'node:path';
import * as vscode from 'vscode';
import { findEnclosingScope, LineScope } from './scopeDetector';

const MAX_LINES_FOR_BRACE_SCAN = 4000;

export class GoldSpineController implements vscode.Disposable {
  private readonly topCapDecoration: vscode.TextEditorDecorationType;
  private readonly midSpineDecoration: vscode.TextEditorDecorationType;
  private readonly bottomCapDecoration: vscode.TextEditorDecorationType;
  private readonly singleScopeDecoration: vscode.TextEditorDecorationType;
  private readonly cursorBeadDecoration: vscode.TextEditorDecorationType;
  private readonly elevatedTopBorderDecoration: vscode.TextEditorDecorationType;
  private readonly elevatedBodyDecoration: vscode.TextEditorDecorationType;
  private readonly elevatedBottomBorderDecoration: vscode.TextEditorDecorationType;

  private readonly disposables: vscode.Disposable[] = [];
  private enabled = true;
  private activeTimer: NodeJS.Timeout | undefined;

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

    // Molten 24K Gold Cursor Bead right on the active line
    this.cursorBeadDecoration = vscode.window.createTextEditorDecorationType({
      gutterIconPath: vscode.Uri.file(path.join(gutterDir, 'molten-bead.svg')),
      gutterIconSize: 'contain',
      isWholeLine: true,
      backgroundColor: 'rgba(246, 196, 83, 0.055)',
      borderWidth: '0 0 0 2px',
      borderStyle: 'solid',
      borderColor: 'rgba(246, 196, 83, 0.85)',
    });

    // 3D Optical Z-Elevation Obsidian Slab (top / body / bottom borders)
    this.elevatedTopBorderDecoration = vscode.window.createTextEditorDecorationType({
      isWholeLine: true,
      backgroundColor: 'rgba(232, 190, 99, 0.032)',
      borderWidth: '1px 0 0 1px',
      borderStyle: 'solid',
      borderColor: 'rgba(232, 190, 99, 0.20)',
    });

    this.elevatedBodyDecoration = vscode.window.createTextEditorDecorationType({
      isWholeLine: true,
      backgroundColor: 'rgba(232, 190, 99, 0.026)',
      borderWidth: '0 0 0 1px',
      borderStyle: 'solid',
      borderColor: 'rgba(232, 190, 99, 0.16)',
    });

    this.elevatedBottomBorderDecoration = vscode.window.createTextEditorDecorationType({
      isWholeLine: true,
      backgroundColor: 'rgba(232, 190, 99, 0.032)',
      borderWidth: '0 0 1px 1px',
      borderStyle: 'solid',
      borderColor: 'rgba(232, 190, 99, 0.20)',
    });

    this.disposables.push(
      this.topCapDecoration,
      this.midSpineDecoration,
      this.bottomCapDecoration,
      this.singleScopeDecoration,
      this.cursorBeadDecoration,
      this.elevatedTopBorderDecoration,
      this.elevatedBodyDecoration,
      this.elevatedBottomBorderDecoration
    );
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.clearAllEditors();
    } else {
      this.scheduleRefresh(vscode.window.activeTextEditor);
    }
  }

  public scheduleRefresh(editor: vscode.TextEditor | undefined): void {
    if (this.activeTimer) {
      clearTimeout(this.activeTimer);
    }
    this.activeTimer = setTimeout(() => {
      void this.refreshEditor(editor);
    }, 35);
  }

  public clearEditor(editor: vscode.TextEditor): void {
    editor.setDecorations(this.topCapDecoration, []);
    editor.setDecorations(this.midSpineDecoration, []);
    editor.setDecorations(this.bottomCapDecoration, []);
    editor.setDecorations(this.singleScopeDecoration, []);
    editor.setDecorations(this.cursorBeadDecoration, []);
    editor.setDecorations(this.elevatedTopBorderDecoration, []);
    editor.setDecorations(this.elevatedBodyDecoration, []);
    editor.setDecorations(this.elevatedBottomBorderDecoration, []);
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
    const scope = await this.resolveActiveScope(doc, cursorLine);

    // Always place the Molten Cursor Bead on the active line
    const cursorRange = [new vscode.Range(cursorLine, 0, cursorLine, 0)];
    editor.setDecorations(this.cursorBeadDecoration, cursorRange);

    if (!scope || scope.endLine <= scope.startLine) {
      editor.setDecorations(this.topCapDecoration, []);
      editor.setDecorations(this.midSpineDecoration, []);
      editor.setDecorations(this.bottomCapDecoration, []);
      editor.setDecorations(this.singleScopeDecoration, []);
      editor.setDecorations(this.elevatedTopBorderDecoration, []);
      editor.setDecorations(this.elevatedBodyDecoration, []);
      editor.setDecorations(this.elevatedBottomBorderDecoration, []);
      return;
    }

    const { startLine, endLine } = scope;
    const topRanges: vscode.Range[] = [];
    const midRanges: vscode.Range[] = [];
    const bottomRanges: vscode.Range[] = [];
    const bodyElevation: vscode.Range[] = [];

    if (startLine !== cursorLine) {
      topRanges.push(new vscode.Range(startLine, 0, startLine, 0));
    }
    if (endLine !== cursorLine) {
      bottomRanges.push(new vscode.Range(endLine, 0, endLine, 0));
    }

    for (let line = startLine + 1; line < endLine; line++) {
      if (line !== cursorLine) {
        midRanges.push(new vscode.Range(line, 0, line, 0));
        bodyElevation.push(new vscode.Range(line, 0, line, 0));
      }
    }

    editor.setDecorations(this.topCapDecoration, topRanges);
    editor.setDecorations(this.midSpineDecoration, midRanges);
    editor.setDecorations(this.bottomCapDecoration, bottomRanges);
    editor.setDecorations(this.singleScopeDecoration, []);

    editor.setDecorations(
      this.elevatedTopBorderDecoration,
      [new vscode.Range(startLine, 0, startLine, 0)]
    );
    editor.setDecorations(this.elevatedBodyDecoration, bodyElevation);
    editor.setDecorations(
      this.elevatedBottomBorderDecoration,
      [new vscode.Range(endLine, 0, endLine, 0)]
    );
  }

  private async resolveActiveScope(
    doc: vscode.TextDocument,
    cursorLine: number
  ): Promise<LineScope | null> {
    try {
      const symbols = await vscode.commands.executeCommand<
        Array<vscode.DocumentSymbol | vscode.SymbolInformation> | undefined
      >('vscode.executeDocumentSymbolProvider', doc.uri);

      if (symbols && symbols.length > 0 && 'range' in symbols[0]) {
        const best = this.findTightestSymbol(symbols as vscode.DocumentSymbol[], cursorLine);
        if (best) {
          return best;
        }
      }
    } catch {
      // Fallback cleanly to deterministic brace/indent scanner below
    }

    if (doc.lineCount > MAX_LINES_FOR_BRACE_SCAN) {
      return null;
    }

    const lines: string[] = [];
    for (let i = 0; i < doc.lineCount; i++) {
      lines.push(doc.lineAt(i).text);
    }

    return findEnclosingScope(lines, cursorLine);
  }

  private findTightestSymbol(
    symbols: readonly vscode.DocumentSymbol[],
    cursorLine: number
  ): LineScope | null {
    const scopeKinds = new Set<vscode.SymbolKind>([
      vscode.SymbolKind.Function,
      vscode.SymbolKind.Method,
      vscode.SymbolKind.Constructor,
      vscode.SymbolKind.Class,
      vscode.SymbolKind.Interface,
      vscode.SymbolKind.Struct,
      vscode.SymbolKind.Module,
      vscode.SymbolKind.Namespace,
    ]);

    let best: LineScope | null = null;

    const visit = (nodes: readonly vscode.DocumentSymbol[]): void => {
      for (const sym of nodes) {
        const startLine = sym.range.start.line;
        const endLine = sym.range.end.line;
        if (cursorLine >= startLine && cursorLine <= endLine) {
          if (scopeKinds.has(sym.kind) && endLine > startLine) {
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
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
