'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  Delete,
  Copy,
  Check,
  Calculator,
  CornerDownLeft,
  Percent,
  Plus,
  Minus,
  Divide,
  X as Multiply,
  ChevronDown,
  ChevronUp,
  GripVertical,
} from 'lucide-react';

interface QuickCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function evaluateMath(expr: string): number | null {
  const tokens = expr.match(/(?:\d+(?:\.\d*)?|\.\d+|[+\-×÷])/g);
  if (!tokens || tokens.join('') !== expr.replace(/\s/g, '')) return null;

  let index = 0;
  const parsePrimary = (): number | null => {
    let sign = 1;
    while (tokens[index] === '+' || tokens[index] === '-') {
      if (tokens[index] === '-') sign *= -1;
      index += 1;
    }

    const token = tokens[index];
    if (!token || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(token)) return null;
    index += 1;
    return sign * Number(token);
  };

  const parseTerm = (): number | null => {
    let value = parsePrimary();
    if (value === null) return null;

    while (tokens[index] === '×' || tokens[index] === '÷') {
      const operator = tokens[index];
      index += 1;
      const nextValue = parsePrimary();
      if (nextValue === null) return null;
      value = operator === '×' ? value * nextValue : value / nextValue;
    }

    return value;
  };

  const parseExpression = (): number | null => {
    let value = parseTerm();
    if (value === null) return null;

    while (tokens[index] === '+' || tokens[index] === '-') {
      const operator = tokens[index];
      index += 1;
      const nextValue = parseTerm();
      if (nextValue === null) return null;
      value = operator === '+' ? value + nextValue : value - nextValue;
    }

    return value;
  };

  const result = parseExpression();
  if (result === null || index !== tokens.length || !Number.isFinite(result)) return null;
  return Math.round(result * 10000) / 10000;
}

export function QuickCalculatorModal({ isOpen, onClose }: QuickCalculatorModalProps) {
  const [displayValue, setDisplayValue] = useState('0');
  const [expression, setExpression] = useState('');
  const [copied, setCopied] = useState(false);
  const [justCalculated, setJustCalculated] = useState(false);
  const [hasCurrentInput, setHasCurrentInput] = useState(false);
  const [mobileMinimized, setMobileMinimized] = useState(false);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const calculatorRef = useRef<HTMLDivElement>(null);
  const dragOriginRef = useRef<{
    pointerX: number;
    pointerY: number;
    left: number;
    top: number;
    width: number;
    height: number;
    nextLeft: number;
    nextTop: number;
    frameId: number | null;
  } | null>(null);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 640) setPosition(null);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
    if (window.innerWidth < 640 || event.button !== 0 || !calculatorRef.current) return;

    event.preventDefault();
    const bounds = calculatorRef.current.getBoundingClientRect();
    dragOriginRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      left: bounds.left,
      top: bounds.top,
      width: bounds.width,
      height: bounds.height,
      nextLeft: bounds.left,
      nextTop: bounds.top,
      frameId: null,
    };
    setPosition({ left: bounds.left, top: bounds.top });
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleDragMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const origin = dragOriginRef.current;
    if (!origin) return;

    origin.nextLeft = Math.max(
      0,
      Math.min(window.innerWidth - origin.width, origin.left + event.clientX - origin.pointerX)
    );
    origin.nextTop = Math.max(
      0,
      Math.min(window.innerHeight - origin.height, origin.top + event.clientY - origin.pointerY)
    );

    if (origin.frameId === null) {
      origin.frameId = requestAnimationFrame(() => {
        const drag = dragOriginRef.current;
        if (!drag || !calculatorRef.current) return;
        calculatorRef.current.style.left = `${drag.nextLeft}px`;
        calculatorRef.current.style.top = `${drag.nextTop}px`;
        drag.frameId = null;
      });
    }
  };

  const handleDragEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragOriginRef.current;
    if (drag) {
      if (drag.frameId !== null) cancelAnimationFrame(drag.frameId);
      setPosition({ left: drag.nextLeft, top: drag.nextTop });
    }
    dragOriginRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  // Clear all
  const handleClear = useCallback(() => {
    setDisplayValue('0');
    setExpression('');
    setJustCalculated(false);
    setHasCurrentInput(false);
  }, []);

  // Backspace
  const handleBackspace = useCallback(() => {
    if (justCalculated) {
      handleClear();
      return;
    }
    setDisplayValue((prev) => {
      if (prev.length <= 1 || prev === 'Error') return '0';
      return prev.slice(0, -1);
    });
  }, [justCalculated, handleClear]);

  // Append digit or decimal
  const handleDigit = useCallback(
    (digit: string) => {
      if (justCalculated) {
        setJustCalculated(false);
        setExpression('');
        setDisplayValue(digit === '.' ? '0.' : digit);
        setHasCurrentInput(true);
        return;
      }

      setDisplayValue((prev) => {
        if (prev === '0' && digit !== '.') return digit;
        if (digit === '.' && prev.includes('.')) return prev;
        if (prev.replace('-', '').replace('.', '').length >= 16) return prev;
        return prev + digit;
      });
      setHasCurrentInput(true);
    },
    [justCalculated]
  );

  // Handle operator (+, -, ×, ÷)
  const handleOperator = useCallback(
    (op: string) => {
      if (displayValue === 'Error') return;

      if (justCalculated) {
        setJustCalculated(false);
        setExpression(`${displayValue} ${op} `);
        setDisplayValue('0');
        setHasCurrentInput(false);
        return;
      }

      if (expression && !hasCurrentInput) {
        setExpression((prev) => prev.replace(/[+\-×÷]\s*$/, `${op} `));
        return;
      }

      setExpression((prev) => `${prev}${displayValue} ${op} `);
      setDisplayValue('0');
      setHasCurrentInput(false);
    },
    [displayValue, expression, hasCurrentInput, justCalculated]
  );

  // Equals / Calculate
  const handleEquals = useCallback(() => {
    if (!expression || displayValue === 'Error') return;
    const fullExpr = expression + displayValue;
    const result = evaluateMath(fullExpr);

    if (result !== null) {
      setExpression(`${fullExpr} =`);
      setDisplayValue(String(result));
      setJustCalculated(true);
      setHasCurrentInput(false);
    } else {
      setDisplayValue('Error');
      setJustCalculated(true);
      setHasCurrentInput(false);
    }
  }, [expression, displayValue]);

  // Percentage
  const handlePercent = useCallback(() => {
    const val = parseFloat(displayValue);
    if (!isNaN(val)) {
      const result = val / 100;
      setDisplayValue(String(result));
      setHasCurrentInput(true);
    }
  }, [displayValue]);

  // Quick GST (+18%)
  const handleAddGst = useCallback(
    (percent: number) => {
      const hasPendingExpression = Boolean(expression) && !justCalculated;
      const baseExpression = hasPendingExpression ? `${expression}${displayValue}` : displayValue;
      const baseValue = hasPendingExpression ? evaluateMath(baseExpression) : Number(displayValue);
      if (baseValue === null || !Number.isFinite(baseValue)) return;

      const gstAmount = Math.round(baseValue * (percent / 100) * 100) / 100;
      const total = Math.round((baseValue + gstAmount) * 100) / 100;
      const baseLabel = hasPendingExpression ? `${baseExpression} = ${baseValue}` : String(baseValue);
      setExpression(`${baseLabel} + ${percent}% GST (${gstAmount}) =`);
      setDisplayValue(String(total));
      setJustCalculated(true);
      setHasCurrentInput(false);
    },
    [displayValue, expression, justCalculated]
  );

  // Toggle plus/minus
  const handleToggleSign = useCallback(() => {
    setDisplayValue((prev) => {
      if (prev === '0' || prev === 'Error') return prev;
      return prev.startsWith('-') ? prev.slice(1) : '-' + prev;
    });
    setHasCurrentInput(true);
  }, []);

  // Copy to clipboard
  const handleCopy = useCallback(() => {
    if (displayValue && displayValue !== 'Error') {
      navigator.clipboard.writeText(displayValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }, [displayValue]);

  // Keyboard support
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        handleDigit('.');
      } else if (e.key === '+') {
        e.preventDefault();
        handleOperator('+');
      } else if (e.key === '-') {
        e.preventDefault();
        handleOperator('-');
      } else if (e.key === '*' || e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        handleOperator('×');
      } else if (e.key === '/') {
        e.preventDefault();
        handleOperator('÷');
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === '%') {
        e.preventDefault();
        handlePercent();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleDigit, handleOperator, handleEquals, handleBackspace, handlePercent, onClose]);

  if (!isOpen) return null;

  const formatDisplay = (val: string) => {
    if (val === 'Error' || val.includes('e')) return val;
    const parts = val.split('.');
    const integerPart = parts[0];
    const decimalPart = parts.length > 1 ? '.' + parts[1] : '';

    const isNeg = integerPart.startsWith('-');
    const cleanInt = isNeg ? integerPart.slice(1) : integerPart;

    // Indian numbering formatting
    let lastThree = cleanInt.slice(-3);
    const otherNumbers = cleanInt.slice(0, -3);
    if (otherNumbers !== '') {
      lastThree = ',' + lastThree;
    }
    const formattedInt = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;
    return (isNeg ? '-' : '') + formattedInt + decimalPart;
  };

  const calculatorStyle = position
    ? {
        left: position.left,
        top: position.top,
        right: 'auto',
        bottom: 'auto',
      }
    : undefined;

  return (
    <div className="pointer-events-none fixed inset-0 z-[60]">
      {mobileMinimized && (
        <button
          type="button"
          onClick={() => setMobileMinimized(false)}
          className="pointer-events-auto fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-3 z-[60] flex items-center gap-2 rounded-full border border-emerald-500/30 bg-white/95 px-4 py-2.5 text-sm font-semibold text-zinc-800 shadow-xl backdrop-blur dark:bg-zinc-950/95 dark:text-zinc-100 sm:hidden"
          aria-label={`Reopen calculator. Current result ${formatDisplay(displayValue)}`}
        >
          <Calculator className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <span>Calculator</span>
          <span className="max-w-24 truncate font-mono text-emerald-700 dark:text-emerald-300">
            {formatDisplay(displayValue)}
          </span>
          <ChevronUp className="h-4 w-4" />
        </button>
      )}

      <div
        ref={calculatorRef}
        style={calculatorStyle}
        role="region"
        aria-label="Quick calculator"
        className={`pointer-events-auto fixed left-3 right-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-[60] mx-auto w-auto max-w-[360px] max-h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain rounded-3xl border border-zinc-200 bg-white p-3 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 sm:left-auto sm:right-6 sm:top-1/2 sm:bottom-auto sm:mx-0 sm:w-[360px] ${position ? '' : 'sm:translate-y-[-50%]'} sm:overflow-visible sm:max-h-none sm:p-5 ${mobileMinimized ? 'hidden sm:block' : ''}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-800/80">
          <div
            onPointerDown={handleDragStart}
            onPointerMove={handleDragMove}
            onPointerUp={handleDragEnd}
            onPointerCancel={handleDragEnd}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-lg text-left sm:cursor-grab sm:active:cursor-grabbing sm:touch-none"
            title="Drag to move calculator"
          >
            <GripVertical className="hidden h-4 w-4 shrink-0 text-zinc-400 sm:block" />
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <Calculator className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white leading-none">
                Quick Calculator
              </h3>
              <p className="text-[10px] text-zinc-400 mt-0.5">Everyday ledger helper</p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setMobileMinimized(true)}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-900 dark:hover:text-white sm:hidden"
              aria-label="Minimize calculator"
              title="Minimize"
            >
              <ChevronDown className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleCopy}
              title="Copy Result"
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close calculator"
              title="Close calculator"
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Display Screen */}
        <div className="my-3 rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-right dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="max-h-16 min-h-[16px] overflow-y-auto whitespace-normal break-words text-[11px] font-mono leading-relaxed text-zinc-500 dark:text-zinc-400">
            {expression || '\u00A0'}
          </div>
          <div className="mt-0.5 overflow-x-auto whitespace-nowrap font-mono text-2xl font-extrabold tabular-nums tracking-tight text-zinc-900 dark:text-white sm:text-3xl">
            {formatDisplay(displayValue)}
          </div>
        </div>

        {/* Financial Quick Helpers */}
        <div className="grid grid-cols-4 gap-1.5 mb-2.5">
          <button
            type="button"
            onClick={() => handleAddGst(5)}
            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/40 py-1.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
          >
            +5% GST
          </button>
          <button
            type="button"
            onClick={() => handleAddGst(12)}
            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/40 py-1.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
          >
            +12% GST
          </button>
          <button
            type="button"
            onClick={() => handleAddGst(18)}
            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/40 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
          >
            +18% GST
          </button>
          <button
            type="button"
            onClick={() => handlePercent()}
            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/40 py-1.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors flex items-center justify-center gap-0.5"
          >
            <Percent className="h-3 w-3" />
          </button>
        </div>

        {/* Keypad Grid */}
        <div className="grid grid-cols-4 gap-2">
          {/* Row 1 */}
          <button
            type="button"
            onClick={handleClear}
            className="rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 py-3 text-sm font-bold transition-all active:scale-95"
          >
            AC
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            className="rounded-2xl bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800/80 py-3 text-sm font-semibold transition-all active:scale-95 flex items-center justify-center"
          >
            <Delete className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleToggleSign}
            className="rounded-2xl bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800/80 py-3 text-sm font-semibold transition-all active:scale-95 font-mono"
          >
            ±
          </button>
          <button
            type="button"
            onClick={() => handleOperator('÷')}
            className="rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 py-3 text-base font-bold transition-all active:scale-95 flex items-center justify-center"
          >
            <Divide className="h-4 w-4" />
          </button>

          {/* Row 2 */}
          <button
            type="button"
            onClick={() => handleDigit('7')}
            className="rounded-2xl bg-white dark:bg-zinc-900/90 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 py-3 text-base font-semibold shadow-xs transition-all active:scale-95 font-mono"
          >
            7
          </button>
          <button
            type="button"
            onClick={() => handleDigit('8')}
            className="rounded-2xl bg-white dark:bg-zinc-900/90 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 py-3 text-base font-semibold shadow-xs transition-all active:scale-95 font-mono"
          >
            8
          </button>
          <button
            type="button"
            onClick={() => handleDigit('9')}
            className="rounded-2xl bg-white dark:bg-zinc-900/90 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 py-3 text-base font-semibold shadow-xs transition-all active:scale-95 font-mono"
          >
            9
          </button>
          <button
            type="button"
            onClick={() => handleOperator('×')}
            className="rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 py-3 text-base font-bold transition-all active:scale-95 flex items-center justify-center"
          >
            <Multiply className="h-4 w-4" />
          </button>

          {/* Row 3 */}
          <button
            type="button"
            onClick={() => handleDigit('4')}
            className="rounded-2xl bg-white dark:bg-zinc-900/90 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 py-3 text-base font-semibold shadow-xs transition-all active:scale-95 font-mono"
          >
            4
          </button>
          <button
            type="button"
            onClick={() => handleDigit('5')}
            className="rounded-2xl bg-white dark:bg-zinc-900/90 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 py-3 text-base font-semibold shadow-xs transition-all active:scale-95 font-mono"
          >
            5
          </button>
          <button
            type="button"
            onClick={() => handleDigit('6')}
            className="rounded-2xl bg-white dark:bg-zinc-900/90 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 py-3 text-base font-semibold shadow-xs transition-all active:scale-95 font-mono"
          >
            6
          </button>
          <button
            type="button"
            onClick={() => handleOperator('-')}
            className="rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 py-3 text-base font-bold transition-all active:scale-95 flex items-center justify-center"
          >
            <Minus className="h-4 w-4" />
          </button>

          {/* Row 4 */}
          <button
            type="button"
            onClick={() => handleDigit('1')}
            className="rounded-2xl bg-white dark:bg-zinc-900/90 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 py-3 text-base font-semibold shadow-xs transition-all active:scale-95 font-mono"
          >
            1
          </button>
          <button
            type="button"
            onClick={() => handleDigit('2')}
            className="rounded-2xl bg-white dark:bg-zinc-900/90 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 py-3 text-base font-semibold shadow-xs transition-all active:scale-95 font-mono"
          >
            2
          </button>
          <button
            type="button"
            onClick={() => handleDigit('3')}
            className="rounded-2xl bg-white dark:bg-zinc-900/90 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 py-3 text-base font-semibold shadow-xs transition-all active:scale-95 font-mono"
          >
            3
          </button>
          <button
            type="button"
            onClick={() => handleOperator('+')}
            className="rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 py-3 text-base font-bold transition-all active:scale-95 flex items-center justify-center"
          >
            <Plus className="h-4 w-4" />
          </button>

          {/* Row 5 */}
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="col-span-2 rounded-2xl bg-white dark:bg-zinc-900/90 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 py-3 text-base font-semibold shadow-xs transition-all active:scale-95 font-mono text-center pl-4"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => handleDigit('.')}
            className="rounded-2xl bg-white dark:bg-zinc-900/90 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 py-3 text-base font-semibold shadow-xs transition-all active:scale-95 font-mono"
          >
            .
          </button>
          <button
            type="button"
            onClick={handleEquals}
            className="rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md shadow-emerald-950/20 py-3 text-base font-bold transition-all active:scale-95 flex items-center justify-center"
          >
            <CornerDownLeft className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

