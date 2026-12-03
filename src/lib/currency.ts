import { Settings } from '@/types';

export function formatCurrency(amountCents: number, settings?: Settings): string {
  const currency = settings?.currency_code || 'USD';
  const symbol = settings?.currency_symbol || '$';
  const amount = amountCents / 100;
  
  // For currencies that use symbol before amount
  if (['USD', 'EUR', 'GBP', 'CAD', 'AUD'].includes(currency)) {
    return `${symbol}${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  
  return `${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${symbol}`;
}

export function parseCurrency(value: string): number {
  const cleaned = value.replace(/[^0-9.-]/g, '');
  const amount = parseFloat(cleaned);
  if (isNaN(amount)) return 0;
  return Math.round(amount * 100);
}