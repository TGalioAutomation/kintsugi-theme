export interface LineScope {
  readonly startLine: number;
  readonly endLine: number;
}

/**
 * Strip string literals and line/block comments while preserving line indices
 * so brace matching never triggers on braces inside comments or strings.
 */
function stripNonCode(lines: readonly string[]): string[] {
  const result: string[] = [];
  let inBlockComment = false;

  for (const line of lines) {
    let out = '';
    let inSingle = false;
    let inDouble = false;
    let inTemplate = false;
    let escaped = false;

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      const next = i + 1 < line.length ? line[i + 1] : '';

      if (inBlockComment) {
        if (ch === '*' && next === '/') {
          inBlockComment = false;
          i++;
        }
        continue;
      }

      if (inSingle || inDouble || inTemplate) {
        if (escaped) {
          escaped = false;
          continue;
        }
        if (ch === '\\') {
          escaped = true;
          continue;
        }
        if (inSingle && ch === "'") inSingle = false;
        else if (inDouble && ch === '"') inDouble = false;
        else if (inTemplate && ch === '`') inTemplate = false;
        continue;
      }

      if (ch === '/' && next === '/') {
        break;
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true;
        i++;
        continue;
      }
      if (ch === "'") {
        inSingle = true;
        continue;
      }
      if (ch === '"') {
        inDouble = true;
        continue;
      }
      if (ch === '`') {
        inTemplate = true;
        continue;
      }

      out += ch;
    }

    result.push(out);
  }

  return result;
}

/**
 * Find the innermost enclosing `{ ... }` scope around `cursorLine`.
 * Falls back to indentation-based scope detection for brace-less languages (e.g. Python/YAML).
 */
export function findEnclosingScope(lines: readonly string[], cursorLine: number): LineScope | null {
  if (lines.length === 0 || cursorLine < 0 || cursorLine >= lines.length) {
    return null;
  }

  const braceScope = findEnclosingBraceScope(lines, cursorLine);
  if (braceScope) {
    return braceScope;
  }

  return findIndentationScope(lines, cursorLine);
}

export function extractBraceScopes(lines: readonly string[]): LineScope[] {
  const cleaned = stripNonCode(lines);
  const stack: number[] = [];
  const scopes: LineScope[] = [];

  for (let lineIdx = 0; lineIdx < cleaned.length; lineIdx++) {
    const text = cleaned[lineIdx];
    for (let c = 0; c < text.length; c++) {
      const ch = text[c];
      if (ch === '{') {
        stack.push(lineIdx);
      } else if (ch === '}' && stack.length > 0) {
        const startLine = stack.pop()!;
        if (lineIdx > startLine) {
          scopes.push({ startLine, endLine: lineIdx });
        }
      }
    }
  }

  return scopes;
}

export function findSmallestScope(
  scopes: readonly LineScope[],
  cursorLine: number
): LineScope | null {
  let best: LineScope | null = null;
  for (let i = 0; i < scopes.length; i++) {
    const scope = scopes[i];
    if (cursorLine >= scope.startLine && cursorLine <= scope.endLine) {
      const span = scope.endLine - scope.startLine;
      if (!best || span < best.endLine - best.startLine) {
        best = scope;
      }
    }
  }
  return best;
}

export function findEnclosingBraceScope(
  lines: readonly string[],
  cursorLine: number
): LineScope | null {
  return findSmallestScope(extractBraceScopes(lines), cursorLine);
}

function getIndent(line: string): number {
  let count = 0;
  for (const ch of line) {
    if (ch === ' ') count += 1;
    else if (ch === '\t') count += 2;
    else break;
  }
  return count;
}

function findIndentationScope(lines: readonly string[], cursorLine: number): LineScope | null {
  const current = lines[cursorLine];
  if (!current || current.trim().length === 0) {
    return null;
  }

  const cursorIndent = getIndent(current);
  let headerLine = -1;

  for (let i = cursorLine; i >= 0; i--) {
    const raw = lines[i];
    if (raw.trim().length === 0) continue;
    const indent = getIndent(raw);
    if (indent < cursorIndent || (i === cursorLine && raw.trimEnd().endsWith(':'))) {
      headerLine = i;
      break;
    }
  }

  if (headerLine < 0) {
    return null;
  }

  const headerIndent = getIndent(lines[headerLine]);
  let endLine = headerLine;

  for (let i = headerLine + 1; i < lines.length; i++) {
    const raw = lines[i];
    if (raw.trim().length === 0) continue;
    if (getIndent(raw) <= headerIndent) {
      break;
    }
    endLine = i;
  }

  if (endLine - headerLine < 1) {
    return null;
  }

  return { startLine: headerLine, endLine };
}
