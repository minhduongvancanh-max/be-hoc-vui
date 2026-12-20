export type ScratchpadTab = 'column' | 'lines' | 'beads' | 'draw';

export interface DirectColumnExpr {
  a: string;
  b: string;
  op: '+' | '-' | '×';
  hasDecimal: boolean;
}

export interface ParsedScratchpadContext {
  promptNumbers: string[];
  directColumn: DirectColumnExpr | null;
  defaultTab: ScratchpadTab;
}

export const GRID_COLS = 5; // Whole: Ch.nghìn | Nghìn | Trăm | Chục | Đơn vị; Decimal: Trăm | Chục | Đơn vị , P.mười | P.trăm
export const DECIMAL_SPLIT_IDX = 3; // Comma sits between col 2 (Đơn vị) and col 3 (Phần mười)

export function numberToGridCells(raw: string, decimalMode: boolean): string[] {
  const cells = Array<string>(GRID_COLS).fill('');
  const clean = (raw || '').trim().replace(/\./g, ',');
  if (!clean) return cells;

  if (!decimalMode) {
    const digits = clean.replace(/\D/g, '').slice(-GRID_COLS);
    const offset = GRID_COLS - digits.length;
    for (let i = 0; i < digits.length; i++) {
      cells[offset + i] = digits[i];
    }
    return cells;
  }

  const [intRaw = '', fracRaw = ''] = clean.split(',');
  const intDigits = intRaw.replace(/\D/g, '').slice(-DECIMAL_SPLIT_IDX);
  const fracDigits = fracRaw.replace(/\D/g, '').slice(0, GRID_COLS - DECIMAL_SPLIT_IDX);

  const intOffset = DECIMAL_SPLIT_IDX - intDigits.length;
  for (let i = 0; i < intDigits.length; i++) {
    cells[intOffset + i] = intDigits[i];
  }
  for (let j = 0; j < fracDigits.length; j++) {
    cells[DECIMAL_SPLIT_IDX + j] = fracDigits[j];
  }
  return cells;
}

export function getStartResultCol(rowA: string[], rowB: string[], decimalMode: boolean): number {
  if (!decimalMode) {
    return GRID_COLS - 1;
  }
  for (let i = GRID_COLS - 1; i >= DECIMAL_SPLIT_IDX; i--) {
    if (rowA[i] || rowB[i]) return i;
  }
  return DECIMAL_SPLIT_IDX;
}

export function assembleGridNumber(cells: string[], decimalMode: boolean): string {
  if (!cells.some((c) => c !== '')) return '';
  if (!decimalMode) {
    const joined = cells.join('');
    return joined.replace(/^0+(?=\d)/, '');
  }
  const intStr = cells.slice(0, DECIMAL_SPLIT_IDX).join('');
  const fracStr = cells.slice(DECIMAL_SPLIT_IDX).join('').replace(/0+$/, '') || cells.slice(DECIMAL_SPLIT_IDX).join('');
  if (!fracStr) {
    return intStr.replace(/^0+(?=\d)/, '');
  }
  const cleanInt = (intStr || '0').replace(/^0+(?=\d)/, '') || '0';
  return `${cleanInt},${fracStr}`;
}

export function extractResultFromLine(line: string): string {
  const trimmed = (line || '').trim();
  if (!trimmed) return '';
  if (trimmed.includes('=')) {
    const afterEq = trimmed.split('=').pop()?.trim() || '';
    if (/^-?\d+(?:,\d+)?(?:\s*\/\s*\d+)?$/.test(afterEq)) {
      return afterEq.replace(/\s+/g, '');
    }
  }
  if (/^-?\d+(?:,\d+)?(?:\s*\/\s*\d+)?$/.test(trimmed)) {
    return trimmed.replace(/\s+/g, '');
  }
  return '';
}

export function parsePromptForScratchpad(promptText: string, grade = 2): ParsedScratchpadContext {
  const text = (promptText || '').trim();
  const lower = text.toLowerCase();

  // Strip unit superscripts like cm², dm³ before extracting numbers so "2" or "3" isn't extracted as a separate operand
  const scrubbed = text.replace(/\b(?:cm|dm|mm|km|m)[23²³]\b/gi, '');

  const rawTokens = Array.from(scrubbed.matchAll(/\d+(?:,\d+)?(?:\s*\/\s*\d+)?/g)).map((m) =>
    m[0].replace(/\s+/g, '')
  );
  const seen = new Set<string>();
  const promptNumbers: string[] = [];
  for (const tok of rawTokens) {
    if (!seen.has(tok)) {
      seen.add(tok);
      promptNumbers.push(tok);
    }
    if (promptNumbers.length >= 6) break;
  }

  const isMultiStepOrSpecial =
    text.includes('(') ||
    text.includes(')') ||
    /\d+\s*\/\s*\d+/.test(text) ||
    /\d\s*[:÷]\s*\d/.test(text) ||
    text.includes('%') ||
    lower.includes('trung bình cộng') ||
    (lower.includes('tổng') && lower.includes('hiệu')) ||
    lower.includes('tỉ số') ||
    lower.includes('thể tích') ||
    lower.includes('vận tốc') ||
    lower.includes('quãng đường') ||
    lower.includes('chu vi') ||
    lower.includes('diện tích') ||
    /\d+\s*[+\-−×]\s*\d+\s*[+\-−×]\s*\d+/.test(text);

  let directColumn: DirectColumnExpr | null = null;
  if (!isMultiStepOrSpecial && !text.includes('□')) {
    const decMatch = scrubbed.match(/(\d{1,3},\d{1,2})\s*([+\-−])\s*(\d{1,3},\d{1,2})/);
    if (decMatch) {
      directColumn = {
        a: decMatch[1],
        b: decMatch[3],
        op: decMatch[2] === '−' ? '-' : (decMatch[2] as '+' | '-'),
        hasDecimal: true,
      };
    } else {
      const intMatch = scrubbed.match(/(\d{1,5})\s*([+\-−×])\s*(\d{1,5})/);
      if (intMatch) {
        directColumn = {
          a: intMatch[1],
          b: intMatch[3],
          op: intMatch[2] === '−' ? '-' : (intMatch[2] as '+' | '-' | '×'),
          hasDecimal: false,
        };
      }
    }
  }

  const numericVals = promptNumbers
    .map((n) => Number(n.replace(',', '.')))
    .filter((n) => Number.isFinite(n));
  const maxVal = numericVals.length > 0 ? Math.max(...numericVals) : 0;

  let defaultTab: ScratchpadTab = 'column';
  if (isMultiStepOrSpecial) {
    defaultTab = 'lines';
  } else if (grade === 1 && maxVal > 0 && maxVal <= 20 && (!directColumn || maxVal <= 18)) {
    defaultTab = 'beads';
  } else {
    defaultTab = 'column';
  }

  return {
    promptNumbers,
    directColumn,
    defaultTab,
  };
}
