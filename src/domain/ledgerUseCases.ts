import {
  Account,
  FinanceState,
  Transaction,
} from '../types';
import { isLiabilityAccount } from './calculator';
import { getLocalDateString } from './dateUtils';

export type AccountDeltaTx = Pick<
  Transaction,
  'type' | 'amount' | 'toAmount' | 'accountId' | 'toAccountId'
>;

/** Applies (+1) or reverses (-1) a transaction's balance effect across source and destination accounts. */
export function applyTransactionToAccounts(
  accounts: Account[],
  tx: AccountDeltaTx,
  direction: 1 | -1
): Account[] {
  return accounts.map(acc => {
    if (acc.id === tx.accountId) {
      const sign = isLiabilityAccount(acc.type)
        ? (tx.type === 'income' ? -1 : 1)
        : (tx.type === 'income' ? 1 : -1);
      return { ...acc, balance: acc.balance + tx.amount * sign * direction };
    }

    if (tx.type === 'transfer' && acc.id === tx.toAccountId) {
      const sign = isLiabilityAccount(acc.type) ? -1 : 1;
      const receivedAmount =
        typeof tx.toAmount === 'number' && tx.toAmount > 0 ? tx.toAmount : tx.amount;
      return { ...acc, balance: acc.balance + receivedAmount * sign * direction };
    }

    return acc;
  });
}

function createTxId(offset = 0): string {
  return `tx_${Date.now() + offset}_${Math.random().toString(36).substring(2, 6)}`;
}

/** UseCase: Add a single transaction and update affected account balances. */
export function addTransactionUseCase(
  state: FinanceState,
  txData: Omit<Transaction, 'id' | 'createdAt'>
): FinanceState {
  const newTx: Transaction = {
    ...txData,
    id: createTxId(),
    createdAt: new Date().toISOString(),
  };

  return {
    ...state,
    accounts: applyTransactionToAccounts(state.accounts, newTx, 1),
    transactions: [newTx, ...state.transactions],
  };
}

/** UseCase: Update an existing transaction by reversing its old delta and applying the new one. */
export function updateTransactionUseCase(
  state: FinanceState,
  txId: string,
  txData: Omit<Transaction, 'id' | 'createdAt'>
): FinanceState {
  const existing = state.transactions.find(t => t.id === txId);
  if (!existing) return state;

  const updatedTx: Transaction = {
    ...existing,
    ...txData,
  };
  const reversedAccounts = applyTransactionToAccounts(state.accounts, existing, -1);
  const nextAccounts = applyTransactionToAccounts(reversedAccounts, updatedTx, 1);

  return {
    ...state,
    accounts: nextAccounts,
    transactions: state.transactions.map(t => (t.id === txId ? updatedTx : t)),
  };
}

/** UseCase: Delete a transaction and reverse its balance impact. */
export function deleteTransactionUseCase(state: FinanceState, txId: string): FinanceState {
  const existing = state.transactions.find(t => t.id === txId);
  if (!existing) return state;

  return {
    ...state,
    accounts: applyTransactionToAccounts(state.accounts, existing, -1),
    transactions: state.transactions.filter(t => t.id !== txId),
  };
}

/** UseCase: Add multiple transactions in one atomic state update (e.g., from offline chat). */
export function addTransactionsBatchUseCase(
  state: FinanceState,
  batchData: Array<Omit<Transaction, 'id' | 'createdAt'>>
): FinanceState {
  if (batchData.length === 0) return state;
  const createdAt = new Date().toISOString();
  const newTxs: Transaction[] = batchData.map((txData, index) => ({
    ...txData,
    id: createTxId(index),
    createdAt,
  }));

  const updatedAccounts = newTxs.reduce(
    (accList, tx) => applyTransactionToAccounts(accList, tx, 1),
    state.accounts
  );

  return {
    ...state,
    accounts: updatedAccounts,
    transactions: [...newTxs, ...state.transactions],
  };
}

/** UseCase: Contribute to (or withdraw from) a savings goal and optionally record a funding ledger entry. */
export function contributeToGoalUseCase(
  state: FinanceState,
  goalId: string,
  amount: number,
  fromAccountId?: string
): FinanceState {
  const targetGoal = state.goals.find(g => g.id === goalId);
  if (!targetGoal) return state;

  let updatedAccounts = state.accounts;
  let newTransactions = state.transactions;

  if (fromAccountId) {
    const txType: Transaction['type'] = amount >= 0 ? 'expense' : 'income';
    const txTitle =
      amount >= 0
        ? `Deposit to Goal: ${targetGoal.name}`
        : `Withdraw from Goal: ${targetGoal.name}`;

    const newTx: Transaction = {
      id: createTxId(),
      amount: Math.abs(amount),
      type: txType,
      accountId: fromAccountId,
      categoryId: 'goal-transfer',
      date: getLocalDateString(),
      createdAt: new Date().toISOString(),
      note: txTitle,
    };
    updatedAccounts = applyTransactionToAccounts(state.accounts, newTx, 1);
    newTransactions = [newTx, ...state.transactions];
  }

  const updatedGoals = state.goals.map(g =>
    g.id === goalId ? { ...g, currentAmount: Math.max(0, g.currentAmount + amount) } : g
  );

  return {
    ...state,
    goals: updatedGoals,
    accounts: updatedAccounts,
    transactions: newTransactions,
  };
}

/** UseCase: Log a recurring bill/income immediately and advance its nextDueDate by its frequency. */
export function logRecurringNowUseCase(state: FinanceState, recId: string): FinanceState {
  const rec = state.recurring.find(r => r.id === recId);
  if (!rec) return state;

  const todayStr = getLocalDateString();
  const newTx: Transaction = {
    id: createTxId(),
    type: rec.type,
    amount: rec.amount,
    accountId: rec.accountId,
    categoryId: rec.categoryId,
    date: todayStr,
    note: rec.note || rec.name,
    createdAt: new Date().toISOString(),
  };

  const baseDate = new Date(`${rec.nextDueDate || todayStr}T00:00:00`);
  if (!isNaN(baseDate.getTime())) {
    if (rec.frequency === 'daily') baseDate.setDate(baseDate.getDate() + 1);
    else if (rec.frequency === 'weekly') baseDate.setDate(baseDate.getDate() + 7);
    else if (rec.frequency === 'biweekly') baseDate.setDate(baseDate.getDate() + 14);
    else if (rec.frequency === 'monthly') baseDate.setMonth(baseDate.getMonth() + 1);
    else if (rec.frequency === 'yearly') baseDate.setFullYear(baseDate.getFullYear() + 1);
  }
  const nextDueDate = !isNaN(baseDate.getTime()) ? getLocalDateString(baseDate) : todayStr;

  return {
    ...state,
    accounts: applyTransactionToAccounts(state.accounts, newTx, 1),
    transactions: [newTx, ...state.transactions],
    recurring: state.recurring.map(r => (r.id === recId ? { ...r, nextDueDate } : r)),
  };
}

/** UseCase: Mark the next installment term as paid and deduct from its funding account if linked. */
export function incrementInstallmentTermUseCase(
  state: FinanceState,
  installmentId: string
): FinanceState {
  const target = (state.installments || []).find(inst => inst.id === installmentId);
  if (!target || target.paidTerms >= target.totalTerms) return state;

  const nextPaid = target.paidTerms + 1;
  const updatedInstallments = (state.installments || []).map(inst =>
    inst.id === installmentId ? { ...inst, paidTerms: nextPaid } : inst
  );

  const fundingAccount = target.accountId
    ? state.accounts.find(a => a.id === target.accountId && !a.archivedAt)
    : undefined;

  if (!fundingAccount) {
    return { ...state, installments: updatedInstallments };
  }

  const newTx: Transaction = {
    id: createTxId(),
    type: 'expense',
    amount: target.monthlyAmount,
    accountId: fundingAccount.id,
    categoryId: state.categories.find(c => c.kind === 'expense')?.id || 'cat_bills',
    date: getLocalDateString(),
    note: `${target.name} (${nextPaid}/${target.totalTerms})`,
    createdAt: new Date().toISOString(),
  };

  return {
    ...state,
    installments: updatedInstallments,
    accounts: applyTransactionToAccounts(state.accounts, newTx, 1),
    transactions: [newTx, ...state.transactions],
  };
}

/** UseCase: Update profile name/currency and migrate matching-currency accounts. */
export function updateProfileUseCase(
  state: FinanceState,
  updates: { preferredName?: string; preferredCurrency?: string }
): FinanceState {
  const nextCurrency = updates.preferredCurrency ?? state.preferredCurrency;
  const nextAccounts =
    updates.preferredCurrency && updates.preferredCurrency !== state.preferredCurrency
      ? state.accounts.map(a =>
          a.currency === state.preferredCurrency ? { ...a, currency: nextCurrency } : a
        )
      : state.accounts;

  return {
    ...state,
    preferredName:
      updates.preferredName !== undefined ? updates.preferredName : state.preferredName,
    preferredCurrency: nextCurrency,
    accounts: nextAccounts,
  };
}

/** UseCase: Safely merge an imported JSON backup onto a baseline state. */
export function mergeImportedFinanceStateUseCase(
  baseline: FinanceState,
  imported: Partial<FinanceState>
): FinanceState {
  return {
    ...baseline,
    ...imported,
    budgetRuleConfig: imported.budgetRuleConfig || baseline.budgetRuleConfig,
    accounts: Array.isArray(imported.accounts) ? imported.accounts : baseline.accounts,
    transactions: Array.isArray(imported.transactions) ? imported.transactions : [],
    categories: Array.isArray(imported.categories) ? imported.categories : baseline.categories,
    budgets: Array.isArray(imported.budgets) ? imported.budgets : baseline.budgets,
    goals: Array.isArray(imported.goals) ? imported.goals : [],
    debts: Array.isArray(imported.debts) ? imported.debts : [],
    recurring: Array.isArray(imported.recurring) ? imported.recurring : [],
    installments: Array.isArray(imported.installments) ? imported.installments : [],
    shoppingList: Array.isArray(imported.shoppingList) ? imported.shoppingList : [],
    warranties: Array.isArray(imported.warranties) ? imported.warranties : [],
    notes: Array.isArray(imported.notes) ? imported.notes : [],
  };
}
