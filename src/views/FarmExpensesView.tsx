import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Calendar,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Plus,
  Receipt,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import type { ExpenseEntry } from '../types';
import { exportToExcel, exportToPdf } from '../lib/exportUtils';
import DateRangeSelector, {
  DateFilterMode,
  getDateRangeDetails,
  isDateInRange,
} from '../components/DateRangeSelector';
import {
  AnimatedNumber,
  AutoAnimateList,
  BentoCard,
  BottomSheet,
  Chip,
  ConfirmSheet,
  EmptyState,
  Field,
  PageHeader,
  PageShell,
  StickyActionBar,
} from '../components/bento';
import { ease } from '../lib/motion';
import { cn, formatINNumber, formatINR, toISODateLocal } from '../lib/utils';

interface FarmExpensesViewProps {
  onBack: () => void;
}

const QUICK_PICKS = ['Cattle feed', 'Medicine', 'Labour', 'Diesel', 'Repairs'] as const;

type CategoryName = (typeof QUICK_PICKS)[number] | 'Other';

const CATEGORY_COLORS: Record<CategoryName, string> = {
  'Cattle feed': 'bg-butter',
  Medicine: 'bg-mint-text',
  Labour: 'bg-clover',
  Diesel: 'bg-clay',
  Repairs: 'bg-sage',
  Other: 'bg-white/45',
};

function deriveCategory(name: string): CategoryName {
  const lower = name.toLowerCase();
  if (lower.includes('feed') || lower.includes('fodder') || lower.includes('silage') || lower.includes('hay')) {
    return 'Cattle feed';
  }
  if (lower.includes('med') || lower.includes('vet') || lower.includes('vaccine') || lower.includes('doctor')) {
    return 'Medicine';
  }
  if (lower.includes('labour') || lower.includes('labor') || lower.includes('salary') || lower.includes('worker') || lower.includes('staff')) {
    return 'Labour';
  }
  if (lower.includes('diesel') || lower.includes('fuel') || lower.includes('petrol') || lower.includes('transport')) {
    return 'Diesel';
  }
  if (lower.includes('repair') || lower.includes('maint') || lower.includes('pump') || lower.includes('service')) {
    return 'Repairs';
  }
  return 'Other';
}

export default function FarmExpensesView({ onBack }: FarmExpensesViewProps) {
  const { expenses, addExpense, deleteExpense, isOnline } = useApp();
  const { showSuccess, showInfo } = useToast();
  const reduced = useReducedMotion() ?? false;

  const [showHistory, setShowHistory] = useState(false);

  // Entry state
  const [expenseDate, setExpenseDate] = useState<string>(() => toISODateLocal(new Date()));
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [errors, setErrors] = useState<{ name?: string; price?: string }>({});

  // Report state
  const [filterMode, setFilterMode] = useState<DateFilterMode>('month');
  const [rangeDate, setRangeDate] = useState<Date>(() => new Date());
  const [rangeSheetOpen, setRangeSheetOpen] = useState(false);
  const [exportSheetOpen, setExportSheetOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ExpenseEntry | null>(null);

  const todayISO = toISODateLocal(new Date());

  const dayEntries = useMemo(
    () => expenses.filter((e) => e.date === expenseDate),
    [expenses, expenseDate]
  );

  const spentOnSelectedDay = useMemo(
    () => dayEntries.reduce((sum, e) => sum + (Number(e.price) || 0), 0),
    [dayEntries]
  );

  const dateRange = useMemo(
    () => getDateRangeDetails(filterMode, rangeDate),
    [filterMode, rangeDate]
  );

  const filteredExpenses = useMemo(() => {
    return expenses
      .filter((e) => isDateInRange(e.date, dateRange))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [expenses, dateRange]);

  const reportStats = useMemo(() => {
    const total = filteredExpenses.reduce((sum, e) => sum + (Number(e.price) || 0), 0);
    const count = filteredExpenses.length;
    const avg = count > 0 ? total / count : 0;

    const bucketMap = new Map<CategoryName, number>();
    filteredExpenses.forEach((e) => {
      const cat = deriveCategory(e.name);
      bucketMap.set(cat, (bucketMap.get(cat) || 0) + (Number(e.price) || 0));
    });

    const breakdown = Array.from(bucketMap.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        pct: total > 0 ? (amount / total) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    return { total, count, avg, breakdown };
  }, [filteredExpenses]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { name?: string; price?: string } = {};
    const parsedPrice = parseFloat(price);

    if (!name.trim()) nextErrors.name = 'Enter an expense name or reason';
    if (isNaN(parsedPrice) || parsedPrice <= 0) nextErrors.price = 'Enter a valid amount in ₹';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const entry: ExpenseEntry = {
      id: Math.random().toString(36).substring(2, 11),
      date: expenseDate,
      name: name.trim(),
      price: parsedPrice,
    };

    addExpense(entry);
    setName('');
    setPrice('');
    setErrors({});

    showSuccess(
      'Expense recorded',
      `${entry.name} · ${formatINR(entry.price, 2)}${!isOnline ? ' (Cached offline)' : ''}`,
      { iconType: 'expense' }
    );
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    deleteExpense(deleteTarget.id);
    showInfo('Expense deleted', `${deleteTarget.name} (${formatINR(deleteTarget.price, 0)})`);
    setDeleteTarget(null);
  };

  const getExportRows = () =>
    filteredExpenses.map((e) => [e.date, e.name, `₹${formatINNumber(e.price, 2)}`]);

  const handleExportPdf = async () => {
    await exportToPdf(
      `Farm Expenses (${dateRange.displayLabel})`,
      ['Date', 'Expense Name', 'Amount (₹)'],
      getExportRows()
    );
    setExportSheetOpen(false);
  };

  const handleExportExcel = async () => {
    await exportToExcel(
      `Farm Expenses (${dateRange.displayLabel})`,
      ['Date', 'Expense Name', 'Amount (₹)'],
      getExportRows()
    );
    setExportSheetOpen(false);
  };

  const formatEntryDate = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return iso;
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const reportHeading =
    filterMode === 'month'
      ? `${rangeDate.toLocaleDateString('en-IN', { month: 'long' })} costs`
      : `${dateRange.displayLabel} costs`;

  /* ========================================================================
     8.6 FARM EXPENSES REPORT (History View)
     ======================================================================== */
  if (showHistory) {
    return (
      <>
        <PageShell bottomSpace="none">
          <PageHeader
            eyebrow="FARM EXPENSES REPORT"
            title={reportHeading}
            onBack={() => setShowHistory(false)}
            backLabel="Back to farm expenses entry"
            trailing={
              <button
                type="button"
                onClick={() => setExportSheetOpen(true)}
                aria-label="Export farm expenses"
                className="w-11 h-11 rounded-full bg-surface border border-line text-ink flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              >
                <Download size={19} strokeWidth={2.3} />
              </button>
            }
          />

          <div className="space-y-4">
            {/* Period Filter Chip */}
            <div className="flex items-center gap-2">
              <Chip onClick={() => setRangeSheetOpen(true)}>
                <Calendar size={14} strokeWidth={2.3} />
                <span>{dateRange.displayLabel}</span>
              </Chip>
            </div>

            {/* Forest Summary Card with Stacked Category Bar */}
            <BentoCard variant="forest" radius={28} delay={0.04} className="p-5 space-y-4">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-mint-text">
                  Total spent
                </p>
                <div className="font-serif text-[34px] font-bold tracking-[-0.03em] text-white leading-[1.08] mt-1">
                  <AnimatedNumber value={reportStats.total} decimals={0} prefix="₹" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/12">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-mint-text">
                    Entries
                  </p>
                  <p className="font-serif text-[20px] font-bold text-white tabular-nums mt-0.5">
                    {reportStats.count}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-mint-text">
                    Avg / entry
                  </p>
                  <p className="font-serif text-[20px] font-bold text-butter tabular-nums mt-0.5">
                    {formatINR(reportStats.avg, 0)}
                  </p>
                </div>
              </div>

              {reportStats.breakdown.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <div
                    aria-label="Expense category split"
                    className="h-3 w-full rounded-full bg-white/10 overflow-hidden flex gap-0.5"
                  >
                    {reportStats.breakdown.map((seg, idx) => (
                      <motion.div
                        key={seg.category}
                        initial={reduced ? { scaleX: 1 } : { scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={
                          reduced
                            ? { duration: 0 }
                            : { duration: 0.55, ease, delay: 0.14 + idx * 0.09 }
                        }
                        style={{
                          width: `${Math.max(4, seg.pct)}%`,
                          transformOrigin: 'left',
                        }}
                        className={cn('h-full first:rounded-l-full last:rounded-r-full', CATEGORY_COLORS[seg.category])}
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-[11px] font-bold text-mint-text">
                    {reportStats.breakdown.map((seg) => (
                      <span key={seg.category} className="inline-flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className={cn('w-2 h-2 rounded-full', CATEGORY_COLORS[seg.category])}
                        />
                        <span>{seg.category}</span>
                        <span className="text-white tabular-nums">
                          {Math.round(seg.pct)}%
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </BentoCard>

            {/* Recent Entries List */}
            {filteredExpenses.length === 0 ? (
              <EmptyState
                icon={<Receipt size={24} strokeWidth={2.2} />}
                title="No expenses recorded"
                description={`No farm expenses found for ${dateRange.displayLabel}.`}
                actionLabel="Add an expense"
                onAction={() => setShowHistory(false)}
              />
            ) : (
              <div className="space-y-2">
                <h2 className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted px-0.5">
                  Recent entries
                </h2>
                <AutoAnimateList className="space-y-2">
                  {filteredExpenses.map((item) => (
                    <div
                      key={item.id}
                      className="min-h-[64px] rounded-[20px] bg-surface border border-line px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-bold text-ink truncate leading-snug">
                          {item.name}
                        </p>
                        <p className="text-[12px] font-medium text-muted mt-0.5 tabular-nums">
                          {formatEntryDate(item.date)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="font-serif text-[18px] font-bold text-clay tabular-nums">
                          {formatINR(item.price, 0)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Delete ${item.name}`}
                          className="w-11 h-11 -mr-2 rounded-full text-clay hover:bg-clay-soft flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 size={17} strokeWidth={2.3} />
                        </button>
                      </div>
                    </div>
                  ))}
                </AutoAnimateList>
              </div>
            )}
          </div>
        </PageShell>

        <BottomSheet
          open={rangeSheetOpen}
          onClose={() => setRangeSheetOpen(false)}
          title="Filter date range"
          subtitle="Choose day, week, month, or year"
        >
          <div className="space-y-4">
            <DateRangeSelector
              mode={filterMode}
              onModeChange={setFilterMode}
              currentDate={rangeDate}
              onDateChange={setRangeDate}
            />
            <button
              type="button"
              onClick={() => setRangeSheetOpen(false)}
              className="w-full min-h-[52px] rounded-full bg-forest text-white font-bold text-[14px] shadow-bento-cta cursor-pointer"
            >
              Done
            </button>
          </div>
        </BottomSheet>

        <BottomSheet
          open={exportSheetOpen}
          onClose={() => setExportSheetOpen(false)}
          title="Export farm expenses"
          subtitle={`${dateRange.displayLabel} · ${filteredExpenses.length} entries`}
        >
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleExportPdf}
              className="w-full min-h-[54px] rounded-full bg-forest text-white font-bold text-[14px] shadow-bento-cta inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileText size={17} strokeWidth={2.3} />
              <span>Export as PDF</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="w-full min-h-[54px] rounded-full bg-surface border border-line text-ink font-bold text-[14px] inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileSpreadsheet size={17} strokeWidth={2.3} />
              <span>Export as Excel (.xlsx)</span>
            </button>
          </div>
        </BottomSheet>

        <ConfirmSheet
          open={!!deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
          title="Delete expense?"
          description={
            deleteTarget
              ? `Remove "${deleteTarget.name}" (${formatINR(deleteTarget.price, 0)}) from your ledger?`
              : ''
          }
          confirmLabel="Delete expense"
        />
      </>
    );
  }

  /* ========================================================================
     8.5 FARM EXPENSES (Entry View)
     ======================================================================== */
  return (
    <>
      <PageShell bottomSpace="sticky">
        <PageHeader
          title="Farm expenses"
          subtitle="Record daily farm costs"
          onBack={onBack}
          trailing={
            <Chip onClick={() => setShowHistory(true)}>
              <History size={15} strokeWidth={2.3} />
              <span>History</span>
            </Chip>
          }
        />

        <div className="space-y-4">
          {/* Butter-Soft Spent Today Card */}
          <BentoCard
            variant="butter"
            radius={24}
            delay={0.04}
            className="p-4 flex items-center justify-between gap-3"
          >
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-butter-ink/80">
                {expenseDate === todayISO ? 'Spent today' : `Spent on ${formatEntryDate(expenseDate)}`}
              </p>
              <div className="font-serif text-[30px] font-bold tracking-[-0.025em] text-butter-ink leading-tight mt-0.5">
                <AnimatedNumber value={spentOnSelectedDay} decimals={0} prefix="₹" />
              </div>
            </div>
            <div className="w-12 h-12 rounded-[16px] bg-butter text-ink flex items-center justify-center shrink-0">
              <Receipt size={21} strokeWidth={2.3} />
            </div>
          </BentoCard>

          <form id="farm-expense-form" onSubmit={handleSubmit} className="space-y-4">
            <Field
              label="Expense date"
              type="date"
              value={expenseDate}
              onChange={(e) => {
                if (e.target.value) setExpenseDate(e.target.value);
              }}
            />

            <div className="space-y-2.5">
              <Field
                label="Expense name / reason"
                type="text"
                placeholder="e.g. Cattle feed bags"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                error={errors.name}
              />

              {/* Quick-Pick Chips */}
              <div className="flex flex-wrap gap-2">
                {QUICK_PICKS.map((pick) => {
                  const active = name.trim().toLowerCase() === pick.toLowerCase();
                  return (
                    <Chip
                      key={pick}
                      active={active}
                      onClick={() => {
                        setName(pick);
                        setErrors((prev) => ({ ...prev, name: undefined }));
                      }}
                      className="min-h-[40px] px-3.5 text-[12px]"
                    >
                      {pick}
                    </Chip>
                  );
                })}
              </div>
            </div>

            <Field
              label="Price amount (₹)"
              type="number"
              inputMode="decimal"
              step="0.01"
              placeholder="0.00"
              value={price}
              onChange={(e) => {
                setPrice(e.target.value);
                setErrors((prev) => ({ ...prev, price: undefined }));
              }}
              error={errors.price}
            />
          </form>

          {/* Added Today Mini List */}
          {dayEntries.length > 0 && (
            <div className="space-y-2 pt-1">
              <h2 className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted px-0.5">
                {expenseDate === todayISO ? 'Added today' : 'Added on selected date'}
              </h2>
              <AutoAnimateList className="space-y-2">
                {dayEntries.map((item) => (
                  <div
                    key={item.id}
                    className="min-h-[56px] rounded-[20px] bg-surface border border-line px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-full bg-clay shrink-0"
                      />
                      <span className="text-[14px] font-bold text-ink truncate">{item.name}</span>
                    </div>
                    <span className="font-serif text-[17px] font-bold text-clay tabular-nums shrink-0">
                      {formatINR(item.price, 0)}
                    </span>
                  </div>
                ))}
              </AutoAnimateList>
            </div>
          )}
        </div>
      </PageShell>

      <StickyActionBar>
        <button
          type="submit"
          form="farm-expense-form"
          className="w-full min-h-[54px] rounded-full bg-forest text-white font-extrabold text-[15px] shadow-bento-cta inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
        >
          <Plus size={18} strokeWidth={2.6} />
          <span>Add expense</span>
        </button>
      </StickyActionBar>
    </>
  );
}
