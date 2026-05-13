import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number | undefined | null) {
  if (amount === undefined || amount === null) return '0 FCFA';
  return amount.toLocaleString('en-US') + ' FCFA';
}

export function getMonthsElapsed(startDateStr: string, targetDateStr?: string) {
  if (!startDateStr) return 0;
  const start = new Date(startDateStr);
  const end = targetDateStr ? new Date(targetDateStr) : new Date();
  
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0;
  
  const years = end.getFullYear() - start.getFullYear();
  const months = end.getMonth() - start.getMonth();
  
  // Return at least 1 if the lease has started
  return Math.max(1, (years * 12) + months + 1);
}
