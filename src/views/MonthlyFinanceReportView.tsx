import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Calendar, ChevronLeft, ChevronRight, Users } from 'lucide-react';
import {
  endOfMonth,
  format,
  getDate,
  getDaysInMonth,
  isWithinInterval,
  parseISO,
  startOfMonth,
} from 'date-fns';
import { useApp } from '../context/AppContext';
import { exportToExcel, exportToPdf, ExportButtons } from '../lib/exportUtils';
import {
  AnimatedNumber,
  BentoCard,
  BottomSheet,
  Chip,
  EmptyState,
  PageHeader,
  PageShell,
} from '../components/bento';
import { ease } from '../lib/motion';
import { formatINNumber, formatINR } from '../lib/utils';

interface MonthlyFinanceReportViewProps {
  onBack: () => void;
}

export default function MonthlyFinanceReportView({ onBack }: MonthlyFinanceReportViewProps) {
  const { customers, dailyFinance } = useApp();
  const reduced = useReducedMotion() ?? false;
  const [currentMonth, setCurrentMonth] = useState<Date>(() => new Date());
  const [monthSheetOpen, setMonthSheetOpen] = useState(false);

  const { sortedRows, daysArray, grandTotalLitres, grandTotalValue, top5 } = useMemo(() => {
    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    const daysInMonth = getDaysInMonth(currentMonth);
    const daysArr = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    const monthlyEntries = dailyFinance.filter((entry) => {
      try {
        const entryDate = parseISO(entry.date);
        return isWithinInterval(entryDate, { start, end });
      } catch {
        return false;
      }
    });

    const rows = customers
      .map((customer) => {
        const customerEntries = monthlyEntries.filter(
          (e) => e.customerId === customer.id && e.confirmed
        );
        const totalAmount = customerEntries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
        const totalPrice = totalAmount * (Number(customer.price) || 0);

        const dailyAmounts: Record<number, number> = {};
        customerEntries.forEach((entry) => {
          try {
            const d = getDate(parseISO(entry.date));
            dailyAmounts[d] = (dailyAmounts[d] || 0) + (Number(entry.amount) || 0);
          } catch {
            // ignore invalid date
          }
        });

        return {
          ...customer,
          fullName: `${customer.firstName} ${customer.lastName}`.trim(),
          totalAmount,
          totalPrice,
          dailyAmounts,
        };
      })
      .sort((a, b) => b.totalPrice - a.totalPrice);

    const totalLitres = rows.reduce((s, r) => s + r.totalAmount, 0);
    const totalVal = rows.reduce((s, r) => s + r.totalPrice, 0);
    const topFive = rows.filter((r) => r.totalPrice > 0).slice(0, 5);

    return {
      sortedRows: rows,
      daysArray: daysArr,
      grandTotalLitres: totalLitres,
      grandTotalValue: totalVal,
      top5: topFive,
    };
  }, [currentMonth, customers, dailyFinance]);

  const monthShort = format(currentMonth, 'MMM yyyy');
  const monthFull = format(currentMonth, 'MMMM yyyy');

  const shiftMonth = (delta: number) => {
    const next = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + delta, 1);
    setCurrentMonth(next);
  };

  const getExportData = () =>
    sortedRows.map((row) => {
      const cols: (string | number)[] = [row.fullName];
      daysArray.forEach((day) => {
        cols.push(row.dailyAmounts[day] ? row.dailyAmounts[day].toFixed(1) : '-');
      });
      cols.push(row.totalAmount.toFixed(1));
      cols.push(`₹${formatINNumber(row.price || 0, 2)}`);
      cols.push(`₹${formatINNumber(row.totalPrice, 2)}`);
      return cols;
    });

  const handleExportPdf = async () => {
    const headers = ['Customer', ...daysArray.map(String), 'Litres', 'Price (₹)', 'Total (₹)'];
    await exportToPdf(`Monthly Milk Intake - ${monthFull}`, headers, getExportData());
  };

  const handleExportExcel = async () => {
    const headers = [
      'Customer',
      ...daysArray.map(String),
      'Total Litres',
      'Price/Ltr (₹)',
      'Total (₹)',
    ];
    await exportToExcel(`Monthly Milk Intake - ${monthFull}`, headers, getExportData());
  };

  const top5BarColors = ['bg-forest', 'bg-clover', 'bg-butter', 'bg-forest/70', 'bg-clover/65'];

  return (
    <>
      <PageShell bottomSpace="none">
        <PageHeader
          eyebrow="MILK INTAKE"
          title="Monthly data sheet"
          onBack={onBack}
          trailing={
            <Chip onClick={() => setMonthSheetOpen(true)} aria-label="Choose billing month">
              <Calendar size={14} strokeWidth={2.3} className="text-forest" />
              <span className="tabular-nums">{monthShort}</span>
            </Chip>
          }
        />

        <div className="space-y-4">
          {/* 2 Summary Cards: Total milk (forest) & Total value (sage) */}
          <div className="grid grid-cols-2 gap-3">
            <BentoCard variant="forest" radius={24} delay={0.04} className="p-4 min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-mint-text">
                Total milk
              </p>
              <div className="font-serif text-[22px] min-[375px]:text-[28px] font-bold tracking-[-0.025em] text-white leading-tight mt-1 truncate">
                <AnimatedNumber value={grandTotalLitres} decimals={1} />
                <span className="text-[14px] min-[375px]:text-[16px] font-medium text-mint-text ml-1">L</span>
              </div>
              <p className="text-[11px] font-semibold text-mint-text/90 mt-1">{monthShort}</p>
            </BentoCard>

            <BentoCard variant="sage" radius={24} delay={0.1} className="p-4 min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">
                Total value
              </p>
              <div className="font-serif text-[22px] min-[375px]:text-[28px] font-bold tracking-[-0.025em] text-forest leading-tight mt-1 truncate">
                <AnimatedNumber value={grandTotalValue} decimals={0} prefix="₹" />
              </div>
              <p className="text-[11px] font-semibold text-muted mt-1">
                {sortedRows.length} {sortedRows.length === 1 ? 'customer' : 'customers'}
              </p>
            </BentoCard>
          </div>

          {/* Customer Breakdown Table Card */}
          {sortedRows.length === 0 ? (
            <EmptyState
              icon={<Users size={24} strokeWidth={2.2} />}
              title="No billing records"
              description={`No confirmed customer deliveries recorded for ${monthFull}.`}
            />
          ) : (
            <BentoCard variant="white" radius={24} delay={0.16} className="overflow-hidden">
              <div className="px-4 py-3.5 border-b border-line flex items-center justify-between">
                <h2 className="font-serif text-[18px] font-bold text-ink tracking-[-0.02em]">
                  Customer breakdown
                </h2>
                <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted">
                  By total
                </span>
              </div>

              <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-canvas border-b border-line">
                    <tr className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted">
                      <th className="py-3 pl-4 pr-2">Customer</th>
                      <th className="py-3 px-2 text-right whitespace-nowrap">Litres</th>
                      <th className="py-3 px-2 text-right whitespace-nowrap">Price</th>
                      <th className="py-3 pl-2 pr-4 text-right whitespace-nowrap">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {sortedRows.map((row) => (
                      <tr key={row.id} className="hover:bg-canvas/50 transition-colors">
                        <td className="py-3.5 pl-4 pr-2 text-[14px] font-bold text-ink max-w-[110px] min-[375px]:max-w-[150px] truncate">
                          {row.fullName}
                        </td>
                        <td className="py-3.5 px-2 text-right text-[13px] font-bold text-ink tabular-nums whitespace-nowrap">
                          {formatINNumber(row.totalAmount, 1)} L
                        </td>
                        <td className="py-3.5 px-2 text-right text-[13px] font-semibold text-muted tabular-nums whitespace-nowrap">
                          {formatINR(row.price || 0, 0)}
                        </td>
                        <td className="py-3.5 pl-2 pr-4 text-right font-serif text-[15px] font-bold text-forest tabular-nums whitespace-nowrap">
                          {formatINR(row.totalPrice, 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </BentoCard>
          )}

          {/* Share of Top 5 Customers */}
          {top5.length > 0 && grandTotalValue > 0 && (
            <BentoCard variant="white" radius={24} delay={0.22} className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">
                  Share of top {top5.length} customers
                </h2>
                <span className="text-[12px] font-extrabold text-forest tabular-nums">
                  {Math.round(
                    (top5.reduce((s, c) => s + c.totalPrice, 0) / grandTotalValue) * 100
                  )}
                  % of total
                </span>
              </div>

              <div className="h-3 w-full rounded-full bg-canvas overflow-hidden flex gap-0.5">
                {top5.map((cust, idx) => {
                  const pct = (cust.totalPrice / grandTotalValue) * 100;
                  return (
                    <motion.div
                      key={cust.id}
                      initial={reduced ? { scaleX: 1 } : { scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={
                        reduced
                          ? { duration: 0 }
                          : { duration: 0.55, ease, delay: 0.24 + idx * 0.08 }
                      }
                      style={{ width: `${Math.max(4, pct)}%`, transformOrigin: 'left' }}
                      className={`h-full first:rounded-l-full last:rounded-r-full ${
                        top5BarColors[idx % top5BarColors.length]
                      }`}
                    />
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-[12px] font-semibold text-muted">
                {top5.map((cust, idx) => (
                  <span key={cust.id} className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className={`w-2 h-2 rounded-full ${
                        top5BarColors[idx % top5BarColors.length]
                      }`}
                    />
                    <span className="text-ink font-bold">{cust.firstName}</span>
                    <span className="tabular-nums">
                      {Math.round((cust.totalPrice / grandTotalValue) * 100)}%
                    </span>
                  </span>
                ))}
              </div>
            </BentoCard>
          )}

          {/* Export Buttons */}
          {sortedRows.length > 0 && (
            <ExportButtons onExportPdf={handleExportPdf} onExportExcel={handleExportExcel} />
          )}
        </div>
      </PageShell>

      <BottomSheet
        open={monthSheetOpen}
        onClose={() => setMonthSheetOpen(false)}
        title="Select billing month"
        subtitle="Inspect confirmed deliveries and totals"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 rounded-[20px] bg-canvas border border-line p-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="w-11 h-11 rounded-full bg-surface border border-line text-ink flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft size={18} strokeWidth={2.4} />
            </button>
            <span className="font-serif text-[20px] font-bold text-ink tabular-nums">
              {monthFull}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="w-11 h-11 rounded-full bg-surface border border-line text-ink flex items-center justify-center cursor-pointer"
            >
              <ChevronRight size={18} strokeWidth={2.4} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setMonthSheetOpen(false)}
            className="w-full min-h-[52px] rounded-full bg-forest text-white font-bold text-[14px] shadow-bento-cta cursor-pointer"
          >
            Done
          </button>
        </div>
      </BottomSheet>
    </>
  );
}
