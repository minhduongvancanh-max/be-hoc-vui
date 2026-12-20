import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Delete, Eraser, PenTool, Plus, RotateCcw, X } from 'lucide-react';
import {
  assembleGridNumber,
  DECIMAL_SPLIT_IDX,
  extractResultFromLine,
  getStartResultCol,
  GRID_COLS,
  numberToGridCells,
  parsePromptForScratchpad,
  ScratchpadTab,
} from '../utils/scratchpadHelper';

interface ScratchpadModalProps {
  open: boolean;
  promptText: string;
  grade?: number;
  questionKey?: string;
  canInsertToInput?: boolean;
  onDraftChange?: (summary: string) => void;
  onInsertAnswer?: (value: string) => void;
  onClose: () => void;
}

type GridRowId = 'a' | 'b' | 'res';

interface BeadItem {
  id: number;
  color: 'red' | 'green';
  crossed: boolean;
}

const WHOLE_HEADERS = ['Ch.nghìn', 'Nghìn', 'Trăm', 'Chục', 'Đơn vị'];
const DECIMAL_HEADERS = ['Trăm', 'Chục', 'Đơn vị', 'P.mười', 'P.trăm'];

const PEN_COLORS = [
  { color: '#1E293B', label: 'Mực đen' },
  { color: '#E11D48', label: 'Mực đỏ' },
  { color: '#0284C7', label: 'Mực xanh' },
];

export const ScratchpadModal: React.FC<ScratchpadModalProps> = ({
  open,
  promptText,
  grade = 2,
  questionKey = '',
  canInsertToInput = false,
  onDraftChange,
  onInsertAnswer,
  onClose,
}) => {
  const parsed = useMemo(() => parsePromptForScratchpad(promptText, grade), [promptText, grade]);

  const [tab, setTab] = useState<ScratchpadTab>(parsed.defaultTab);

  // === MODE 1: COLUMN MATH STATE ===
  const [decimalMode, setDecimalMode] = useState<boolean>(Boolean(parsed.directColumn?.hasDecimal));
  const [op, setOp] = useState<'+' | '-' | '×'>(parsed.directColumn?.op ?? '+');
  const [rowA, setRowA] = useState<string[]>(() =>
    parsed.directColumn ? numberToGridCells(parsed.directColumn.a, parsed.directColumn.hasDecimal) : Array(GRID_COLS).fill('')
  );
  const [rowB, setRowB] = useState<string[]>(() =>
    parsed.directColumn ? numberToGridCells(parsed.directColumn.b, parsed.directColumn.hasDecimal) : Array(GRID_COLS).fill('')
  );
  const [carries, setCarries] = useState<number[]>(() => Array(GRID_COLS).fill(0));
  const [resRow, setResRow] = useState<string[]>(() => Array(GRID_COLS).fill(''));
  const [activeRow, setActiveRow] = useState<GridRowId>(parsed.directColumn ? 'res' : 'a');
  const [activeCol, setActiveCol] = useState<number>(() =>
    parsed.directColumn
      ? getStartResultCol(
          numberToGridCells(parsed.directColumn.a, parsed.directColumn.hasDecimal),
          numberToGridCells(parsed.directColumn.b, parsed.directColumn.hasDecimal),
          parsed.directColumn.hasDecimal
        )
      : GRID_COLS - 1
  );

  // === MODE 2: MULTI-LINE KEYPAD NOTEPAD ===
  const [lines, setLines] = useState<string[]>(['', '', '']);
  const [activeLineIdx, setActiveLineIdx] = useState<number>(0);

  // === MODE 3: VISUAL BEAD COUNTER (GRADES 1-2) ===
  const [beads, setBeads] = useState<BeadItem[]>([]);
  const beadSeqRef = useRef<number>(1);

  // === MODE 4: FREEHAND STYLUS CANVAS ===
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);
  const [penColor, setPenColor] = useState('#1E293B');
  const savedCanvasDataRef = useRef<string | null>(null);

  // Reset scratchpad ONLY when moving to a new question
  const resetKey = `${questionKey}::${promptText}`;
  const prevResetKeyRef = useRef<string>(resetKey);
  useEffect(() => {
    if (prevResetKeyRef.current === resetKey) return;
    prevResetKeyRef.current = resetKey;

    const nextParsed = parsePromptForScratchpad(promptText, grade);
    setTab(nextParsed.defaultTab);

    const hasDec = Boolean(nextParsed.directColumn?.hasDecimal);
    const nextA = nextParsed.directColumn
      ? numberToGridCells(nextParsed.directColumn.a, hasDec)
      : Array(GRID_COLS).fill('');
    const nextB = nextParsed.directColumn
      ? numberToGridCells(nextParsed.directColumn.b, hasDec)
      : Array(GRID_COLS).fill('');

    setDecimalMode(hasDec);
    setOp(nextParsed.directColumn?.op ?? '+');
    setRowA(nextA);
    setRowB(nextB);
    setCarries(Array(GRID_COLS).fill(0));
    setResRow(Array(GRID_COLS).fill(''));
    setActiveRow(nextParsed.directColumn ? 'res' : 'a');
    setActiveCol(nextParsed.directColumn ? getStartResultCol(nextA, nextB, hasDec) : GRID_COLS - 1);

    setLines(['', '', '']);
    setActiveLineIdx(0);
    setBeads([]);
    savedCanvasDataRef.current = null;
    onDraftChange?.('');
  }, [resetKey, promptText, grade, onDraftChange]);

  // Compute current drafted result across active modes so the parent quiz toolbar can show a memory pill!
  const draftedResult = useMemo(() => {
    const colRes = assembleGridNumber(resRow, decimalMode);
    if (tab === 'column' && colRes) return colRes;

    if (tab === 'lines') {
      for (let i = lines.length - 1; i >= 0; i--) {
        const extracted = extractResultFromLine(lines[i]);
        if (extracted) return extracted;
      }
    }

    if (tab === 'beads' && beads.length > 0) {
      return String(beads.filter((b) => !b.crossed).length);
    }

    if (colRes) return colRes;
    for (let i = lines.length - 1; i >= 0; i--) {
      const extracted = extractResultFromLine(lines[i]);
      if (extracted) return extracted;
    }
    return '';
  }, [tab, resRow, decimalMode, lines, beads]);

  useEffect(() => {
    onDraftChange?.(draftedResult);
  }, [draftedResult, onDraftChange]);

  // Initialize / restore canvas when draw tab opens
  useEffect(() => {
    if (!open || tab !== 'draw' || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(300, Math.floor(rect.width * dpr));
    canvas.height = Math.max(200, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (savedCanvasDataRef.current) {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, rect.width, rect.height);
        };
        img.src = savedCanvasDataRef.current;
      }
    }
  }, [open, tab]);

  function getRowSetter(row: GridRowId) {
    return row === 'a' ? setRowA : row === 'b' ? setRowB : setResRow;
  }

  function getRowCells(row: GridRowId) {
    return row === 'a' ? rowA : row === 'b' ? rowB : resRow;
  }

  function putColumnDigit(digit: string) {
    const setter = getRowSetter(activeRow);
    setter((prev) => {
      const next = [...prev];
      next[activeCol] = digit;
      return next;
    });
    // Natural Vietnamese column arithmetic: calculate from RIGHT to LEFT!
    if (activeCol > 0) {
      setActiveCol((c) => Math.max(0, c - 1));
    }
  }

  function backspaceColumnCell() {
    const curr = getRowCells(activeRow);
    const setter = getRowSetter(activeRow);
    if (curr[activeCol] !== '') {
      setter((prev) => {
        const next = [...prev];
        next[activeCol] = '';
        return next;
      });
    } else if (activeCol < GRID_COLS - 1) {
      const targetCol = activeCol + 1;
      setActiveCol(targetCol);
      setter((prev) => {
        const next = [...prev];
        next[targetCol] = '';
        return next;
      });
    }
  }

  function toggleCarryAt(col: number) {
    setCarries((prev) => {
      const next = [...prev];
      next[col] = (next[col] + 1) % 4; // 0 -> 1 -> 2 -> 3 -> 0
      return next;
    });
  }

  function fillNumberIntoColumnRow(numStr: string) {
    const wantDec = decimalMode || numStr.includes(',');
    if (wantDec && !decimalMode) setDecimalMode(true);
    const cells = numberToGridCells(numStr, wantDec);
    const rowAEmpty = rowA.every((c) => c === '');
    const rowBEmpty = rowB.every((c) => c === '');
    if (activeRow === 'a' || (activeRow === 'res' && rowAEmpty)) {
      setRowA(cells);
      setActiveRow('b');
      setActiveCol(GRID_COLS - 1);
    } else if (activeRow === 'b' || (activeRow === 'res' && rowBEmpty)) {
      setRowB(cells);
      setActiveRow('res');
      setActiveCol(getStartResultCol(rowA, cells, wantDec));
    } else {
      setRowA(cells);
      setActiveRow('b');
    }
  }

  function clearCurrentTab() {
    if (tab === 'column') {
      setCarries(Array(GRID_COLS).fill(0));
      setResRow(Array(GRID_COLS).fill(''));
      if (parsed.directColumn) {
        const hasDec = parsed.directColumn.hasDecimal;
        const aCells = numberToGridCells(parsed.directColumn.a, hasDec);
        const bCells = numberToGridCells(parsed.directColumn.b, hasDec);
        setDecimalMode(hasDec);
        setOp(parsed.directColumn.op);
        setRowA(aCells);
        setRowB(bCells);
        setActiveRow('res');
        setActiveCol(getStartResultCol(aCells, bCells, hasDec));
      } else {
        setRowA(Array(GRID_COLS).fill(''));
        setRowB(Array(GRID_COLS).fill(''));
        setActiveRow('a');
        setActiveCol(GRID_COLS - 1);
      }
      return;
    }
    if (tab === 'lines') {
      setLines(['', '', '']);
      setActiveLineIdx(0);
      return;
    }
    if (tab === 'beads') {
      setBeads([]);
      return;
    }
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      savedCanvasDataRef.current = null;
    }
  }

  function appendToActiveLine(token: string) {
    setLines((prev) => {
      const next = [...prev];
      const cur = next[activeLineIdx] || '';
      const isOp = ['+', '−', '×', ':', '='].includes(token);
      const spacerBefore = isOp && cur.length > 0 && !cur.endsWith(' ') ? ' ' : '';
      const spacerAfter = isOp ? ' ' : '';
      next[activeLineIdx] = `${cur}${spacerBefore}${token}${spacerAfter}`.slice(0, 46);
      return next;
    });
  }

  function backspaceActiveLine() {
    setLines((prev) => {
      const next = [...prev];
      const cur = next[activeLineIdx] || '';
      next[activeLineIdx] = cur.endsWith(' ') ? cur.trimEnd().slice(0, -1).trimEnd() : cur.slice(0, -1);
      return next;
    });
  }

  function nextLine() {
    setLines((prev) => (prev.length < 4 && activeLineIdx === prev.length - 1 ? [...prev, ''] : prev));
    setActiveLineIdx((idx) => Math.min(3, idx + 1));
  }

  function addBeads(count: number, color: 'red' | 'green') {
    setBeads((prev) => {
      if (prev.length >= 30) return prev;
      const room = Math.min(count, 30 - prev.length);
      const added: BeadItem[] = [];
      for (let i = 0; i < room; i++) {
        added.push({ id: beadSeqRef.current++, color, crossed: false });
      }
      return [...prev, ...added];
    });
  }

  function toggleBeadCrossed(id: number) {
    setBeads((prev) => prev.map((b) => (b.id === id ? { ...b, crossed: !b.crossed } : b)));
  }

  // Physical PC keyboard support for fast typing without mouse!
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (tab === 'column') {
        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          putColumnDigit(e.key);
        } else if (e.key === 'Backspace' || e.key === 'Delete') {
          e.preventDefault();
          backspaceColumnCell();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setActiveCol((c) => Math.max(0, c - 1));
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setActiveCol((c) => Math.min(GRID_COLS - 1, c + 1));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setActiveRow((r) => (r === 'res' ? 'b' : 'a'));
        } else if (e.key === 'ArrowDown' || e.key === 'Enter') {
          e.preventDefault();
          setActiveRow((r) => (r === 'a' ? 'b' : 'res'));
        } else if (e.key === '+') {
          e.preventDefault();
          setOp('+');
        } else if (e.key === '-') {
          e.preventDefault();
          setOp('-');
        } else if (e.key === '*' || e.key.toLowerCase() === 'x') {
          e.preventDefault();
          setOp('×');
        }
      } else if (tab === 'lines') {
        if (/^[0-9(),/]$/.test(e.key)) {
          e.preventDefault();
          appendToActiveLine(e.key);
        } else if (e.key === '.' || e.key === ',') {
          e.preventDefault();
          appendToActiveLine(',');
        } else if (e.key === '+') {
          e.preventDefault();
          appendToActiveLine('+');
        } else if (e.key === '-') {
          e.preventDefault();
          appendToActiveLine('−');
        } else if (e.key === '*') {
          e.preventDefault();
          appendToActiveLine('×');
        } else if (e.key === ':') {
          e.preventDefault();
          appendToActiveLine(':');
        } else if (e.key === '=') {
          e.preventDefault();
          appendToActiveLine('=');
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          backspaceActiveLine();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          nextLine();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (!open) return null;

  // Canvas pointer handlers
  function getPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    lastPosRef.current = getPoint(e);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || !canvasRef.current || !lastPosRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.strokeStyle = penColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPosRef.current = pt;
  }

  function handlePointerUp() {
    drawingRef.current = false;
    lastPosRef.current = null;
    if (canvasRef.current) {
      try {
        savedCanvasDataRef.current = canvasRef.current.toDataURL();
      } catch {
        // Ignore
      }
    }
  }

  const colHeaders = decimalMode ? DECIMAL_HEADERS : WHOLE_HEADERS;
  let activeBeadCounter = 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 animate-pop"
      data-no-tap-next="true"
    >
      <div className="w-full max-w-lg max-h-[93dvh] bg-white rounded-[1.75rem] border-4 border-sky-200 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-4 py-2.5 bg-sky-50 border-b border-sky-100 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <PenTool className="w-4 h-4 text-sky-600 shrink-0" />
            <span className="font-black text-slate-800 text-sm sm:text-base truncate">
              Vở Nháp Thông Minh của Bé
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Đóng vở nháp"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Prompt reminder */}
        <div className="px-4 py-2 bg-amber-50/80 border-b border-amber-100 text-xs sm:text-sm font-bold text-slate-800 line-clamp-2 shrink-0">
          📌 Đề: {promptText}
        </div>

        {/* 4 Clean Mode Tabs */}
        <div className="px-3 pt-2.5 pb-1.5 bg-slate-50/80 border-b border-slate-100 grid grid-cols-4 gap-1.5 shrink-0">
          {(
            [
              { id: 'column', label: '🔢 Đặt tính' },
              { id: 'lines', label: '📝 Nháp dòng' },
              { id: 'beads', label: '🟢 Đếm hạt' },
              { id: 'draw', label: '✏️ Vẽ tay' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`py-2 px-1.5 rounded-xl font-black text-[11px] sm:text-xs transition-all cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'bg-white hover:bg-sky-50 text-slate-600 border border-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Body (scrollable on very small screens) */}
        <div className="p-3 sm:p-4 overflow-y-auto flex-1 space-y-3 bg-[#FFFDF8]">
          {/* ================= TAB 1: ĐẶT TÍNH CỘT Ô LY ================= */}
          {tab === 'column' && (
            <div className="space-y-3">
              {/* Quick setup bar for word problems + Decimal toggle */}
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {!parsed.directColumn &&
                    parsed.promptNumbers.slice(0, 3).map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => fillNumberIntoColumnRow(num)}
                        className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 font-extrabold text-xs cursor-pointer"
                      >
                        + Điền {num}
                      </button>
                    ))}
                  <span className="text-[11px] font-bold text-slate-500">
                    Chạm ô bất kỳ để sửa · Tính từ phải sang trái (←)
                  </span>
                </div>
                {grade >= 4 && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextDec = !decimalMode;
                      setDecimalMode(nextDec);
                      setRowA(Array(GRID_COLS).fill(''));
                      setRowB(Array(GRID_COLS).fill(''));
                      setResRow(Array(GRID_COLS).fill(''));
                      setCarries(Array(GRID_COLS).fill(0));
                      setActiveRow('a');
                      setActiveCol(nextDec ? DECIMAL_SPLIT_IDX : GRID_COLS - 1);
                    }}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-extrabold cursor-pointer ${
                      decimalMode
                        ? 'bg-violet-600 border-violet-700 text-white'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    {decimalMode ? '✓ Có dấu phẩy' : ', Số thập phân'}
                  </button>
                )}
              </div>

              {/* Vở Ô Ly Column Grid */}
              <div
                className="rounded-2xl border-2 border-sky-200 bg-white p-3 shadow-2xs mx-auto"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(56,189,248,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.12) 1px, transparent 1px)',
                  backgroundSize: '22px 22px',
                }}
              >
                {/* Place-value column headers */}
                <div className="flex items-center justify-center gap-1.5 mb-1.5">
                  <div className="w-8 shrink-0" />
                  {colHeaders.map((h, cIdx) => (
                    <React.Fragment key={h}>
                      {decimalMode && cIdx === DECIMAL_SPLIT_IDX && <div className="w-3 shrink-0" />}
                      <div className="w-11 sm:w-12 text-center text-[10px] font-extrabold text-slate-400">
                        {h}
                      </div>
                    </React.Fragment>
                  ))}
                </div>

                {/* Carry / Borrow Row (Red badges) */}
                <div className="flex items-center justify-center gap-1.5 mb-1.5">
                  <div className="w-8 text-[10px] font-black text-rose-500 text-right pr-1 shrink-0">
                    Nhớ
                  </div>
                  {carries.map((val, cIdx) => (
                    <React.Fragment key={`carry-${cIdx}`}>
                      {decimalMode && cIdx === DECIMAL_SPLIT_IDX && <div className="w-3 shrink-0" />}
                      <button
                        type="button"
                        onClick={() => toggleCarryAt(cIdx)}
                        title="Chạm để đánh dấu nhớ / mượn 1"
                        className={`w-11 sm:w-12 h-6 rounded-lg border border-dashed text-xs font-black flex items-center justify-center cursor-pointer transition-all ${
                          val > 0
                            ? 'bg-rose-500 border-rose-600 text-white shadow-2xs scale-105'
                            : 'bg-rose-50/40 border-rose-200 text-rose-300 hover:border-rose-400'
                        }`}
                      >
                        {val > 0 ? `+${val}` : '·'}
                      </button>
                    </React.Fragment>
                  ))}
                </div>

                {/* Row A (First operand) */}
                <div className="flex items-center justify-center gap-1.5 mb-1.5">
                  <div className="w-8 shrink-0" />
                  {rowA.map((digit, cIdx) => {
                    const isFocused = activeRow === 'a' && activeCol === cIdx;
                    return (
                      <React.Fragment key={`a-${cIdx}`}>
                        {decimalMode && cIdx === DECIMAL_SPLIT_IDX && (
                          <div className="w-3 text-center font-black text-xl text-violet-700 shrink-0">,</div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveRow('a');
                            setActiveCol(cIdx);
                          }}
                          className={`w-11 sm:w-12 h-11 rounded-xl border-2 font-black text-xl flex items-center justify-center cursor-pointer transition-all ${
                            isFocused
                              ? 'bg-sky-50 border-sky-500 text-sky-900 ring-2 ring-sky-200'
                              : 'bg-white/95 border-slate-200 text-slate-800 hover:border-sky-300'
                          }`}
                        >
                          {digit}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>

                {/* Operator + Row B (Second operand) */}
                <div className="flex items-center justify-center gap-1.5 pb-2 border-b-[3px] border-slate-800">
                  <button
                    type="button"
                    onClick={() => setOp((prev) => (prev === '+' ? '-' : prev === '-' ? '×' : '+'))}
                    title="Chạm để đổi dấu phép tính (+, −, ×)"
                    className="w-8 h-10 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 font-black text-lg text-amber-900 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    {op === '-' ? '−' : op}
                  </button>
                  {rowB.map((digit, cIdx) => {
                    const isFocused = activeRow === 'b' && activeCol === cIdx;
                    return (
                      <React.Fragment key={`b-${cIdx}`}>
                        {decimalMode && cIdx === DECIMAL_SPLIT_IDX && (
                          <div className="w-3 text-center font-black text-xl text-violet-700 shrink-0">,</div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveRow('b');
                            setActiveCol(cIdx);
                          }}
                          className={`w-11 sm:w-12 h-11 rounded-xl border-2 font-black text-xl flex items-center justify-center cursor-pointer transition-all ${
                            isFocused
                              ? 'bg-sky-50 border-sky-500 text-sky-900 ring-2 ring-sky-200'
                              : 'bg-white/95 border-slate-200 text-slate-800 hover:border-sky-300'
                          }`}
                        >
                          {digit}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>

                {/* Result Row (con tự nhẩm từ phải sang trái!) */}
                <div className="flex items-center justify-center gap-1.5 pt-2">
                  <div className="w-8 text-center font-black text-base text-emerald-700 shrink-0">=</div>
                  {resRow.map((digit, cIdx) => {
                    const isFocused = activeRow === 'res' && activeCol === cIdx;
                    return (
                      <React.Fragment key={`res-${cIdx}`}>
                        {decimalMode && cIdx === DECIMAL_SPLIT_IDX && (
                          <div className="w-3 text-center font-black text-xl text-emerald-700 shrink-0">,</div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setActiveRow('res');
                            setActiveCol(cIdx);
                          }}
                          className={`w-11 sm:w-12 h-12 rounded-xl border-2 font-black text-2xl flex items-center justify-center cursor-pointer transition-all ${
                            isFocused
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-2 ring-emerald-200 scale-[1.03]'
                              : digit
                              ? 'bg-emerald-50/60 border-emerald-300 text-emerald-900'
                              : 'bg-slate-50 border-dashed border-slate-300 text-slate-400 hover:border-emerald-400'
                          }`}
                        >
                          {digit || (isFocused ? '▮' : '')}
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

              {/* Big Tactile Number Pad for Column Math */}
              <div className="grid grid-cols-6 gap-1.5">
                {['1', '2', '3', '4', '5'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => putColumnDigit(d)}
                    className="min-h-[44px] rounded-xl bg-white hover:bg-sky-50 active:translate-y-0.5 border-2 border-slate-200 border-b-4 border-b-slate-300 font-black text-lg text-slate-800 cursor-pointer"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => toggleCarryAt(activeCol)}
                  className="min-h-[44px] rounded-xl bg-rose-50 hover:bg-rose-100 border-2 border-rose-300 border-b-4 border-b-rose-400 font-black text-xs text-rose-700 px-1 cursor-pointer"
                  title="Đánh dấu Nhớ 1 trên cột đang chọn"
                >
                  🔴 Nhớ 1
                </button>
                {['6', '7', '8', '9', '0'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => putColumnDigit(d)}
                    className="min-h-[44px] rounded-xl bg-white hover:bg-sky-50 active:translate-y-0.5 border-2 border-slate-200 border-b-4 border-b-slate-300 font-black text-lg text-slate-800 cursor-pointer"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={backspaceColumnCell}
                  aria-label="Xóa lùi 1 ô"
                  className="min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 font-black text-xs text-slate-700 flex items-center justify-center cursor-pointer"
                >
                  <Delete className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ================= TAB 2: NHÁP DÒNG NHIỀU BƯỚC ================= */}
          {tab === 'lines' && (
            <div className="space-y-3">
              {/* Quick number chips extracted from question */}
              {parsed.promptNumbers.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-extrabold text-slate-500">Số trong đề:</span>
                  {parsed.promptNumbers.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => appendToActiveLine(num)}
                      className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-black text-xs cursor-pointer"
                    >
                      {num}
                    </button>
                  ))}
                </div>
              )}

              {/* Lined Math Notebook */}
              <div className="rounded-2xl border-2 border-sky-200 bg-white p-2.5 space-y-1.5">
                {lines.map((lineText, idx) => {
                  const isFocused = idx === activeLineIdx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveLineIdx(idx)}
                      className={`w-full min-h-[42px] px-3 py-2 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                        isFocused
                          ? 'bg-sky-50/80 border-sky-400 ring-2 ring-sky-100'
                          : 'bg-slate-50/50 border-slate-200 hover:border-sky-200'
                      }`}
                    >
                      <span className="text-[11px] font-extrabold text-slate-400 shrink-0">
                        B{idx + 1}:
                      </span>
                      <span className="font-black text-base sm:text-lg text-slate-800 tracking-wide break-all">
                        {lineText || (
                          <span className="text-slate-300 font-bold text-xs">
                            {isFocused ? 'Bấm số & dấu bên dưới để ghi bước tính...' : '...'}
                          </span>
                        )}
                        {isFocused && lineText && <span className="text-sky-500 ml-0.5">▮</span>}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Operator & Digit Keypad */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-7 gap-1.5">
                  {['+', '−', '×', ':', '=', '(', ')'].map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => appendToActiveLine(sym)}
                      className="min-h-[40px] rounded-xl bg-amber-50 hover:bg-amber-100 border-2 border-amber-200 font-black text-base text-amber-900 cursor-pointer"
                    >
                      {sym}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {['1', '2', '3', '4', '5'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => appendToActiveLine(d)}
                      className="min-h-[44px] rounded-xl bg-white hover:bg-sky-50 border-2 border-slate-200 border-b-4 border-b-slate-300 font-black text-lg text-slate-800 cursor-pointer"
                    >
                      {d}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={backspaceActiveLine}
                    aria-label="Xóa lùi"
                    className="min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 font-black text-xs text-slate-700 flex items-center justify-center cursor-pointer"
                  >
                    <Delete className="w-4 h-4" />
                  </button>
                  {['6', '7', '8', '9', '0'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => appendToActiveLine(d)}
                      className="min-h-[44px] rounded-xl bg-white hover:bg-sky-50 border-2 border-slate-200 border-b-4 border-b-slate-300 font-black text-lg text-slate-800 cursor-pointer"
                    >
                      {d}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={nextLine}
                    className="min-h-[44px] rounded-xl bg-sky-100 hover:bg-sky-200 border-2 border-sky-300 font-black text-[11px] text-sky-900 px-1 cursor-pointer"
                  >
                    ↵ Dòng
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => appendToActiveLine(',')}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-black text-xs text-slate-700 cursor-pointer"
                  >
                    , (phẩy thập phân)
                  </button>
                  <button
                    type="button"
                    onClick={() => appendToActiveLine('/')}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-black text-xs text-slate-700 cursor-pointer"
                  >
                    / (phân số)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 3: ĐẾM HẠT TRỰC QUAN (LỚP 1-2) ================= */}
          {tab === 'beads' && (
            <div className="space-y-3">
              {/* Quick spawn controls */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {parsed.promptNumbers
                  .map((n) => Number(n))
                  .filter((n) => Number.isInteger(n) && n > 0 && n <= 20)
                  .slice(0, 2)
                  .map((num, idx) => (
                    <button
                      key={`quick-bead-${num}-${idx}`}
                      type="button"
                      onClick={() => addBeads(num, idx === 0 ? 'red' : 'green')}
                      className={`px-2.5 py-1.5 rounded-xl font-black text-xs border cursor-pointer ${
                        idx === 0
                          ? 'bg-rose-50 border-rose-300 text-rose-800 hover:bg-rose-100'
                          : 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                      }`}
                    >
                      + Thả {num} hạt {idx === 0 ? 'Đỏ' : 'Xanh'}
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => addBeads(1, 'red')}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-black text-xs inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> 1 Đỏ
                </button>
                <button
                  type="button"
                  onClick={() => addBeads(5, 'red')}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 border border-rose-300 text-rose-900 font-black text-xs cursor-pointer"
                >
                  +5 Đỏ
                </button>
                <button
                  type="button"
                  onClick={() => addBeads(1, 'green')}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black text-xs inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> 1 Xanh
                </button>
                <button
                  type="button"
                  onClick={() => addBeads(5, 'green')}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 text-emerald-900 font-black text-xs cursor-pointer"
                >
                  +5 Xanh
                </button>
              </div>

              {/* Rows-of-5 Ten-Frame Bead Tray */}
              <div className="min-h-[175px] rounded-2xl border-2 border-amber-200 bg-white p-3.5 flex flex-col justify-between gap-3">
                {beads.length === 0 ? (
                  <p className="text-center text-slate-400 font-bold text-xs sm:text-sm my-auto py-8">
                    Bấm nút <strong>+ Thả hạt</strong> bên trên để gộp thêm.
                    <br />
                    Khi làm <strong>phép trừ</strong>, chạm vào từng hạt để gạch bớt nhé!
                  </p>
                ) : (
                  <div className="grid grid-cols-5 gap-2 max-w-[290px] mx-auto w-full">
                    {beads.map((b) => {
                      const displayNum = b.crossed ? null : ++activeBeadCounter;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => toggleBeadCrossed(b.id)}
                          title="Chạm để gạch bớt hoặc bỏ gạch"
                          className={`relative h-11 rounded-full border-2 font-black text-sm flex items-center justify-center transition-all cursor-pointer ${
                            b.crossed
                              ? 'bg-slate-100 border-slate-300 text-slate-400 opacity-55 scale-90'
                              : b.color === 'red'
                              ? 'bg-gradient-to-b from-rose-400 to-rose-500 border-rose-600 text-white shadow-xs'
                              : 'bg-gradient-to-b from-emerald-400 to-emerald-500 border-emerald-600 text-white shadow-xs'
                          }`}
                        >
                          {b.crossed ? '✕' : displayNum}
                        </button>
                      );
                    })}
                  </div>
                )}

                {beads.length > 0 && (
                  <div className="flex items-center justify-between text-xs font-extrabold px-2 pt-2 border-t border-slate-100">
                    <span className="text-slate-500">
                      Tổng đã thả: {beads.length} · Đã gạch bớt: {beads.filter((b) => b.crossed).length}
                    </span>
                    <span className="text-emerald-700 font-black text-sm">
                      Còn lại: {beads.filter((b) => !b.crossed).length} hạt
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= TAB 4: VẼ TAY (CHO BÚT CẢM ỨNG) ================= */}
          {tab === 'draw' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">
                  Phù hợp khi bé dùng bút cảm ứng trên máy tính bảng:
                </span>
                <div className="flex items-center gap-1.5">
                  {PEN_COLORS.map((p) => (
                    <button
                      key={p.color}
                      type="button"
                      onClick={() => setPenColor(p.color)}
                      title={p.label}
                      className={`w-7 h-7 rounded-full border-2 cursor-pointer transition-transform ${
                        penColor === p.color ? 'scale-110 border-sky-400 ring-2 ring-sky-200' : 'border-white shadow-xs'
                      }`}
                      style={{ backgroundColor: p.color }}
                    />
                  ))}
                </div>
              </div>
              <div
                className="relative w-full h-[220px] sm:h-[250px] rounded-2xl border-2 border-slate-200 bg-white overflow-hidden"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(148,163,184,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.18) 1px, transparent 1px)',
                  backgroundSize: '24px 24px',
                }}
              >
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="w-full h-full touch-none cursor-crosshair block"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions: Drafted Answer Preview + Clear + Insert / Done */}
        <div className="px-3.5 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 flex-wrap shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearCurrentTab}
              className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-rose-50 hover:text-rose-600 text-slate-700 font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              {tab === 'draw' ? <Eraser className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
              Làm lại nháp
            </button>
            {draftedResult && (
              <span className="px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-black text-xs">
                Kết quả nháp: {draftedResult}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {canInsertToInput && draftedResult && onInsertAnswer && (
              <button
                type="button"
                onClick={() => {
                  onInsertAnswer(draftedResult);
                  onClose();
                }}
                className="btn-3d px-3.5 py-2 rounded-xl bg-emerald-500 border-emerald-700 text-white font-black text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Điền "{draftedResult}" vào bài
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="btn-3d px-4 py-2 rounded-xl bg-sky-500 border-sky-700 text-white font-black text-xs cursor-pointer"
            >
              Xong
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
