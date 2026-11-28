import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Database, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { cn } from '../lib/utils';
import { BottomSheet } from './bento';

interface OfflineSyncBadgeProps {
  className?: string;
}

export const OfflineSyncBadge: React.FC<OfflineSyncBadgeProps> = ({ className }) => {
  const {
    isOnline,
    isSyncing,
    pendingSyncCount,
    lastSyncTimestamp,
    triggerSync,
    milkInward,
    customers,
    expenses,
  } = useApp();
  const [open, setOpen] = useState(false);

  const formattedLastSync = lastSyncTimestamp
    ? new Date(lastSyncTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'Not yet this session';

  const isAttention = !isOnline || pendingSyncCount > 0;
  const label = !isOnline
    ? pendingSyncCount > 0
      ? `Offline · ${pendingSyncCount}`
      : 'Offline'
    : isSyncing
    ? 'Syncing'
    : pendingSyncCount > 0
    ? `${pendingSyncCount} pending`
    : 'Synced';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Sync status: ${label}. Open sync details.`}
        className={cn(
          'min-h-[44px] px-3.5 rounded-full bg-surface border border-line inline-flex items-center gap-2 text-[12px] font-bold text-ink active:scale-[0.97] transition-transform cursor-pointer whitespace-nowrap shrink-0',
          className
        )}
      >
        {isSyncing ? (
          <RefreshCw size={13} strokeWidth={2.4} className="text-clover animate-spin" />
        ) : (
          <span
            aria-hidden="true"
            className={cn(
              'w-2.5 h-2.5 rounded-full shrink-0',
              isAttention ? 'bg-butter' : 'bg-clover'
            )}
          />
        )}
        <span className="tabular-nums">{label}</span>
      </button>

      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title={!isOnline ? 'Offline storage active' : 'Cloud sync status'}
        subtitle="IndexedDB local cache synced with cloud ledger"
      >
        <div className="space-y-4">
          <div
            className={cn(
              'p-4 rounded-[20px] border flex items-start gap-3 text-[13px] leading-relaxed',
              !isOnline
                ? 'bg-butter-soft border-butter/35 text-butter-ink'
                : pendingSyncCount > 0
                ? 'bg-butter-soft border-butter/35 text-butter-ink'
                : 'bg-sage/70 border-sage text-ink'
            )}
          >
            <div className="mt-0.5 shrink-0">
              {!isOnline ? (
                <WifiOff size={18} strokeWidth={2.3} />
              ) : (
                <Wifi size={18} strokeWidth={2.3} className="text-forest" />
              )}
            </div>
            <div>
              {!isOnline ? (
                <p>
                  <strong>You are offline.</strong> Entries save locally and will sync automatically
                  as soon as connectivity returns.
                </p>
              ) : pendingSyncCount > 0 ? (
                <p>
                  <strong>{pendingSyncCount} pending change(s)</strong> waiting in your outbox. Tap
                  sync to send them to the cloud.
                </p>
              ) : (
                <p>
                  <strong>All records synchronized.</strong> Your local farm cache matches the cloud
                  database.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-[20px] bg-canvas border border-line p-4 space-y-2.5 text-[13px]">
            <div className="flex items-center justify-between">
              <span className="text-muted font-semibold inline-flex items-center gap-2">
                <Database size={14} strokeWidth={2.3} className="text-forest" />
                Milk Inward Logs
              </span>
              <span className="font-extrabold text-ink tabular-nums">{milkInward.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted font-semibold">Customer Records</span>
              <span className="font-extrabold text-ink tabular-nums">{customers.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted font-semibold">Farm Expenses</span>
              <span className="font-extrabold text-ink tabular-nums">{expenses.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted font-semibold">Pending Outbox Queue</span>
              <span
                className={cn(
                  'font-extrabold tabular-nums',
                  pendingSyncCount > 0 ? 'text-butter-ink' : 'text-clover'
                )}
              >
                {pendingSyncCount}
              </span>
            </div>
            <div className="pt-2.5 border-t border-line flex items-center justify-between text-[12px]">
              <span className="text-muted font-semibold">Last cloud sync</span>
              <span className="font-bold text-ink tabular-nums">{formattedLastSync}</span>
            </div>
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex-1 min-h-[52px] rounded-full bg-canvas border border-line text-ink font-bold text-[14px] cursor-pointer active:scale-[0.98] transition-transform"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => triggerSync()}
              disabled={isSyncing || !isOnline}
              className="flex-[1.5] min-h-[52px] rounded-full bg-forest text-white font-bold text-[14px] shadow-bento-cta disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
            >
              <RefreshCw size={16} strokeWidth={2.3} className={isSyncing ? 'animate-spin' : ''} />
              <span>{isSyncing ? 'Syncing...' : 'Sync Now with Cloud'}</span>
            </button>
          </div>
        </div>
      </BottomSheet>
    </>
  );
};
