import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Droplet,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { exportToExcel, exportToPdf, ExportButtons } from '../lib/exportUtils';
import {
  AnimatedNumber,
  BentoCard,
  BottomSheet,
  Chip,
  PageShell,
} from '../components/bento';
import { ease } from '../lib/motion';
import { cn, formatINNumber, formatINR } from '../lib/utils';

interface ReportsViewProps {
  onBack: () => void;
  onNavigate?: (route: any) => void;
}

function getMonthPrefix(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export default function ReportsView({ onNavigate }: ReportsViewProps) {
  const { milkInward, expenses, customers, dailyFinance } = useApp();
  const reduced = useReducedMotion() ?? false;
  const [selectedMonth, setSelectedMonth] = useState<Date>(() => new Date());
  const [monthSheetOpen, setMonthSheetOpen] = useState(false);

  const monthLabel = selectedMonth.toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });
  const fullMonthLabel = selectedMonth.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const prevMonthDate = useMemo(() => {
    const d = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() - 1, 1);
    return d;
  }, [selectedMonth]);

  const prevMonthShort = prevMonthDate.toLocaleDateString('en-IN', { month: 'short' });

  const metrics = useMemo(() => {
    const curPrefix = getMonthPrefix(selectedMonth);
    const prevPrefix = getMonthPrefix(prevMonthDate);
    const customerPriceMap = new Map<string, number>(
      customers.map((c) => [c.id, Number(c.price) || 0])
    );

    const calcMonthTotals = (prefix: string) => {
      const mInward = milkInward.filter((m) => m.date.startsWith(prefix));
      const mFinance = dailyFinance.filter((f) => f.date.startsWith(prefix) && f.confirmed);
      const mExpenses = expenses.filter((e) => e.date.startsWith(prefix));

      const dairyRevenue = mInward.reduce((sum, m) => sum + (Number(m.totalAmount) || 0), 0);
      const customerRevenue = mFinance.reduce(
        (sum, f) => sum + (Number(f.amount) || 0) * (customerPriceMap.get(f.customerId) ?? 0),
        0
      );
      const totalInflow = dairyRevenue + customerRevenue;
      const totalOutflow = mExpenses.reduce((sum, e) => sum + (Number(e.price) || 0), 0);
      const netProfit = totalInflow - totalOutflow;

      // Avg daily milk yield across active days in the month
      const dayLitresMap = new Map<string, number>();
      mInward.forEach((m) => {
        dayLitresMap.set(m.date, (dayLitresMap.get(m.date) || 0) + (Number(m.litres) || 0));
      });
      mFinance.forEach((f) => {
        dayLitresMap.set(f.date, (dayLitresMap.get(f.date) || 0) + (Number(f.amount) || 0));
      });
      const activeDays = dayLitresMap.size;
      const totalMilkLitres = Array.from(dayLitresMap.values()).reduce((s, v) => s + v, 0);
      const avgDailyYield = activeDays > 0 ? totalMilkLitres / activeDays : 0;

      const fatReadings = mInward.filter((m) => (Number(m.fat) || 0) > 0);
      const avgFat =
        fatReadings.length > 0
          ? fatReadings.reduce((sum, m) => sum + (Number(m.fat) || 0), 0) / fatReadings.length
          : 0;

      return {
        dairyRevenue,
        customerRevenue,
        totalInflow,
        totalOutflow,
        netProfit,
        avgDailyYield,
        avgFat,
        expenseCount: mExpenses.length,
      };
    };

    const current = calcMonthTotals(curPrefix);
    const previous = calcMonthTotals(prevPrefix);

    const rawPct =
      previous.netProfit !== 0
        ? ((current.netProfit - previous.netProfit) / Math.abs(previous.netProfit)) * 100
        : null;
    const pctVsPrev = rawPct !== null && Number.isFinite(rawPct) ? rawPct : null;

    const maxBar = Math.max(current.totalInflow, current.totalOutflow, 1);

    return {
      ...current,
      pctVsPrev,
      inflowPct: current.totalInflow > 0 ? Math.max(6, (current.totalInflow / maxBar) * 100) : 0,
      outflowPct: current.totalOutflow > 0 ? Math.max(6, (current.totalOutflow / maxBar) * 100) : 0,
    };
  }, [milkInward, dailyFinance, expenses, customers, selectedMonth, prevMonthDate]);

  const shiftMonth = (delta: number) => {
    const next = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + delta, 1);
    setSelectedMonth(next);
  };

  const handleExportPdf = async () => {
    const rows = [
      ['Month', fullMonthLabel],
      ['Dairy Inward Revenue', `₹${formatINNumber(metrics.dairyRevenue, 2)}`],
      ['Customer Route Revenue', `₹${formatINNumber(metrics.customerRevenue, 2)}`],
      ['Total Inflow', `₹${formatINNumber(metrics.totalInflow, 2)}`],
      ['Total Farm Outflow', `₹${formatINNumber(metrics.totalOutflow, 2)}`],
      [
        metrics.netProfit >= 0 ? 'Net Profit' : 'Net Loss',
        `${metrics.netProfit < 0 ? '-' : ''}₹${formatINNumber(Math.abs(metrics.netProfit), 2)}`,
      ],
      ['Avg. Daily Milk Yield', `${formatINNumber(metrics.avgDailyYield, 1)} L`],
      ['Avg. Fat Content', `${formatINNumber(metrics.avgFat, 1)}%`],
      ['Active Customers', `${customers.length}`],
    ];
    await exportToPdf(`DairyFlow Global Report - ${fullMonthLabel}`, ['Metric', 'Value'], rows);
  };

  const handleExportExcel = async () => {
    const rows = [
      ['Month', fullMonthLabel],
      ['Dairy Inward Revenue (₹)', Number(metrics.dairyRevenue.toFixed(2))],
      ['Customer Route Revenue (₹)', Number(metrics.customerRevenue.toFixed(2))],
      ['Total Inflow (₹)', Number(metrics.totalInflow.toFixed(2))],
      ['Total Farm Outflow (₹)', Number(metrics.totalOutflow.toFixed(2))],
      ['Net Profit / Loss (₹)', Number(metrics.netProfit.toFixed(2))],
      ['Avg. Daily Milk Yield (L)', Number(metrics.avgDailyYield.toFixed(1))],
      ['Avg. Fat Content (%)', Number(metrics.avgFat.toFixed(1))],
      ['Active Customers', customers.length],
    ];
    await exportToExcel(`DairyFlow Global Report - ${fullMonthLabel}`, ['Metric', 'Value'], rows);
  };

  const isLoss = metrics.netProfit < 0;

  return (
    <>
      <PageShell wide bottomSpace="nav">
        <div className="space-y-4">
          {/* Header */}
          <header className="flex items-start justify-between gap-3 pt-1">
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
                GLOBAL REPORT
              </p>
              <h1 className="font-serif text-[30px] font-bold leading-[1.12] tracking-[-0.025em] text-ink truncate mt-0.5">
                Monthly overview
              </h1>
            </div>

            <Chip onClick={() => setMonthSheetOpen(true)} aria-label="Select report month">
              <Calendar size={15} strokeWidth={2.3} className="text-forest" />
              <span className="tabular-nums">{monthLabel}</span>
            </Chip>
          </header>

          {/* Responsive Grid: Single column on mobile, 2 columns on md+ */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            {/* Left Column: Hero Net Profit/Loss Card */}
            <BentoCard
              variant={isLoss ? 'clay' : 'forest'}
              radius={28}
              delay={0.05}
              className="p-6 flex flex-col justify-between min-h-[210px]"
            >
              <div className="flex items-center justify-between gap-3">
                <p
                  className={cn(
                    'text-[11px] font-extrabold uppercase tracking-[0.1em]',
                    isLoss ? 'text-white/80' : 'text-mint-text'
                  )}
                >
                  {isLoss ? 'Net loss' : 'Net profit'}
                </p>
                <span className="w-10 h-10 rounded-[14px] bg-white/12 text-white flex items-center justify-center">
                  {isLoss ? (
                    <TrendingDown size={19} strokeWidth={2.4} />
                  ) : (
                    <TrendingUp size={19} strokeWidth={2.4} />
                  )}
                </span>
              </div>

              <div className="my-4">
                <div className="font-serif text-[40px] font-bold tracking-[-0.03em] text-white leading-[1.05]">
                  <AnimatedNumber
                    value={Math.abs(metrics.netProfit)}
                    decimals={0}
                    prefix={isLoss ? '-₹' : '₹'}
                  />
                </div>
                {metrics.pctVsPrev !== null && (
                  <p className="text-[13px] font-extrabold text-butter mt-2 tabular-nums">
                    {metrics.pctVsPrev >= 0 ? '+' : ''}
                    {metrics.pctVsPrev.toFixed(1)}% vs {prevMonthShort}
                  </p>
                )}
              </div>

              <p
                className={cn(
                  'text-[12px] font-semibold pt-3.5 border-t border-white/15',
                  isLoss ? 'text-white/80' : 'text-mint-text'
                )}
              >
                {fullMonthLabel} · Inflow minus farm expenses
              </p>
            </BentoCard>

            {/* Right Column: Balance Sheet Card */}
            <BentoCard variant="white" radius={24} delay={0.12} className="p-5 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-[20px] font-bold tracking-[-0.02em] text-ink">
                  Balance sheet
                </h2>
                <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted">
                  {monthLabel}
                </span>
              </div>

              {/* Total Inflow */}
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-extrabold text-ink">Total inflow</p>
                    <p className="text-[12px] font-medium text-muted">
                      Dairy {formatINR(metrics.dairyRevenue, 0)} · Customers{' '}
                      {formatINR(metrics.customerRevenue, 0)}
                    </p>
                  </div>
                  <span className="font-serif text-[20px] font-bold text-clover tabular-nums shrink-0">
                    <AnimatedNumber value={metrics.totalInflow} decimals={0} prefix="₹" />
                  </span>
                </div>
                <div className="h-3 w-full rounded-full bg-sage overflow-hidden">
                  <motion.div
                    initial={reduced ? { scaleX: 1 } : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={reduced ? { duration: 0 } : { duration: 0.65, ease, delay: 0.16 }}
                    style={{ width: `${metrics.inflowPct}%`, transformOrigin: 'left' }}
                    className="h-full rounded-full bg-clover"
                  />
                </div>
              </div>

              {/* Total Outflow */}
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-extrabold text-ink">Total outflow</p>
                    <p className="text-[12px] font-medium text-muted">
                      Farm expenses · {metrics.expenseCount}{' '}
                      {metrics.expenseCount === 1 ? 'entry' : 'entries'}
                    </p>
                  </div>
                  <span className="font-serif text-[20px] font-bold text-clay tabular-nums shrink-0">
                    <AnimatedNumber value={metrics.totalOutflow} decimals={0} prefix="₹" />
                  </span>
                </div>
                <div className="h-3 w-full rounded-full bg-clay-soft overflow-hidden">
                  <motion.div
                    initial={reduced ? { scaleX: 1 } : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={reduced ? { duration: 0 } : { duration: 0.65, ease, delay: 0.25 }}
                    style={{ width: `${metrics.outflowPct}%`, transformOrigin: 'left' }}
                    className="h-full rounded-full bg-clay"
                  />
                </div>
              </div>
            </BentoCard>
          </div>

          {/* Analytics Summary: 3 Tiles */}
          <section aria-label="Analytics summary" className="space-y-2.5 pt-1">
            <h2 className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted px-0.5">
              Analytics summary
            </h2>
            <div className="grid grid-cols-3 gap-[10px]">
              <BentoCard variant="white" radius={24} delay={0.2} className="p-3 min-[375px]:p-3.5 space-y-2">
                <span className="w-9 h-9 rounded-[12px] bg-sage text-forest flex items-center justify-center">
                  <Droplet size={17} strokeWidth={2.3} />
                </span>
                <div>
                  <p className="font-serif text-[17px] min-[375px]:text-[20px] font-bold tracking-[-0.02em] text-ink tabular-nums leading-tight truncate">
                    <AnimatedNumber value={metrics.avgDailyYield} decimals={1} />
                    <span className="text-[12px] min-[375px]:text-[13px] font-sans font-bold text-muted ml-0.5">L</span>
                  </p>
                  <p className="text-[11px] font-bold text-muted leading-tight mt-1">
                    Avg. daily yield
                  </p>
                </div>
              </BentoCard>

              <BentoCard variant="white" radius={24} delay={0.26} className="p-3 min-[375px]:p-3.5 space-y-2">
                <span className="w-9 h-9 rounded-[12px] bg-butter-soft text-butter-ink flex items-center justify-center">
                  <Sparkles size={17} strokeWidth={2.3} />
                </span>
                <div>
                  <p className="font-serif text-[17px] min-[375px]:text-[20px] font-bold tracking-[-0.02em] text-ink tabular-nums leading-tight truncate">
                    <AnimatedNumber value={metrics.avgFat} decimals={1} suffix="%" />
                  </p>
                  <p className="text-[11px] font-bold text-muted leading-tight mt-1">
                    Avg. fat content
                  </p>
                </div>
              </BentoCard>

              <BentoCard variant="white" radius={24} delay={0.32} className="p-3 min-[375px]:p-3.5 space-y-2">
                <span className="w-9 h-9 rounded-[12px] bg-sage text-forest flex items-center justify-center">
                  <Users size={17} strokeWidth={2.3} />
                </span>
                <div>
                  <p className="font-serif text-[17px] min-[375px]:text-[20px] font-bold tracking-[-0.02em] text-ink tabular-nums leading-tight truncate">
                    <AnimatedNumber value={customers.length} decimals={0} />
                  </p>
                  <p className="text-[11px] font-bold text-muted leading-tight mt-1">
                    Active customers
                  </p>
                </div>
              </BentoCard>
            </div>
          </section>

          {/* Direct link to Monthly Customer Data Sheet */}
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('monthlyFinanceReport')}
              className="w-full min-h-[56px] rounded-[22px] bg-surface border border-line px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
            >
              <div>
                <p className="text-[14px] font-extrabold text-ink">Monthly customer data sheet</p>
                <p className="text-[12px] font-medium text-muted">
                  View per-customer milk totals & billing matrix
                </p>
              </div>
              <ChevronRight size={19} strokeWidth={2.4} className="text-muted shrink-0" />
            </button>
          )}

          {/* Export Buttons */}
          <div className="pt-1">
            <ExportButtons onExportPdf={handleExportPdf} onExportExcel={handleExportExcel} />
          </div>
        </div>
      </PageShell>

      {/* Month Picker BottomSheet */}
      <BottomSheet
        open={monthSheetOpen}
        onClose={() => setMonthSheetOpen(false)}
        title="Select report month"
        subtitle="Compare monthly profit, inflow, and outflow"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 rounded-[20px] bg-canvas border border-line p-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="w-11 h-11 rounded-full bg-surface border border-line text-ink flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              <ChevronLeft size={18} strokeWidth={2.4} />
            </button>
            <span className="font-serif text-[20px] font-bold text-ink tabular-nums">
              {fullMonthLabel}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="w-11 h-11 rounded-full bg-surface border border-line text-ink flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              <ChevronRight size={18} strokeWidth={2.4} />
            </button>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedMonth(new Date());
                setMonthSheetOpen(false);
              }}
              className="flex-1 min-h-[52px] rounded-full bg-sage text-forest font-bold text-[14px] cursor-pointer"
            >
              Current month
            </button>
            <button
              type="button"
              onClick={() => setMonthSheetOpen(false)}
              className="flex-1 min-h-[52px] rounded-full bg-forest text-white font-bold text-[14px] shadow-bento-cta cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </BottomSheet>
    </>
  );
}
