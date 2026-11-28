import React, { Component, Suspense, lazy, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AppProvider, useApp } from './context/AppContext';
import { ToastProvider } from './context/ToastContext';
import HomeView from './views/HomeView';
import AuthView from './views/AuthView';
import { BottomNav, BottomNavRoute, Skeleton } from './components/bento';
import { ease } from './lib/motion';

// Lazy-loaded secondary routes (prefetched during browser idle time for zero-latency navigation)
const loadDailyFinance = () => import('./views/DailyFinanceView');
const loadMilkInward = () => import('./views/MilkInwardView');
const loadFarmExpenses = () => import('./views/FarmExpensesView');
const loadReports = () => import('./views/ReportsView');
const loadMonthlyFinanceReport = () => import('./views/MonthlyFinanceReportView');
const loadSettings = () => import('./views/SettingsView');

const DailyFinanceView = lazy(loadDailyFinance);
const MilkInwardView = lazy(loadMilkInward);
const FarmExpensesView = lazy(loadFarmExpenses);
const ReportsView = lazy(loadReports);
const MonthlyFinanceReportView = lazy(loadMonthlyFinanceReport);
const SettingsView = lazy(loadSettings);

export type Route =
  | 'home'
  | 'finance'
  | 'inward'
  | 'expenses'
  | 'reports'
  | 'monthlyFinanceReport'
  | 'settings';

const BOTTOM_NAV_ROUTES: BottomNavRoute[] = ['home', 'reports', 'settings'];

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('[DairyFlow ErrorBoundary]', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] w-full bg-canvas flex items-center justify-center p-6">
          <div className="w-full max-w-sm rounded-[28px] bg-surface border border-line p-6 text-center space-y-4">
            <h1 className="font-serif text-[24px] font-bold text-ink">Something went wrong</h1>
            <p className="text-[13px] font-medium text-muted leading-relaxed">
              Your local farm records are safely stored. Reload DairyFlow to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[52px] rounded-full bg-forest text-white font-bold text-[14px] shadow-bento-cta cursor-pointer"
            >
              Reload DairyFlow
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const LoadingSkeleton = () => (
  <div className="min-h-[100dvh] w-full bg-canvas">
    <div className="mx-auto max-w-md px-4 min-[375px]:px-6 pt-safe pb-12 space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-24 rounded-full" />
          <Skeleton className="h-8 w-36 rounded-[14px]" />
        </div>
        <Skeleton className="h-11 w-24 rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-[228px] row-span-2 rounded-[28px]" />
        <Skeleton className="h-[108px] rounded-[24px]" />
        <Skeleton className="h-[108px] rounded-[24px]" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-[76px] rounded-[24px]" />
        <Skeleton className="h-[76px] rounded-[24px]" />
      </div>
      <Skeleton className="h-[76px] rounded-[24px]" />
    </div>
  </div>
);

const RouteFallback = () => (
  <div className="h-full w-full bg-canvas">
    <div className="mx-auto max-w-md px-4 min-[375px]:px-6 pt-safe space-y-4">
      <Skeleton className="h-11 w-48 rounded-full" />
      <Skeleton className="h-36 w-full rounded-[28px]" />
      <Skeleton className="h-24 w-full rounded-[24px]" />
      <Skeleton className="h-24 w-full rounded-[24px]" />
    </div>
  </div>
);

const AppContent = () => {
  const { user, isLoading } = useApp();
  const reduced = useReducedMotion() ?? false;
  const [currentRoute, setCurrentRoute] = useState<Route>('home');
  const [preferredInwardShift, setPreferredInwardShift] = useState<'Morning' | 'Evening' | undefined>(
    undefined
  );

  // Idle-prefetch secondary views right after sign-in so route switches have zero network lag
  useEffect(() => {
    if (!user || typeof window === 'undefined') return;
    const prefetchAll = () => {
      void loadDailyFinance();
      void loadMilkInward();
      void loadFarmExpenses();
      void loadReports();
      void loadMonthlyFinanceReport();
      void loadSettings();
    };
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(prefetchAll);
      return () => {
        if (typeof win.cancelIdleCallback === 'function') {
          win.cancelIdleCallback(id);
        }
      };
    }
    const timer = globalThis.setTimeout(prefetchAll, 500);
    return () => globalThis.clearTimeout(timer);
  }, [user]);

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (!user) {
    return <AuthView />;
  }

  const handleNavigate = (route: Route, shift?: 'Morning' | 'Evening') => {
    if (route === 'inward') {
      setPreferredInwardShift(shift);
    }
    setCurrentRoute(route);
  };

  const renderView = () => {
    switch (currentRoute) {
      case 'home':
        return (
          <HomeView
            onNavigate={(route) => handleNavigate(route)}
            onSelectShift={(shift) => handleNavigate('inward', shift)}
          />
        );
      case 'finance':
        return (
          <DailyFinanceView
            onBack={() => handleNavigate('home')}
            onNavigateToReports={() => handleNavigate('monthlyFinanceReport')}
          />
        );
      case 'inward':
        return (
          <MilkInwardView
            onBack={() => handleNavigate('home')}
            onOpenSettings={() => handleNavigate('settings')}
            initialShift={preferredInwardShift}
          />
        );
      case 'expenses':
        return <FarmExpensesView onBack={() => handleNavigate('home')} />;
      case 'reports':
        return (
          <ReportsView
            onBack={() => handleNavigate('home')}
            onNavigate={(route) => handleNavigate(route)}
          />
        );
      case 'monthlyFinanceReport':
        return <MonthlyFinanceReportView onBack={() => handleNavigate('finance')} />;
      case 'settings':
        return <SettingsView onBack={() => handleNavigate('home')} />;
      default:
        return (
          <HomeView
            onNavigate={(route) => handleNavigate(route)}
            onSelectShift={(shift) => handleNavigate('inward', shift)}
          />
        );
    }
  };

  const showBottomNav = BOTTOM_NAV_ROUTES.includes(currentRoute as BottomNavRoute);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-canvas text-ink font-sans flex flex-col">
      <main className="relative flex-1 min-h-0 w-full overflow-hidden">
        <Suspense fallback={<RouteFallback />}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentRoute}
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={reduced ? { duration: 0 } : { duration: 0.22, ease }}
              className="absolute inset-0 w-full h-full flex flex-col min-h-0"
            >
              {renderView()}
            </motion.div>
          </AnimatePresence>
        </Suspense>
      </main>

      {showBottomNav && (
        <BottomNav
          activeRoute={currentRoute as BottomNavRoute}
          onNavigate={(route) => handleNavigate(route)}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <ToastProvider>
          <AppContent />
        </ToastProvider>
      </AppProvider>
    </AppErrorBoundary>
  );
}
