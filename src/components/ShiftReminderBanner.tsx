import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ChevronRight, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { toISODateLocal } from '../lib/utils';
import { lift, rise } from '../lib/motion';

interface ShiftReminderBannerProps {
  onSelectShift?: (shift: 'Morning' | 'Evening') => void;
  onOpenSettings?: () => void;
  delay?: number;
}

function format12Hour(time24: string): string {
  const [hStr, mStr] = (time24 || '06:00').split(':');
  const h = Number(hStr) || 0;
  const m = mStr || '00';
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${m} ${suffix}`;
}

export const ShiftReminderBanner: React.FC<ShiftReminderBannerProps> = ({
  onSelectShift,
  delay = 0.24,
}) => {
  const { milkInward, notificationSettings } = useApp();
  const reduced = useReducedMotion() ?? false;

  const reminderInfo = useMemo(() => {
    const now = new Date();
    const todayStr = toISODateLocal(now);
    const hasMorning = milkInward.some((m) => m.date === todayStr && m.shift === 'Morning');
    const hasEvening = milkInward.some((m) => m.date === todayStr && m.shift === 'Evening');

    const hour = now.getHours();
    const isEveningWindow = hour >= 13;

    if (notificationSettings.smartCheckEnabled && hasMorning && hasEvening) {
      return null;
    }

    if (isEveningWindow) {
      if (notificationSettings.smartCheckEnabled && hasEvening) {
        if (!hasMorning && notificationSettings.morningEnabled) {
          return {
            shift: 'Morning' as const,
            time: format12Hour(notificationSettings.morningTime),
            subtitle: 'Morning entry still pending · Tap to log',
          };
        }
        return null;
      }
      if (!notificationSettings.eveningEnabled && notificationSettings.morningEnabled && !hasMorning) {
        return {
          shift: 'Morning' as const,
          time: format12Hour(notificationSettings.morningTime),
          subtitle: 'Tap to log inward milk',
        };
      }
      return {
        shift: 'Evening' as const,
        time: format12Hour(notificationSettings.eveningTime),
        subtitle: 'Tap to log inward milk',
      };
    }

    if (notificationSettings.smartCheckEnabled && hasMorning) {
      return {
        shift: 'Evening' as const,
        time: format12Hour(notificationSettings.eveningTime),
        subtitle: 'Morning logged · Evening shift upcoming',
      };
    }

    return {
      shift: 'Morning' as const,
      time: format12Hour(notificationSettings.morningTime),
      subtitle: 'Tap to log inward milk',
    };
  }, [milkInward, notificationSettings]);

  if (!reminderInfo) return null;

  return (
    <motion.button
      type="button"
      onClick={() => onSelectShift?.(reminderInfo.shift)}
      {...rise(delay, reduced)}
      {...lift(reduced)}
      className="w-full rounded-[24px] bg-butter-soft border border-butter/35 p-4 flex items-center gap-3.5 text-left cursor-pointer"
    >
      <div className="w-11 h-11 rounded-[16px] bg-butter text-ink flex items-center justify-center shrink-0">
        <Clock size={20} strokeWidth={2.3} className="bento-float" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-extrabold text-butter-ink leading-snug truncate">
          {reminderInfo.shift} shift at {reminderInfo.time}
        </p>
        <p className="text-[12px] font-semibold text-butter-ink/80 truncate mt-0.5">
          {reminderInfo.subtitle}
        </p>
      </div>
      <ChevronRight size={20} strokeWidth={2.4} className="text-butter-ink shrink-0" />
    </motion.button>
  );
};
