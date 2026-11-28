import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import {
  ChevronLeft,
  Home,
  LineChart,
  Minus,
  Plus,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { cn, formatINNumber } from '../../lib/utils';
import { ease, lift, rise, springSnappy, springSoft } from '../../lib/motion';
import ScrollAreaWithGradients from '../ScrollAreaWithGradients';

/* ==========================================================================
   PageShell — Centered mobile column (or wide 2-col for Reports on md+)
   ========================================================================== */
interface PageShellProps {
  children: React.ReactNode;
  wide?: boolean;
  bottomSpace?: 'nav' | 'sticky' | 'none';
  className?: string;
  decor?: React.ReactNode;
}

export function PageShell({
  children,
  wide = false,
  bottomSpace = 'none',
  className,
  decor,
}: PageShellProps) {
  return (
    <ScrollAreaWithGradients containerClassName="h-full w-full bg-canvas">
      <div className="relative min-h-full w-full overflow-x-hidden">
        {decor}
        <div
          className={cn(
            'relative z-10 mx-auto w-full px-4 min-[375px]:px-6 pt-safe',
            wide ? 'max-w-md md:max-w-4xl' : 'max-w-md',
            bottomSpace === 'nav' && 'pb-32',
            bottomSpace === 'sticky' && 'pb-32',
            bottomSpace === 'none' && 'pb-10',
            className
          )}
        >
          {children}
        </div>
      </div>
    </ScrollAreaWithGradients>
  );
}

/* ==========================================================================
   PageHeader — Circular 44px back button + eyebrow + Fraunces title + trailing
   ========================================================================== */
interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  trailing?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  onBack,
  backLabel = 'Go back',
  trailing,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn('flex items-start justify-between gap-3 mb-5', className)}>
      <div className="flex items-start gap-3 min-w-0">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={backLabel}
            className="w-11 h-11 rounded-full bg-surface border border-line text-ink flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform mt-0.5"
          >
            <ChevronLeft size={20} strokeWidth={2.4} />
          </button>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted leading-tight mb-0.5">
              {eyebrow}
            </p>
          )}
          <h1 className="font-serif text-[26px] leading-[1.15] font-bold tracking-[-0.025em] text-ink truncate">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[13px] font-medium text-muted mt-0.5 leading-snug">{subtitle}</p>
          )}
        </div>
      </div>
      {trailing && <div className="shrink-0 mt-0.5">{trailing}</div>}
    </header>
  );
}

/* ==========================================================================
   BentoCard — forest | white | butter | sage | clay
   ========================================================================== */
export type BentoVariant = 'forest' | 'white' | 'butter' | 'sage' | 'clay';

interface BentoCardProps {
  children: React.ReactNode;
  variant?: BentoVariant;
  radius?: 20 | 24 | 28;
  delay?: number;
  interactive?: boolean;
  onClick?: () => void;
  className?: string;
  asButton?: boolean;
  type?: 'button' | 'submit';
  'aria-label'?: string;
}

const variantClasses: Record<BentoVariant, string> = {
  forest: 'bg-forest text-white border border-forest',
  white: 'bg-surface text-ink border border-line',
  butter: 'bg-butter-soft text-butter-ink border border-butter/30',
  sage: 'bg-sage text-ink border border-sage',
  clay: 'bg-clay text-white border border-clay',
};

const radiusClasses: Record<20 | 24 | 28, string> = {
  20: 'rounded-[20px]',
  24: 'rounded-[24px]',
  28: 'rounded-[28px]',
};

export function BentoCard({
  children,
  variant = 'white',
  radius = 24,
  delay = 0,
  interactive = false,
  onClick,
  className,
  asButton = false,
  type = 'button',
  'aria-label': ariaLabel,
}: BentoCardProps) {
  const reduced = useReducedMotion() ?? false;
  const riseProps = rise(delay, reduced);
  const liftProps = interactive ? lift(reduced) : {};

  const classes = cn(
    variantClasses[variant],
    radiusClasses[radius],
    interactive && 'cursor-pointer hover:shadow-bento-lift transition-shadow text-left',
    className
  );

  if (asButton || onClick) {
    return (
      <motion.button
        type={type}
        onClick={onClick}
        aria-label={ariaLabel}
        {...riseProps}
        {...liftProps}
        className={classes}
      >
        {children}
      </motion.button>
    );
  }

  return (
    <motion.div {...riseProps} {...liftProps} className={classes}>
      {children}
    </motion.div>
  );
}

/* ==========================================================================
   StatCard — Compact icon tile + micro label + value + optional delta
   ========================================================================== */
interface StatCardProps {
  icon: React.ReactNode;
  iconBg?: 'sage' | 'butter' | 'clay';
  label: string;
  value: React.ReactNode;
  delta?: string;
  delay?: number;
  className?: string;
}

export function StatCard({
  icon,
  iconBg = 'sage',
  label,
  value,
  delta,
  delay = 0,
  className,
}: StatCardProps) {
  const tileBg =
    iconBg === 'butter'
      ? 'bg-butter-soft text-butter-ink'
      : iconBg === 'clay'
      ? 'bg-clay-soft text-clay'
      : 'bg-sage text-forest';

  return (
    <BentoCard variant="white" radius={24} delay={delay} className={cn('p-4 flex items-center gap-3', className)}>
      <div className={cn('w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0', tileBg)}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted truncate">
          {label}
        </p>
        <div className="font-serif text-[20px] font-bold tracking-[-0.02em] text-ink tabular-nums leading-tight mt-0.5 truncate">
          {value}
        </div>
        {delta && <p className="text-[11px] font-semibold text-muted mt-0.5 truncate">{delta}</p>}
      </div>
    </BentoCard>
  );
}

/* ==========================================================================
   BottomNav — Floating 68px pill, 3 tabs, layoutId active pill
   ========================================================================== */
export type BottomNavRoute = 'home' | 'reports' | 'settings';

interface BottomNavProps {
  activeRoute: BottomNavRoute;
  onNavigate: (route: BottomNavRoute) => void;
}

const NAV_TABS: Array<{
  id: BottomNavRoute;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'reports', label: 'Reports', icon: LineChart },
  { id: 'settings', label: 'Settings', icon: SlidersHorizontal },
];

export function BottomNav({ activeRoute, onNavigate }: BottomNavProps) {
  const reduced = useReducedMotion() ?? false;

  return (
    <motion.nav
      aria-label="Primary navigation"
      initial={reduced ? false : { y: 36, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={reduced ? { duration: 0 } : springSoft}
      className="fixed left-1/2 -translate-x-1/2 bottom-nav-offset z-40 w-[calc(100%-32px)] min-[375px]:w-[calc(100%-48px)] max-w-[342px]"
    >
      <div className="h-[68px] rounded-full bg-surface border border-line shadow-bento-nav px-2.5 flex items-center justify-between gap-1">
        {NAV_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeRoute === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              aria-label={tab.label}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'relative flex-1 h-[50px] rounded-full flex items-center justify-center gap-2 px-3 cursor-pointer transition-colors whitespace-nowrap',
                isActive ? 'text-white' : 'text-muted hover:text-ink'
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="activeTabPill"
                  transition={reduced ? { duration: 0 } : springSnappy}
                  className="absolute inset-0 rounded-full bg-forest -z-0"
                />
              )}
              <span className="relative z-10 flex items-center justify-center gap-2">
                <Icon size={19} strokeWidth={2.3} />
                <span className={cn('text-[13px] font-bold', !isActive && 'hidden sm:inline')}>
                  {tab.label}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </motion.nav>
  );
}

/* ==========================================================================
   SegmentedControl & Chip
   ========================================================================== */
interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: Array<SegmentedOption<T>>;
  className?: string;
  idPrefix?: string;
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  className,
  idPrefix = 'seg',
}: SegmentedControlProps<T>) {
  const reduced = useReducedMotion() ?? false;

  return (
    <div
      role="tablist"
      className={cn(
        'w-full p-1 rounded-full bg-surface border border-line grid gap-1',
        options.length === 2 ? 'grid-cols-2' : 'grid-cols-3',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative min-h-[44px] rounded-full text-[13px] font-bold transition-colors cursor-pointer px-3',
              active ? 'text-white' : 'text-muted hover:text-ink'
            )}
          >
            {active && (
              <motion.span
                layoutId={`${idPrefix}-pill`}
                transition={reduced ? { duration: 0 } : springSnappy}
                className="absolute inset-0 rounded-full bg-forest"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface ChipProps {
  children: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
  className?: string;
  type?: 'button' | 'submit';
  'aria-label'?: string;
}

export function Chip({
  children,
  active = false,
  onClick,
  className,
  type = 'button',
  'aria-label': ariaLabel,
}: ChipProps) {
  return (
    <button
      type={type}
      onClick={onClick}
      aria-pressed={active}
      aria-label={ariaLabel}
      className={cn(
        'min-h-[44px] px-4 rounded-full text-[13px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors active:scale-[0.97] cursor-pointer whitespace-nowrap shrink-0',
        active
          ? 'bg-forest text-white border border-forest'
          : 'bg-surface text-ink border border-line hover:bg-canvas',
        className
      )}
    >
      {children}
    </button>
  );
}

/* ==========================================================================
   Stepper — − / value / + in cream rail, 44px touch targets, long-press repeat
   ========================================================================== */
interface StepperProps {
  value: number;
  onChange: (next: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  label?: string;
}

export function Stepper({
  value,
  onChange,
  step = 0.5,
  min = 0,
  max = 999,
  unit = 'L',
  label = 'Quantity',
}: StepperProps) {
  const reduced = useReducedMotion() ?? false;
  const [direction, setDirection] = useState<1 | -1>(1);
  const timerRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  const stopRepeat = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  useEffect(() => stopRepeat, []);

  const applyDelta = (dir: 1 | -1) => {
    setDirection(dir);
    const next = Math.round((valueRef.current + dir * step) * 100) / 100;
    const clamped = Math.max(min, Math.min(max, next));
    if (clamped !== valueRef.current) {
      onChange(clamped);
    }
  };

  const startRepeat = (dir: 1 | -1) => {
    stopRepeat();
    applyDelta(dir);
    timerRef.current = window.setTimeout(() => {
      intervalRef.current = window.setInterval(() => {
        applyDelta(dir);
      }, 110);
    }, 360);
  };

  const formatted = Number.isInteger(value) ? value.toString() : value.toFixed(1);

  return (
    <div className="inline-flex items-center rounded-full bg-canvas border border-line h-11 px-0.5 select-none">
      <button
        type="button"
        aria-label={`Decrease ${label}`}
        disabled={value <= min}
        onPointerDown={(e) => {
          e.preventDefault();
          startRepeat(-1);
        }}
        onPointerUp={stopRepeat}
        onPointerLeave={stopRepeat}
        onPointerCancel={stopRepeat}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            applyDelta(-1);
          }
        }}
        className="w-11 h-11 flex items-center justify-center cursor-pointer disabled:opacity-35"
      >
        <span className="w-8 h-8 rounded-full bg-surface border border-line flex items-center justify-center text-ink active:scale-95 transition-transform">
          <Minus size={14} strokeWidth={2.5} />
        </span>
      </button>

      <div className="min-w-[46px] text-center overflow-hidden px-1">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={formatted}
            initial={reduced ? false : { opacity: 0, y: direction * 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: direction * -4 }}
            transition={{ duration: 0.16, ease }}
            className="inline-block text-[14px] font-extrabold text-ink tabular-nums"
          >
            {formatted}
            <span className="text-[11px] font-bold text-muted ml-0.5">{unit}</span>
          </motion.span>
        </AnimatePresence>
      </div>

      <button
        type="button"
        aria-label={`Increase ${label}`}
        disabled={value >= max}
        onPointerDown={(e) => {
          e.preventDefault();
          startRepeat(1);
        }}
        onPointerUp={stopRepeat}
        onPointerLeave={stopRepeat}
        onPointerCancel={stopRepeat}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            applyDelta(1);
          }
        }}
        className="w-11 h-11 flex items-center justify-center cursor-pointer disabled:opacity-35"
      >
        <span className="w-8 h-8 rounded-full bg-surface border border-line flex items-center justify-center text-ink active:scale-95 transition-transform">
          <Plus size={14} strokeWidth={2.5} />
        </span>
      </button>
    </div>
  );
}

/* ==========================================================================
   Field — Uppercase 11px label + 52px input (16px font) + clay error text
   ========================================================================== */
interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  wrapperClassName?: string;
}

export function Field({
  label,
  error,
  leading,
  trailing,
  wrapperClassName,
  className,
  id,
  ...inputProps
}: FieldProps) {
  const autoId = React.useId();
  const inputId = id || autoId;

  return (
    <div className={cn('space-y-1.5', wrapperClassName)}>
      <label
        htmlFor={inputId}
        className="block text-[11px] font-extrabold uppercase tracking-[0.09em] text-muted"
      >
        {label}
      </label>
      <div className="relative flex items-center">
        {leading && (
          <span className="absolute left-4 text-muted pointer-events-none flex items-center">
            {leading}
          </span>
        )}
        <input
          id={inputId}
          aria-invalid={!!error}
          className={cn(
            'w-full h-[52px] rounded-[18px] bg-surface border text-[16px] font-bold text-ink placeholder:text-muted/60 placeholder:font-medium tabular-nums bento-input-focus transition-colors',
            error ? 'border-clay' : 'border-line',
            leading ? 'pl-11' : 'px-4',
            trailing ? 'pr-12' : 'pr-4',
            className
          )}
          {...inputProps}
        />
        {trailing && <div className="absolute right-2 flex items-center">{trailing}</div>}
      </div>
      {error && (
        <p role="alert" className="text-[12px] font-semibold text-clay leading-snug">
          {error}
        </p>
      )}
    </div>
  );
}

/* ==========================================================================
   ListRow — Standard white row 56-68px tall
   ========================================================================== */
interface ListRowProps {
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

export function ListRow({
  leading,
  title,
  subtitle,
  trailing,
  onClick,
  className,
}: ListRowProps) {
  const content = (
    <>
      {leading && <div className="shrink-0">{leading}</div>}
      <div className="min-w-0 flex-1 text-left">
        <div className="text-[15px] font-bold text-ink truncate leading-snug">{title}</div>
        {subtitle && (
          <div className="text-[12px] font-medium text-muted truncate mt-0.5 leading-snug">
            {subtitle}
          </div>
        )}
      </div>
      {trailing && <div className="shrink-0 flex items-center gap-2">{trailing}</div>}
    </>
  );

  const base = cn(
    'w-full min-h-[60px] rounded-[20px] bg-surface border border-line px-4 py-3 flex items-center gap-3',
    onClick && 'cursor-pointer hover:bg-canvas/60 active:scale-[0.99] transition-all',
    className
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={base}>
        {content}
      </button>
    );
  }

  return <div className={base}>{content}</div>;
}

/* ==========================================================================
   Switch — 52x30 track, 24px knob, spring motion, role="switch"
   ========================================================================== */
interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}

export function Switch({ checked, onChange, label }: SwitchProps) {
  const reduced = useReducedMotion() ?? false;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="min-w-[52px] min-h-[44px] flex items-center justify-center cursor-pointer shrink-0"
    >
      <span
        className={cn(
          'relative inline-flex h-[30px] w-[52px] items-center rounded-full p-[3px] transition-colors duration-200',
          checked ? 'bg-clover' : 'bg-line'
        )}
      >
        <motion.span
          layout
          transition={reduced ? { duration: 0 } : springSnappy}
          className={cn(
            'block h-[24px] w-[24px] rounded-full bg-white shadow-xs',
            checked ? 'ml-auto' : 'mr-auto'
          )}
        />
      </span>
    </button>
  );
}

/* ==========================================================================
   StickyActionBar — Pinned bottom primary action bar (no glass blur)
   ========================================================================== */
interface StickyActionBarProps {
  children: React.ReactNode;
  wide?: boolean;
  className?: string;
}

export function StickyActionBar({ children, wide = false, className }: StickyActionBarProps) {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none">
      <div
        className={cn(
          'mx-auto px-4 min-[375px]:px-6 pt-3 pb-safe pointer-events-auto bg-canvas/95 border-t border-line/60',
          wide ? 'max-w-md md:max-w-4xl' : 'max-w-md',
          className
        )}
      >
        {children}
      </div>
    </div>
  );
}

/* ==========================================================================
   BottomSheet — Portal-rendered mobile sheet / desktop dialog, Esc to close
   ========================================================================== */
interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  className,
}: BottomSheetProps) {
  const reduced = useReducedMotion() ?? false;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title || 'Dialog'}
        >
          <motion.div
            initial={reduced ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-ink/45"
          />
          <motion.div
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.96 }}
            transition={reduced ? { duration: 0 } : springSoft}
            className={cn(
              'relative z-10 w-full max-w-md bg-surface border border-line rounded-t-[32px] sm:rounded-[28px] p-6 pb-safe max-h-[88dvh] overflow-y-auto shadow-bento-nav',
              className
            )}
          >
            <div className="w-10 h-1 rounded-full bg-line mx-auto mb-4 sm:hidden" />
            {(title || subtitle) && (
              <div className="flex items-start justify-between gap-3 mb-5">
                <div className="min-w-0">
                  {title && (
                    <h2 className="font-serif text-[22px] font-bold tracking-[-0.02em] text-ink leading-tight">
                      {title}
                    </h2>
                  )}
                  {subtitle && (
                    <p className="text-[13px] font-medium text-muted mt-1 leading-snug">
                      {subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close sheet"
                  className="w-11 h-11 -mr-2 -mt-2 rounded-full text-muted hover:text-ink hover:bg-canvas flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X size={20} strokeWidth={2.3} />
                </button>
              </div>
            )}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}

/* ==========================================================================
   ConfirmSheet — Destructive confirmation bottom sheet
   ========================================================================== */
interface ConfirmSheetProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

export function ConfirmSheet({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  destructive = true,
}: ConfirmSheetProps) {
  return (
    <BottomSheet open={open} onClose={onClose} title={title} subtitle={description}>
      <div className="flex gap-3 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 min-h-[52px] rounded-full bg-canvas border border-line text-ink font-bold text-[14px] cursor-pointer active:scale-[0.98] transition-transform"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={cn(
            'flex-1 min-h-[52px] rounded-full font-bold text-[14px] text-white cursor-pointer active:scale-[0.98] transition-transform',
            destructive ? 'bg-clay' : 'bg-forest shadow-bento-cta'
          )}
        >
          {confirmLabel}
        </button>
      </div>
    </BottomSheet>
  );
}

/* ==========================================================================
   AnimatedNumber — 0.9s count-up with Indian grouping & reduced-motion support
   ========================================================================== */
interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  className,
}: AnimatedNumberProps) {
  const reduced = useReducedMotion() ?? false;
  const safeTarget = Number.isFinite(value) ? value : 0;
  const motionVal = useMotionValue(reduced ? safeTarget : 0);
  const [display, setDisplay] = useState<string>(() => formatINNumber(reduced ? safeTarget : 0, decimals));

  useEffect(() => {
    if (reduced) {
      motionVal.set(safeTarget);
      setDisplay(formatINNumber(safeTarget, decimals));
      return;
    }

    const controls = animate(motionVal, safeTarget, {
      duration: 0.9,
      ease,
      onUpdate: (latest) => {
        const nextStr = formatINNumber(latest, decimals);
        setDisplay((prev) => (prev === nextStr ? prev : nextStr));
      },
    });

    return () => controls.stop();
  }, [safeTarget, decimals, reduced, motionVal]);

  return (
    <span className={cn('tabular-nums', className)}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

/* ==========================================================================
   AutoAnimateList — @formkit/auto-animate list container
   ========================================================================== */
interface AutoAnimateListProps {
  children: React.ReactNode;
  className?: string;
}

export function AutoAnimateList({ children, className }: AutoAnimateListProps) {
  const reduced = useReducedMotion() ?? false;
  const [parent, enableAnimations] = useAutoAnimate<HTMLDivElement>({
    duration: 240,
    easing: 'ease-out',
  });

  useEffect(() => {
    enableAnimations(!reduced);
  }, [reduced, enableAnimations]);

  return (
    <div ref={parent} className={className}>
      {children}
    </div>
  );
}

/* ==========================================================================
   EmptyState & Skeleton
   ========================================================================== */
interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'rounded-[24px] bg-surface border border-line p-8 text-center flex flex-col items-center',
        className
      )}
    >
      <div className="w-14 h-14 rounded-[18px] bg-sage text-forest flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="font-serif text-[20px] font-bold text-ink tracking-[-0.02em]">{title}</h3>
      <p className="text-[13px] font-medium text-muted mt-1.5 max-w-[260px] leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 min-h-[48px] px-6 rounded-full bg-forest text-white text-[14px] font-bold shadow-bento-cta cursor-pointer active:scale-[0.98] transition-transform"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('rounded-[24px] bento-skeleton', className)} />;
}
