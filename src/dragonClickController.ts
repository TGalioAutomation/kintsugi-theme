import * as path from 'node:path';
import * as vscode from 'vscode';

const FRAME_INTERVAL_MS = 200;

export class DragonClickController implements vscode.Disposable {
  private readonly frameDecorations: vscode.TextEditorDecorationType[];
  private readonly disposables: vscode.Disposable[] = [];
  private activeTimers: NodeJS.Timeout[] = [];
  private enabled = true;

  constructor(private readonly extensionPath: string) {
    const dragonDir = path.join(this.extensionPath, 'media', 'dragon');
    const gutterIcon = vscode.Uri.file(path.join(dragonDir, 'dragon-gutter.svg'));

    // Match the SVG intrinsic 84x14px (strictly <= editor cap/line height) so
    // Monaco's .view-line baseline never shifts and text is never clipped or hidden.
    this.frameDecorations = [0, 1, 2, 3].map((idx) =>
      vscode.window.createTextEditorDecorationType({
        rangeBehavior: vscode.DecorationRangeBehavior.ClosedClosed,
        gutterIconPath: idx < 3 ? gutterIcon : undefined,
        gutterIconSize: 'contain',
        after: {
          contentIconPath: vscode.Uri.file(path.join(dragonDir, `dragon-${idx}.svg`)),
          margin: '0 0 0 10px',
          width: '84px',
          height: '14px',
        },
      })
    );

    this.disposables.push(...this.frameDecorations);
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.clearAll();
    }
  }

  public handleSelectionChange(event: vscode.TextEditorSelectionChangeEvent): void {
    if (!this.enabled) {
      return;
    }

    // Trigger strictly on mouse click inside the editor (not keyboard cursor movement)
    if (event.kind !== vscode.TextEditorSelectionChangeKind.Mouse) {
      return;
    }

    const editor = event.textEditor;
    const scheme = editor.document.uri.scheme;
    if (scheme !== 'file' && scheme !== 'untitled') {
      return;
    }

    this.summonAtCursor(editor);
  }

  public summonAtCursor(editor: vscode.TextEditor): void {
    this.clearTimers();
    this.clearEditor(editor);

    const line = editor.selection.active.line;
    if (line < 0 || line >= editor.document.lineCount) {
      return;
    }

    const getLineEndRange = (): vscode.Range[] => {
      if (editor.document.isClosed || line >= editor.document.lineCount) {
        return [];
      }
      const lineEndCol = editor.document.lineAt(line).text.length;
      return [new vscode.Range(line, lineEndCol, line, lineEndCol)];
    };

    // Double-buffered frame swap (set next frame before clearing previous) for zero blink
    this.frameDecorations.forEach((dec, idx) => {
      const timer = setTimeout(() => {
        const range = getLineEndRange();
        if (range.length === 0) {
          this.clearEditor(editor);
          return;
        }
        editor.setDecorations(dec, range);
        if (idx > 0) {
          editor.setDecorations(this.frameDecorations[idx - 1], []);
        }
      }, idx * FRAME_INTERVAL_MS);
      this.activeTimers.push(timer);
    });

    const endTimer = setTimeout(() => {
      this.clearEditor(editor);
    }, this.frameDecorations.length * FRAME_INTERVAL_MS + 140);
    this.activeTimers.push(endTimer);
  }

  private clearTimers(): void {
    for (const t of this.activeTimers) {
      clearTimeout(t);
    }
    this.activeTimers = [];
  }

  private clearEditor(editor: vscode.TextEditor): void {
    for (const dec of this.frameDecorations) {
      editor.setDecorations(dec, []);
    }
  }

  public clearAll(): void {
    this.clearTimers();
    for (const editor of vscode.window.visibleTextEditors) {
      this.clearEditor(editor);
    }
  }

  public dispose(): void {
    this.clearAll();
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
