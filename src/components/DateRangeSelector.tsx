import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn, toISODateLocal } from '../lib/utils';

export type DateFilterMode = 'day' | 'week' | 'month' | 'year';

export interface DateRangeDetails {
  startDate: Date;
  endDate: Date;
  startStr: string;
  endStr: string;
  displayLabel: string;
}

export function getDateRangeDetails(mode: DateFilterMode, refDate: Date): DateRangeDetails {
  const year = refDate.getFullYear();
  const month = refDate.getMonth();
  const day = refDate.getDate();

  let startDate: Date;
  let endDate: Date;
  let displayLabel: string;

  if (mode === 'day') {
    startDate = new Date(year, month, day);
    endDate = new Date(year, month, day);
    displayLabel = startDate.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } else if (mode === 'week') {
    const dayOfWeek = refDate.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    startDate = new Date(year, month, day + diffToMonday);
    endDate = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + 6);
    const startLabel = startDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    const endLabel = endDate.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    displayLabel = `${startLabel} – ${endLabel}`;
  } else if (mode === 'month') {
    startDate = new Date(year, month, 1);
    endDate = new Date(year, month + 1, 0);
    displayLabel = startDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  } else {
    startDate = new Date(year, 0, 1);
    endDate = new Date(year, 11, 31);
    displayLabel = `${year}`;
  }

  return {
    startDate,
    endDate,
    startStr: toISODateLocal(startDate),
    endStr: toISODateLocal(endDate),
    displayLabel,
  };
}

export function isDateInRange(dateStr: string, range: DateRangeDetails): boolean {
  if (!dateStr) return false;
  return dateStr >= range.startStr && dateStr <= range.endStr;
}

interface DateRangeSelectorProps {
  mode: DateFilterMode;
  onModeChange: (mode: DateFilterMode) => void;
  currentDate: Date;
  onDateChange: (date: Date) => void;
  idPrefix?: string;
}

const MODES: Array<{ value: DateFilterMode; label: string }> = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

export default function DateRangeSelector({
  mode,
  onModeChange,
  currentDate,
  onDateChange,
}: DateRangeSelectorProps) {
  const details = getDateRangeDetails(mode, currentDate);

  const shiftDate = (dir: -1 | 1) => {
    const next = new Date(currentDate);
    if (mode === 'day') next.setDate(next.getDate() + dir);
    else if (mode === 'week') next.setDate(next.getDate() + dir * 7);
    else if (mode === 'month') next.setMonth(next.getMonth() + dir);
    else next.setFullYear(next.getFullYear() + dir);
    onDateChange(next);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-1.5 p-1 rounded-full bg-canvas border border-line">
        {MODES.map((m) => {
          const active = mode === m.value;
          return (
            <button
              key={m.value}
              type="button"
              onClick={() => onModeChange(m.value)}
              className={cn(
                'min-h-[44px] rounded-full text-[13px] font-bold transition-colors cursor-pointer',
                active ? 'bg-forest text-white' : 'text-muted hover:text-ink'
              )}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 rounded-[20px] bg-canvas border border-line p-2">
        <button
          type="button"
          onClick={() => shiftDate(-1)}
          aria-label={`Previous ${mode}`}
          className="w-11 h-11 rounded-full bg-surface border border-line text-ink flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
        >
          <ChevronLeft size={18} strokeWidth={2.4} />
        </button>

        <div className="text-center min-w-0 px-2">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted">
            Selected {mode}
          </p>
          <p className="text-[15px] font-extrabold text-ink truncate mt-0.5 tabular-nums">
            {details.displayLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={() => shiftDate(1)}
          aria-label={`Next ${mode}`}
          className="w-11 h-11 rounded-full bg-surface border border-line text-ink flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
        >
          <ChevronRight size={18} strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}
