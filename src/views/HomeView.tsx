import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Droplet, Receipt, Users, CalendarCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Route } from '../App';
import { OfflineSyncBadge } from '../components/OfflineSyncBadge';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { ShiftReminderBanner } from '../components/ShiftReminderBanner';
import {
  AnimatedNumber,
  BentoCard,
  PageShell,
  StatCard,
} from '../components/bento';
import { ease } from '../lib/motion';
import { cn, toISODateLocal } from '../lib/utils';

interface HomeViewProps {
  onNavigate: (route: Route) => void;
  onSelectShift?: (shift: 'Morning' | 'Evening') => void;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'GOOD MORNING';
  if (hour >= 12 && hour < 17) return 'GOOD AFTERNOON';
  if (hour >= 17 && hour < 21) return 'GOOD EVENING';
  return 'GOOD NIGHT';
}

export default function HomeView({ onNavigate, onSelectShift }: HomeViewProps) {
  const { user, milkInward, expenses, customers, dailyFinance } = useApp();
  const reduced = useReducedMotion() ?? false;

  const firstName = useMemo(() => {
    const raw = (user?.name || 'Farmer').trim();
    return raw.split(/\s+/)[0] || 'Farmer';
  }, [user?.name]);

  const stats = useMemo(() => {
    const now = new Date();
    const todayStr = toISODateLocal(now);

    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = toISODateLocal(yesterday);

    const customerPriceMap = new Map<string, number>(
      customers.map((c) => [c.id, Number(c.price) || 0])
    );

    const calcDayLitres = (iso: string) => {
      const inwardL = milkInward
        .filter((m) => m.date === iso)
        .reduce((sum, m) => sum + (Number(m.litres) || 0), 0);
      const financeL = dailyFinance
        .filter((f) => f.date === iso && f.confirmed)
        .reduce((sum, f) => sum + (Number(f.amount) || 0), 0);
      return inwardL + financeL;
    };

    const totalMilkToday = calcDayLitres(todayStr);
    const totalMilkYesterday = calcDayLitres(yesterdayStr);

    const deltaPct =
      totalMilkYesterday > 0
        ? ((totalMilkToday - totalMilkYesterday) / totalMilkYesterday) * 100
        : null;

    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now);
      d.setDate(d.getDate() - (6 - i));
      const iso = toISODateLocal(d);
      return {
        iso,
        label: d.toLocaleDateString('en-IN', { weekday: 'narrow' }),
        litres: calcDayLitres(iso),
        isToday: i === 6,
      };
    });

    const maxBarLitres = Math.max(...last7Days.map((d) => d.litres), 0);

    const inwardRevenueToday = milkInward
      .filter((m) => m.date === todayStr)
      .reduce((sum, m) => sum + (Number(m.totalAmount) || 0), 0);

    const customerRevenueToday = dailyFinance
      .filter((f) => f.date === todayStr && f.confirmed)
      .reduce((sum, f) => sum + (Number(f.amount) || 0) * (customerPriceMap.get(f.customerId) ?? 0), 0);

    const revenueToday = inwardRevenueToday + customerRevenueToday;

    const todayExpenses = expenses
      .filter((e) => e.date === todayStr)
      .reduce((sum, e) => sum + (Number(e.price) || 0), 0);

    const fatEntries = milkInward.filter((m) => (Number(m.fat) || 0) > 0);
    const avgFat =
      fatEntries.length > 0
        ? fatEntries.reduce((sum, m) => sum + (Number(m.fat) || 0), 0) / fatEntries.length
        : 0;

    return {
      totalMilkToday,
      deltaPct,
      last7Days,
      maxBarLitres,
      revenueToday,
      todayExpenses,
      avgFat,
    };
  }, [milkInward, dailyFinance, expenses, customers]);

  return (
    <PageShell
      bottomSpace="nav"
      decor={
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-[90px] -right-[85px] w-[300px] h-[300px] rounded-full bg-sage"
        />
      }
    >
      <div className="space-y-4">
        {/* Greeting Row */}
        <header className="flex items-start justify-between gap-3 pt-1">
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted">
              {getGreeting()}
            </p>
            <h1 className="font-serif text-[32px] font-bold leading-[1.12] tracking-[-0.025em] text-ink truncate mt-0.5">
              {firstName}
            </h1>
            <p className="text-[13px] font-semibold text-muted truncate mt-0.5">
              {user?.farmName || 'DairyFlow Farm'}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2 shrink-0">
            <OfflineSyncBadge />
            <PWAInstallButton />
          </div>
        </header>

        {/* Main 2-Column Bento Grid */}
        <section aria-label="Today's summary" className="grid grid-cols-2 gap-3">
          {/* Tall Forest Card: Today's Milk */}
          <BentoCard
            variant="forest"
            radius={28}
            delay={0.04}
            interactive
            onClick={() => onNavigate('inward')}
            aria-label="Today's milk summary, tap to log milk inward"
            className="row-span-2 p-4 flex flex-col justify-between min-h-[234px]"
          >
            <div>
              <div className="w-10 h-10 rounded-[14px] bg-white/12 text-mint-text flex items-center justify-center mb-3">
                <Droplet size={20} strokeWidth={2.3} />
              </div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-mint-text">
                Today&apos;s milk
              </p>
              <div className="font-serif text-[26px] min-[375px]:text-[32px] font-bold tracking-[-0.03em] text-white leading-[1.08] mt-1">
                <AnimatedNumber value={stats.totalMilkToday} decimals={1} />
                <span className="text-[16px] min-[375px]:text-[18px] font-medium text-mint-text ml-1">L</span>
              </div>
              {stats.deltaPct !== null && (
                <p className="text-[11px] font-bold text-mint-text mt-1.5 tabular-nums">
                  {stats.deltaPct >= 0 ? '+' : ''}
                  {stats.deltaPct.toFixed(1)}% vs yesterday
                </p>
              )}
            </div>

            {/* 7-Bar Mini Chart */}
            <div className="pt-4">
              <div
                aria-label="Last 7 days milk volume"
                className="h-12 flex items-end justify-between gap-1.5"
              >
                {stats.last7Days.map((day, idx) => {
                  const hasData = stats.maxBarLitres > 0;
                  const heightPct = hasData
                    ? Math.max(16, Math.round((day.litres / stats.maxBarLitres) * 100))
                    : 14;
                  return (
                    <div
                      key={day.iso}
                      className="flex-1 h-full flex flex-col items-center justify-end gap-1"
                    >
                      <motion.div
                        initial={reduced ? { scaleY: 1 } : { scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={
                          reduced
                            ? { duration: 0 }
                            : { duration: 0.45, ease, delay: 0.16 + idx * 0.06 }
                        }
                        style={{
                          height: `${heightPct}%`,
                          transformOrigin: 'bottom',
                        }}
                        className={cn(
                          'w-full rounded-full',
                          !hasData
                            ? 'bg-white/15'
                            : day.isToday
                            ? 'bg-butter'
                            : 'bg-white/30'
                        )}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </BentoCard>

          {/* Stacked Right Top: Income */}
          <BentoCard
            variant="white"
            radius={24}
            delay={0.1}
            interactive
            onClick={() => onNavigate('finance')}
            aria-label="Today's income, tap to view daily finance"
            className="p-4 flex flex-col justify-between min-h-[111px]"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">
                Income
              </p>
              <span className="w-8 h-8 rounded-[11px] bg-sage text-forest font-serif font-bold text-[16px] flex items-center justify-center shrink-0">
                ₹
              </span>
            </div>
            <div className="font-serif text-[19px] min-[375px]:text-[23px] font-bold tracking-[-0.025em] text-ink leading-tight mt-2 truncate">
              <AnimatedNumber value={stats.revenueToday} decimals={0} prefix="₹" />
            </div>
          </BentoCard>

          {/* Stacked Right Bottom: Expenses */}
          <BentoCard
            variant="white"
            radius={24}
            delay={0.16}
            interactive
            onClick={() => onNavigate('expenses')}
            aria-label="Today's expenses, tap to view farm expenses"
            className="p-4 flex flex-col justify-between min-h-[111px]"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted">
                Expenses
              </p>
              <span className="w-8 h-8 rounded-[11px] bg-clay-soft text-clay flex items-center justify-center shrink-0">
                <Receipt size={16} strokeWidth={2.3} />
              </span>
            </div>
            <div className="font-serif text-[19px] min-[375px]:text-[23px] font-bold tracking-[-0.025em] text-clay leading-tight mt-2 truncate">
              <AnimatedNumber value={stats.todayExpenses} decimals={0} prefix="₹" />
            </div>
          </BentoCard>
        </section>

        {/* Short Horizontal Cards: Customers & Avg. fat */}
        <section aria-label="Farm metrics" className="grid grid-cols-2 gap-3">
          <StatCard
            icon={<Users size={18} strokeWidth={2.3} />}
            iconBg="sage"
            label="Customers"
            value={<AnimatedNumber value={customers.length} decimals={0} />}
            delay={0.2}
          />
          <StatCard
            icon={<Droplet size={18} strokeWidth={2.3} />}
            iconBg="butter"
            label="Avg. fat"
            value={<AnimatedNumber value={stats.avgFat} decimals={1} suffix="%" />}
            delay={0.24}
          />
        </section>

        {/* Shift Reminder Banner */}
        <ShiftReminderBanner
          delay={0.28}
          onSelectShift={(shift) => {
            if (onSelectShift) onSelectShift(shift);
            else onNavigate('inward');
          }}
        />

        {/* Quick Actions Row */}
        <section aria-label="Quick actions" className="space-y-2.5 pt-1">
          <h2 className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-muted px-0.5">
            Quick actions
          </h2>
          <div className="grid grid-cols-3 gap-[10px]">
            <BentoCard
              variant="forest"
              radius={22 as 20}
              delay={0.32}
              interactive
              onClick={() => onNavigate('finance')}
              className="h-[92px] rounded-[22px] p-3.5 flex flex-col justify-between"
            >
              <CalendarCheck size={20} strokeWidth={2.3} className="text-mint-text" />
              <span className="text-[13px] font-extrabold text-white leading-tight">
                Daily finance
              </span>
            </BentoCard>

            <BentoCard
              variant="forest"
              radius={20}
              delay={0.36}
              interactive
              onClick={() => onNavigate('inward')}
              className="h-[92px] rounded-[22px] bg-clover border-clover p-3.5 flex flex-col justify-between"
            >
              <Droplet size={20} strokeWidth={2.3} className="text-white" />
              <span className="text-[13px] font-extrabold text-white leading-tight">
                Milk inward
              </span>
            </BentoCard>

            <BentoCard
              variant="white"
              radius={20}
              delay={0.4}
              interactive
              onClick={() => onNavigate('expenses')}
              className="h-[92px] rounded-[22px] p-3.5 flex flex-col justify-between"
            >
              <Receipt size={20} strokeWidth={2.3} className="text-clay" />
              <span className="text-[13px] font-extrabold text-ink leading-tight">
                Expenses
              </span>
            </BentoCard>
          </div>
        </section>
      </div>
    </PageShell>
  );
}
