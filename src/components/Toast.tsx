import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle, CheckCircle2, Droplet, Info, Receipt, X } from 'lucide-react';
import { springSoft } from '../lib/motion';
import { cn } from '../lib/utils';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  type?: ToastType;
  title: string;
  message?: string;
  duration?: number;
  iconType?: 'check' | 'milk' | 'expense' | 'info' | 'error';
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

const SingleToast: React.FC<{ toast: ToastItem; onDismiss: (id: string) => void }> = ({
  toast,
  onDismiss,
}) => {
  const reduced = useReducedMotion() ?? false;
  const duration = toast.duration ?? 3000;

  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), duration);
    return () => window.clearTimeout(timer);
  }, [toast.id, duration, onDismiss]);

  const type = toast.type || 'success';

  const renderIcon = () => {
    if (type === 'error' || toast.iconType === 'error') {
      return <AlertCircle size={18} strokeWidth={2.4} />;
    }
    if (toast.iconType === 'milk') {
      return <Droplet size={18} strokeWidth={2.4} />;
    }
    if (toast.iconType === 'expense') {
      return <Receipt size={18} strokeWidth={2.4} />;
    }
    if (type === 'info' || toast.iconType === 'info') {
      return <Info size={18} strokeWidth={2.4} />;
    }
    return <CheckCircle2 size={18} strokeWidth={2.4} />;
  };

  return (
    <motion.div
      layout={!reduced}
      initial={reduced ? { opacity: 1 } : { opacity: 0, y: -24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -20, scale: 0.96 }}
      transition={reduced ? { duration: 0 } : springSoft}
      drag="y"
      dragConstraints={{ top: -80, bottom: 0 }}
      dragElastic={0.2}
      onDragEnd={(_, info) => {
        if (info.offset.y < -25) onDismiss(toast.id);
      }}
      role="status"
      aria-live="polite"
      className={cn(
        'pointer-events-auto w-full rounded-[22px] p-3.5 pl-4 shadow-bento-nav border flex items-center gap-3',
        type === 'error'
          ? 'bg-clay text-white border-clay'
          : type === 'info'
          ? 'bg-butter-soft text-butter-ink border-butter/40'
          : 'bg-forest text-white border-forest'
      )}
    >
      <div
        className={cn(
          'w-9 h-9 rounded-[14px] flex items-center justify-center shrink-0',
          type === 'error'
            ? 'bg-white/15 text-white'
            : type === 'info'
            ? 'bg-butter text-ink'
            : 'bg-clover text-white'
        )}
      >
        {renderIcon()}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-extrabold leading-tight truncate">{toast.title}</p>
        {toast.message && (
          <p
            className={cn(
              'text-[12px] font-medium mt-0.5 leading-snug line-clamp-2',
              type === 'info' ? 'text-butter-ink/85' : 'text-mint-text'
            )}
          >
            {toast.message}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className={cn(
          'w-10 h-10 -mr-1 rounded-full flex items-center justify-center cursor-pointer shrink-0',
          type === 'info' ? 'text-butter-ink hover:bg-butter/20' : 'text-white/80 hover:bg-white/10'
        )}
      >
        <X size={16} strokeWidth={2.4} />
      </button>
    </motion.div>
  );
};

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  return (
    <div className="fixed top-0 left-1/2 -translate-x-1/2 z-[120] w-full max-w-md px-6 pt-safe pointer-events-none flex flex-col gap-2">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <SingleToast key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </AnimatePresence>
    </div>
  );
};
