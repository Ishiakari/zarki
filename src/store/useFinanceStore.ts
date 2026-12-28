import { useState, useEffect, useCallback } from 'react';
import {
  FinanceState,
  Account,
  Transaction,
  Budget,
  Goal,
  DebtReceivable,
  RecurringTransaction,
  InstallmentPlan,
  ShoppingItem,
  WarrantyItem,
  FinanceNote,
  Category,
} from '../types';
import { INITIAL_STATE } from '../storage/storage';
import { FinanceRepository, financeRepository } from '../data/FinanceRepository';
import {
  addTransactionUseCase,
  addTransactionsBatchUseCase,
  contributeToGoalUseCase,
  deleteTransactionUseCase,
  incrementInstallmentTermUseCase,
  logRecurringNowUseCase,
  mergeImportedFinanceStateUseCase,
  updateProfileUseCase,
  updateTransactionUseCase,
} from '../domain/ledgerUseCases';

/**
 * Presentation-layer state adapter (Clean Architecture ViewModel hook).
 * Delegates persistence to FinanceRepository and business mutations to pure domain UseCases.
 */
export function useFinanceStore(repository: FinanceRepository = financeRepository) {
  const [state, setState] = useState<FinanceState>(INITIAL_STATE);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    repository.load().then(loaded => {
      setState(loaded);
      setIsLoaded(true);
    });
  }, [repository]);

  const updateStateAndPersist = useCallback(
    (updater: (prev: FinanceState) => FinanceState) => {
      setState(prev => {
        const next = updater(prev);
        repository.save(next);
        return next;
      });
    },
    [repository]
  );

  // 1. Transactions
  const addTransaction = useCallback(
    (txData: Omit<Transaction, 'id' | 'createdAt'>) =>
      updateStateAndPersist(prev => addTransactionUseCase(prev, txData)),
    [updateStateAndPersist]
  );

  const updateTransaction = useCallback(
    (txId: string, txData: Omit<Transaction, 'id' | 'createdAt'>) =>
      updateStateAndPersist(prev => updateTransactionUseCase(prev, txId, txData)),
    [updateStateAndPersist]
  );

  const deleteTransaction = useCallback(
    (txId: string) => updateStateAndPersist(prev => deleteTransactionUseCase(prev, txId)),
    [updateStateAndPersist]
  );

  const addTransactionsBatch = useCallback(
    (batchData: Array<Omit<Transaction, 'id' | 'createdAt'>>) =>
      updateStateAndPersist(prev => addTransactionsBatchUseCase(prev, batchData)),
    [updateStateAndPersist]
  );

  // 2. Accounts
  const addAccount = useCallback(
    (accData: Omit<Account, 'id'>) =>
      updateStateAndPersist(prev => ({
        ...prev,
        accounts: [...prev.accounts, { ...accData, id: `acc_${Date.now()}` }],
      })),
    [updateStateAndPersist]
  );

  const updateAccountBalance = useCallback(
    (accountId: string, newBalance: number) =>
      updateStateAndPersist(prev => ({
        ...prev,
        accounts: prev.accounts.map(a => (a.id === accountId ? { ...a, balance: newBalance } : a)),
      })),
    [updateStateAndPersist]
  );

  const updateAccount = useCallback(
    (accountId: string, data: Partial<Account>) =>
      updateStateAndPersist(prev => ({
        ...prev,
        accounts: prev.accounts.map(a => (a.id === accountId ? { ...a, ...data } : a)),
      })),
    [updateStateAndPersist]
  );

  const deleteAccount = useCallback(
    (accountId: string) =>
      updateStateAndPersist(prev => ({
        ...prev,
        accounts: prev.accounts.filter(a => a.id !== accountId),
        transactions: prev.transactions.filter(
          t => t.accountId !== accountId && t.toAccountId !== accountId
        ),
      })),
    [updateStateAndPersist]
  );

  const archiveAccount = useCallback(
    (accountId: string) =>
      updateStateAndPersist(prev => ({
        ...prev,
        accounts: prev.accounts.map(a =>
          a.id === accountId
            ? { ...a, archivedAt: a.archivedAt ? null : new Date().toISOString() }
            : a
        ),
      })),
    [updateStateAndPersist]
  );

  // 3. Budgets
  const setCategoryBudget = useCallback(
    (categoryId: string, amount: number, interval: 'monthly' | 'weekly' | 'yearly' = 'monthly') =>
      updateStateAndPersist(prev => {
        const existing = prev.budgets.find(b => b.categoryId === categoryId);
        const budgets: Budget[] = existing
          ? prev.budgets.map(b => (b.categoryId === categoryId ? { ...b, amount, interval } : b))
          : [...prev.budgets, { id: `b_${Date.now()}`, categoryId, amount, interval }];
        return { ...prev, budgets };
      }),
    [updateStateAndPersist]
  );

  const deleteCategoryBudget = useCallback(
    (categoryId: string) =>
      updateStateAndPersist(prev => ({
        ...prev,
        budgets: prev.budgets.filter(b => b.categoryId !== categoryId),
      })),
    [updateStateAndPersist]
  );

  // 4. Goals
  const addGoal = useCallback(
    (goalData: Omit<Goal, 'id'>) =>
      updateStateAndPersist(prev => ({
        ...prev,
        goals: [...prev.goals, { ...goalData, id: `goal_${Date.now()}` }],
      })),
    [updateStateAndPersist]
  );

  const updateGoal = useCallback(
    (goalId: string, data: Partial<Goal>) =>
      updateStateAndPersist(prev => ({
        ...prev,
        goals: prev.goals.map(g => (g.id === goalId ? { ...g, ...data } : g)),
      })),
    [updateStateAndPersist]
  );

  const deleteGoal = useCallback(
    (goalId: string) =>
      updateStateAndPersist(prev => ({
        ...prev,
        goals: prev.goals.filter(g => g.id !== goalId),
      })),
    [updateStateAndPersist]
  );

  const contributeToGoal = useCallback(
    (goalId: string, amount: number, fromAccountId?: string) =>
      updateStateAndPersist(prev => contributeToGoalUseCase(prev, goalId, amount, fromAccountId)),
    [updateStateAndPersist]
  );

  // 5. Debts & Receivables
  const addDebtReceivable = useCallback(
    (itemData: Omit<DebtReceivable, 'id'>) =>
      updateStateAndPersist(prev => ({
        ...prev,
        debts: [...prev.debts, { ...itemData, id: `debt_${Date.now()}` }],
      })),
    [updateStateAndPersist]
  );

  const deleteDebt = useCallback(
    (debtId: string) =>
      updateStateAndPersist(prev => ({
        ...prev,
        debts: prev.debts.filter(d => d.id !== debtId),
      })),
    [updateStateAndPersist]
  );

  const toggleDebtSettled = useCallback(
    (debtId: string) =>
      updateStateAndPersist(prev => ({
        ...prev,
        debts: prev.debts.map(d =>
          d.id === debtId ? { ...d, closedAt: d.closedAt ? null : new Date().toISOString() } : d
        ),
      })),
    [updateStateAndPersist]
  );

  // 6. Recurring Transactions
  const addRecurring = useCallback(
    (recData: Omit<RecurringTransaction, 'id'>) =>
      updateStateAndPersist(prev => ({
        ...prev,
        recurring: [...prev.recurring, { ...recData, id: `rec_${Date.now()}` }],
      })),
    [updateStateAndPersist]
  );

  const deleteRecurring = useCallback(
    (recId: string) =>
      updateStateAndPersist(prev => ({
        ...prev,
        recurring: prev.recurring.filter(r => r.id !== recId),
      })),
    [updateStateAndPersist]
  );

  const toggleRecurringActive = useCallback(
    (recId: string) =>
      updateStateAndPersist(prev => ({
        ...prev,
        recurring: prev.recurring.map(r =>
          r.id === recId ? { ...r, isActive: !r.isActive } : r
        ),
      })),
    [updateStateAndPersist]
  );

  const logRecurringNow = useCallback(
    (recId: string) => updateStateAndPersist(prev => logRecurringNowUseCase(prev, recId)),
    [updateStateAndPersist]
  );

  // 7. Installments
  const addInstallment = useCallback(
    (itemData: Omit<InstallmentPlan, 'id'>) =>
      updateStateAndPersist(prev => ({
        ...prev,
        installments: [...(prev.installments || []), { ...itemData, id: `inst_${Date.now()}` }],
      })),
    [updateStateAndPersist]
  );

  const incrementInstallmentTerm = useCallback(
    (installmentId: string) =>
      updateStateAndPersist(prev => incrementInstallmentTermUseCase(prev, installmentId)),
    [updateStateAndPersist]
  );

  const deleteInstallment = useCallback(
    (installmentId: string) =>
      updateStateAndPersist(prev => ({
        ...prev,
        installments: (prev.installments || []).filter(inst => inst.id !== installmentId),
      })),
    [updateStateAndPersist]
  );

  // 8. Shopping List, Warranties & Notes
  const addShoppingItem = useCallback(
    (title: string, estimatedCost?: number) => {
      const item: ShoppingItem = {
        id: `shop_${Date.now()}`,
        title,
        estimatedCost,
        isCompleted: false,
      };
      updateStateAndPersist(prev => ({
        ...prev,
        shoppingList: [...prev.shoppingList, item],
      }));
    },
    [updateStateAndPersist]
  );

  const toggleShoppingItem = useCallback(
    (itemId: string) =>
      updateStateAndPersist(prev => ({
        ...prev,
        shoppingList: prev.shoppingList.map(s =>
          s.id === itemId ? { ...s, isCompleted: !s.isCompleted } : s
        ),
      })),
    [updateStateAndPersist]
  );

  const addWarranty = useCallback(
    (itemData: Omit<WarrantyItem, 'id'>) =>
      updateStateAndPersist(prev => ({
        ...prev,
        warranties: [...prev.warranties, { ...itemData, id: `war_${Date.now()}` }],
      })),
    [updateStateAndPersist]
  );

  const saveNote = useCallback(
    (id: string | null, title: string, content: string) =>
      updateStateAndPersist(prev => {
        const updatedAt = new Date().toISOString();
        if (id) {
          return {
            ...prev,
            notes: prev.notes.map(n => (n.id === id ? { ...n, title, content, updatedAt } : n)),
          };
        }
        const newNote: FinanceNote = { id: `note_${Date.now()}`, title, content, updatedAt };
        return { ...prev, notes: [newNote, ...prev.notes] };
      }),
    [updateStateAndPersist]
  );

  // 9. Categories, Budget Rule & Profile Settings
  const addCategory = useCallback(
    (catData: Omit<Category, 'id'>) =>
      updateStateAndPersist(prev => ({
        ...prev,
        categories: [
          ...prev.categories,
          { ...catData, id: `cat_${Date.now()}_${Math.random().toString(36).substring(2, 5)}` },
        ],
      })),
    [updateStateAndPersist]
  );

  const deleteCategory = useCallback(
    (categoryId: string) =>
      updateStateAndPersist(prev => ({
        ...prev,
        categories: prev.categories.filter(c => c.id !== categoryId),
      })),
    [updateStateAndPersist]
  );

  const updateCategoryClassification = useCallback(
    (categoryId: string, classification: 'needs' | 'wants' | 'savings') =>
      updateStateAndPersist(prev => ({
        ...prev,
        categories: prev.categories.map(c =>
          c.id === categoryId ? { ...c, classification } : c
        ),
      })),
    [updateStateAndPersist]
  );

  const updateBudgetRuleConfig = useCallback(
    (budgetRuleConfig: { needsRatio: number; wantsRatio: number; savingsRatio: number }) =>
      updateStateAndPersist(prev => ({ ...prev, budgetRuleConfig })),
    [updateStateAndPersist]
  );

  const updateProfile = useCallback(
    (updates: { preferredName?: string; preferredCurrency?: string }) =>
      updateStateAndPersist(prev => updateProfileUseCase(prev, updates)),
    [updateStateAndPersist]
  );

  const updateFxRates = useCallback(
    (fxRates: Record<string, number>) => updateStateAndPersist(prev => ({ ...prev, fxRates })),
    [updateStateAndPersist]
  );

  const toggleBalanceHidden = useCallback(
    () =>
      updateStateAndPersist(prev => ({
        ...prev,
        isBalanceHidden: !prev.isBalanceHidden,
      })),
    [updateStateAndPersist]
  );

  const updateThemeMode = useCallback(
    (themeMode: 'system' | 'light' | 'dark') =>
      updateStateAndPersist(prev => ({
        ...prev,
        themeMode,
      })),
    [updateStateAndPersist]
  );

  const resetAllData = useCallback(async () => {
    await repository.clear();
    setState(INITIAL_STATE);
  }, [repository]);

  const importFinanceData = useCallback(
    (imported: Partial<FinanceState>) =>
      updateStateAndPersist(() => mergeImportedFinanceStateUseCase(INITIAL_STATE, imported)),
    [updateStateAndPersist]
  );

  return {
    state,
    isLoaded,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addTransactionsBatch,
    addAccount,
    updateAccountBalance,
    updateAccount,
    deleteAccount,
    archiveAccount,
    setCategoryBudget,
    deleteCategoryBudget,
    addGoal,
    updateGoal,
    deleteGoal,
    contributeToGoal,
    addDebtReceivable,
    deleteDebt,
    toggleDebtSettled,
    addRecurring,
    deleteRecurring,
    toggleRecurringActive,
    logRecurringNow,
    addInstallment,
    incrementInstallmentTerm,
    deleteInstallment,
    addShoppingItem,
    toggleShoppingItem,
    addWarranty,
    saveNote,
    addCategory,
    deleteCategory,
    updateCategoryClassification,
    updateBudgetRuleConfig,
    updateProfile,
    updateFxRates,
    toggleBalanceHidden,
    updateThemeMode,
    importFinanceData,
    resetAllData,
  };
}
