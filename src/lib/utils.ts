import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINNumber(value: number, decimals = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatINR(value: number, decimals = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  const isNegative = safe < 0;
  const absFormatted = formatINNumber(Math.abs(safe), decimals);
  return `${isNegative ? '-₹' : '₹'}${absFormatted}`;
}

export function formatLitres(value: number, decimals = 1): string {
  return `${formatINNumber(value, decimals)} L`;
}

export function toISODateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
