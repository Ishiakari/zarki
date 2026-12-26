import { Account, AccountType, DebtReceivable, Transaction, Budget } from '../types';
import { getLocalDateString, shiftLocalDate } from './dateUtils';

/**
 * Liability accounts represent borrowed money or obligations (Credit cards, loans)
 * which reduce overall net worth.
 */
export function isLiabilityAccount(type: AccountType): boolean {
  return type === 'credit' || type === 'loans';
}

/** Default offline reference FX rates relative to 1 USD */
export const DEFAULT_USD_RATES: Record<string, number> = {
  USD: 1,
  PHP: 58.0,
  SGD: 1.34,
  EUR: 0.92,
  JPY: 152.0,
  GBP: 0.79,
  AUD: 1.54,
};

/**
 * Converts an amount from `fromCurrency` to `toCurrency`.
 * Uses `customRates[fromCurrency]` (units of `toCurrency` per 1 `fromCurrency`) if provided,
 * otherwise falls back to offline reference cross-rates via USD.
 */
export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  customRates?: Record<string, number>
): number {
  const from = (fromCurrency || toCurrency || 'PHP').toUpperCase();
  const to = (toCurrency || 'PHP').toUpperCase();
  if (from === to) return amount;

  const customRate = customRates?.[from];
  if (typeof customRate === 'number' && customRate > 0) {
    return amount * customRate;
  }

  const fromPerUsd = DEFAULT_USD_RATES[from];
  const toPerUsd = DEFAULT_USD_RATES[to];
  if (fromPerUsd && toPerUsd) {
    return (amount / fromPerUsd) * toPerUsd;
  }
  return amount;
}

/**
 * Calculates total net worth in `targetCurrency`:
 * Net Worth = (Assets + Debit + Investments) - (Credit Cards + Loans + Debts) + Receivables
 */
export function calculateNetWorth(
  accounts: Account[],
  debts: DebtReceivable[],
  targetCurrency = 'PHP',
  fxRates?: Record<string, number>
): number {
  const accountTotal = accounts
    .filter(acc => acc.includeInNetBalance && !acc.archivedAt)
    .reduce((sum, acc) => {
      const converted = convertCurrency(acc.balance, acc.currency || targetCurrency, targetCurrency, fxRates);
      if (isLiabilityAccount(acc.type)) {
        return sum - converted;
      }
      return sum + converted;
    }, 0);

  const openDebts = debts
    .filter(d => !d.closedAt)
    .reduce((sum, d) => {
      if (d.type === 'debt') {
        return sum - d.amount; // Money you owe
      }
      return sum + d.amount;   // Money owed to you (receivable)
    }, 0);

  return accountTotal + openDebts;
}

export function calculateTotalAssets(
  accounts: Account[],
  targetCurrency = 'PHP',
  fxRates?: Record<string, number>
): number {
  return accounts
    .filter(acc => !isLiabilityAccount(acc.type) && acc.includeInNetBalance && !acc.archivedAt)
    .reduce(
      (sum, acc) =>
        sum + convertCurrency(acc.balance, acc.currency || targetCurrency, targetCurrency, fxRates),
      0
    );
}

export function calculateTotalLiabilities(
  accounts: Account[],
  debts: DebtReceivable[],
  targetCurrency = 'PHP',
  fxRates?: Record<string, number>
): number {
  const accountLiabilities = accounts
    .filter(acc => isLiabilityAccount(acc.type) && acc.includeInNetBalance && !acc.archivedAt)
    .reduce(
      (sum, acc) =>
        sum + convertCurrency(acc.balance, acc.currency || targetCurrency, targetCurrency, fxRates),
      0
    );

  const personalDebts = debts
    .filter(d => d.type === 'debt' && !d.closedAt)
    .reduce((sum, d) => sum + d.amount, 0);

  return accountLiabilities + personalDebts;
}

export function calculateMonthlySpending(
  transactions: Transaction[],
  yearMonth: string // "YYYY-MM"
): number {
  return transactions
    .filter(tx => tx.type === 'expense' && tx.date.startsWith(yearMonth))
    .reduce((sum, tx) => sum + tx.amount, 0);
}

function isDateInBudgetInterval(dateStr: string, interval: Budget['interval'], yearMonth: string): boolean {
  if (interval === 'yearly') {
    return dateStr.startsWith(yearMonth.slice(0, 4));
  }
  if (interval === 'weekly') {
    const today = new Date();
    const dayOfWeek = (today.getDay() + 6) % 7; // Monday = 0
    const mondayStr = shiftLocalDate(getLocalDateString(today), -dayOfWeek);
    const sundayStr = shiftLocalDate(mondayStr, 6);
    return dateStr >= mondayStr && dateStr <= sundayStr;
  }
  return dateStr.startsWith(yearMonth);
}

export function calculateBudgetProgress(
  budget: Budget,
  transactions: Transaction[],
  yearMonth: string
): { spent: number; limit: number; remaining: number; percent: number } {
  const spent = transactions
    .filter(
      tx =>
        tx.type === 'expense' &&
        tx.categoryId === budget.categoryId &&
        isDateInBudgetInterval(tx.date, budget.interval, yearMonth)
    )
    .reduce((sum, tx) => sum + tx.amount, 0);

  const remaining = budget.amount - spent;
  const percent = budget.amount > 0 ? Math.min(100, Math.round((spent / budget.amount) * 100)) : 0;

  return { spent, limit: budget.amount, remaining, percent };
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  PHP: '₱',
  USD: '$',
  SGD: 'S$',
  EUR: '€',
  JPY: '¥',
  GBP: '£',
  AUD: 'A$',
};

export function getCurrencySymbol(currency = 'PHP'): string {
  const upper = currency.toUpperCase();
  return CURRENCY_SYMBOLS[upper] || `${upper} `;
}

export function formatMaskedCurrency(currency = 'PHP'): string {
  return `${getCurrencySymbol(currency)} • • • •`;
}

export function formatCurrency(amount: number, currency = 'PHP'): string {
  try {
    const locale = currency === 'PHP' ? 'en-PH' : 'en-US';
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
    }).format(amount);
  } catch {
    const symbol = currency === 'PHP' ? '₱' : currency === 'USD' ? '$' : currency;
    const formattedNum = Math.abs(amount).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return amount < 0 ? `-${symbol}${formattedNum}` : `${symbol}${formattedNum}`;
  }
}
