import React, { useMemo, useState } from 'react';
import {
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Account,
  Budget,
  Category,
  DebtReceivable,
  FinanceNote,
  Goal,
  InstallmentPlan,
  RecurringTransaction,
  ShoppingItem,
  Transaction,
  WarrantyItem,
} from '../types';
import {
  calculateBudgetProgress,
  calculateMonthlySpending,
  formatCurrency,
  getCurrencySymbol,
} from '../domain/calculator';
import {
  BudgetRuleConfig,
  compute503020Breakdown,
  DEFAULT_BUDGET_RULE_CONFIG,
  inferCategoryClassification,
} from '../domain/budgetRule';
import { computePhilippineIncomeTax2026, TaxRegimeMode } from '../domain/philippineTax';
import { formatNumberWithCommas } from '../domain/calculatorEngine';
import { getLocalDateString, getLocalYearMonth } from '../domain/dateUtils';
import { CalculatorKeypad } from '../components/CalculatorKeypad';
import { FullScreenSheet } from '../components/FullScreenSheet';
import { PlanListsSection } from '../components/PlanListsSection';
import { theme, typography } from '../theme/colors';

interface PlanScreenProps {
  budgets: Budget[];
  goals: Goal[];
  debts: DebtReceivable[];
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
  recurring: RecurringTransaction[];
  installments?: InstallmentPlan[];
  shoppingList?: ShoppingItem[];
  warranties?: WarrantyItem[];
  notes?: FinanceNote[];
  budgetRuleConfig?: BudgetRuleConfig;
  currency: string;
  bottomInset?: number;
  onSetBudget?: (categoryId: string, amount: number, interval?: 'monthly' | 'weekly' | 'yearly') => void;
  onDeleteBudget?: (categoryId: string) => void;
  onUpdateCategoryClassification?: (categoryId: string, classification: 'needs' | 'wants' | 'savings') => void;
  onUpdateBudgetRuleConfig?: (config: BudgetRuleConfig) => void;
  onAddGoal?: (goal: Omit<Goal, 'id'>) => void;
  onUpdateGoal?: (goalId: string, data: Partial<Goal>) => void;
  onDeleteGoal?: (goalId: string) => void;
  onContributeGoal?: (goalId: string, amount: number, fromAccountId?: string) => void;
  onAddDebt?: (debt: Omit<DebtReceivable, 'id'>) => void;
  onDeleteDebt?: (debtId: string) => void;
  onToggleDebt?: (debtId: string) => void;
  onAddRecurring?: (rec: Omit<RecurringTransaction, 'id'>) => void;
  onDeleteRecurring?: (recId: string) => void;
  onToggleRecurring?: (recId: string) => void;
  onLogRecurringNow?: (recId: string) => void;
  onAddInstallment?: (inst: Omit<InstallmentPlan, 'id'>) => void;
  onIncrementInstallment?: (installmentId: string) => void;
  onDeleteInstallment?: (installmentId: string) => void;
  onAddShoppingItem?: (title: string, cost?: number) => void;
  onToggleShoppingItem?: (id: string) => void;
  onAddWarranty?: (w: Omit<WarrantyItem, 'id'>) => void;
  onSaveNote?: (id: string | null, title: string, content: string) => void;
}

type PlanFilter =
  | 'all'
  | '503020'
  | 'budgets'
  | 'goals'
  | 'bills'
  | 'installments'
  | 'debts'
  | 'lists'
  | 'tax';

interface AmountHeroProps {
  label: string;
  value: string;
  currency?: string;
  expression?: string;
  isActive?: boolean;
  onPress: () => void;
}

/** Calm borderless hero numeric display used across Plan full-screen sheets. */
const AmountHero: React.FC<AmountHeroProps> = ({
  label,
  value,
  currency = 'PHP',
  expression,
  isActive = false,
  onPress,
}) => {
  const currencySymbol = getCurrencySymbol(currency);
  const numeric = parseFloat(value || '0');
  const hasValue = !isNaN(numeric) && numeric > 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${currencySymbol}${formatNumberWithCommas(value || '0')}`}
      style={styles.amountHeroWrap}
      onPress={onPress}
    >
      <Text style={styles.amountHeroLabel}>{label}</Text>
      <View style={styles.amountHeroMetaRow}>
        {expression ? (
          <Text style={styles.amountHeroExpr} numberOfLines={1}>
            {expression}
          </Text>
        ) : !isActive ? (
          <Text style={styles.amountHeroHint}>Tap to open keypad</Text>
        ) : null}
      </View>
      <View style={styles.amountHeroRow}>
        <Text style={styles.amountHeroCurrency}>{currencySymbol}</Text>
        <Text
          style={[styles.amountHeroValue, !hasValue && styles.amountHeroValueMuted]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {formatNumberWithCommas(value || '0')}
        </Text>
        {isActive && <View style={styles.amountHeroCursor} />}
      </View>
    </Pressable>
  );
};

export const PlanScreen: React.FC<PlanScreenProps> = ({
  budgets,
  goals,
  debts,
  transactions,
  categories,
  accounts,
  recurring,
  installments = [],
  shoppingList = [],
  warranties = [],
  notes = [],
  budgetRuleConfig,
  currency,
  bottomInset = 20,
  onSetBudget,
  onDeleteBudget,
  onUpdateCategoryClassification,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onContributeGoal,
  onAddDebt,
  onDeleteDebt,
  onToggleDebt,
  onAddRecurring,
  onDeleteRecurring,
  onToggleRecurring,
  onLogRecurringNow,
  onAddInstallment,
  onIncrementInstallment,
  onDeleteInstallment,
  onAddShoppingItem,
  onToggleShoppingItem,
  onAddWarranty,
  onSaveNote,
}) => {
  const activeAccounts = useMemo(
    () => accounts.filter(a => !a.archivedAt),
    [accounts]
  );
  const expenseCategories = useMemo(
    () => categories.filter(c => c.kind === 'expense'),
    [categories]
  );

  const [activeFilter, setActiveFilter] = useState<PlanFilter>('all');

  // Budget Modal State
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [selectedBudgetCatId, setSelectedBudgetCatId] = useState<string>(
    expenseCategories[0]?.id || categories[0]?.id || ''
  );
  const [budgetAmountInput, setBudgetAmountInput] = useState('');
  const [budgetInterval, setBudgetInterval] = useState<'monthly' | 'weekly' | 'yearly'>('monthly');

  // Goal Creation & Contribution State
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalTargetAmount, setGoalTargetAmount] = useState('');
  const [goalTargetDate, setGoalTargetDate] = useState('');

  // Selected Goal Manage Sheet
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);
  const [depositAmountInput, setDepositAmountInput] = useState('');
  const [selectedFundingAccountId, setSelectedFundingAccountId] = useState<string>(
    activeAccounts[0]?.id || accounts[0]?.id || ''
  );
  const [goalActionTab, setGoalActionTab] = useState<'deposit' | 'withdraw' | 'edit'>('deposit');
  const [editGoalName, setEditGoalName] = useState('');
  const [editGoalTarget, setEditGoalTarget] = useState('');

  // Debt State
  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [debtName, setDebtName] = useState('');
  const [debtAmount, setDebtAmount] = useState('');
  const [debtType, setDebtType] = useState<'debt' | 'receivable'>('debt');
  const [debtDueDate, setDebtDueDate] = useState('');

  // Recurring State
  const [recModalOpen, setRecModalOpen] = useState(false);
  const [recName, setRecName] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recType, setRecType] = useState<'expense' | 'income'>('expense');
  const [recFrequency, setRecFrequency] = useState<'monthly' | 'weekly'>('monthly');
  const [recAccountId] = useState(activeAccounts[0]?.id || accounts[0]?.id || '');

  // Installment State
  const [instModalOpen, setInstModalOpen] = useState(false);
  const [instName, setInstName] = useState('');
  const [instTotalAmount, setInstTotalAmount] = useState('');
  const [instTotalTerms, setInstTotalTerms] = useState('12');
  const [instAccountId] = useState(activeAccounts[0]?.id || accounts[0]?.id || '');

  // BIR Tax Estimator State
  const [taxAnnualIncome, setTaxAnnualIncome] = useState('600000');
  const [taxRegime, setTaxRegime] = useState<TaxRegimeMode>('compensation');
  const [taxCalculatorModalOpen, setTaxCalculatorModalOpen] = useState(false);

  // Keypad visibility states
  const [depositExpression, setDepositExpression] = useState('');
  const [isEditGoalKeypadOpen, setIsEditGoalKeypadOpen] = useState(false);
  const [isNewGoalKeypadOpen, setIsNewGoalKeypadOpen] = useState(false);
  const [isDebtKeypadOpen, setIsDebtKeypadOpen] = useState(false);
  const [isRecKeypadOpen, setIsRecKeypadOpen] = useState(false);
  const [isInstKeypadOpen, setIsInstKeypadOpen] = useState(false);

  // Category classification modal
  const [catClassificationModalOpen, setCatClassificationModalOpen] = useState(false);

  const openGoalSheet = (goal: Goal, action: 'deposit' | 'withdraw' = 'deposit') => {
    setSelectedGoal(goal);
    setDepositAmountInput('');
    setDepositExpression('');
    setGoalActionTab(action);
    setEditGoalName(goal.name);
    setEditGoalTarget(String(goal.targetAmount));
    setIsEditGoalKeypadOpen(false);
    if (!activeAccounts.some(a => a.id === selectedFundingAccountId)) {
      setSelectedFundingAccountId(activeAccounts[0]?.id || '');
    }
  };

  const currentYearMonth = getLocalYearMonth();
  const totalMonthlySpend = calculateMonthlySpending(transactions, currentYearMonth);
  const totalBudgetLimit = budgets.reduce((sum, b) => sum + b.amount, 0);

  const monthlyRecurringBills = recurring
    .filter(r => r.isActive && r.type === 'expense')
    .reduce((sum, r) => sum + (r.frequency === 'weekly' ? r.amount * 4 : r.amount), 0);

  const monthlyInstallmentBills = installments.reduce((sum, inst) => {
    const isCompleted = inst.paidTerms >= inst.totalTerms;
    return isCompleted ? sum : sum + inst.monthlyAmount;
  }, 0);

  const effectiveRuleConfig: BudgetRuleConfig = budgetRuleConfig || DEFAULT_BUDGET_RULE_CONFIG;
  const breakdown503020 = compute503020Breakdown(
    transactions,
    categories,
    currentYearMonth,
    effectiveRuleConfig
  );

  const taxCalculation = computePhilippineIncomeTax2026(
    parseFloat(taxAnnualIncome) || 0,
    taxRegime
  );

  const budgetUsagePercent =
    totalBudgetLimit > 0 ? Math.min(100, Math.round((totalMonthlySpend / totalBudgetLimit) * 100)) : 0;

  // Handlers supporting optional resolved values directly from CalculatorKeypad
  const handleSaveBudget = (overrideVal?: number) => {
    const val = typeof overrideVal === 'number' ? overrideVal : parseFloat(budgetAmountInput);
    if (!isNaN(val) && val > 0 && selectedBudgetCatId) {
      onSetBudget?.(selectedBudgetCatId, val, budgetInterval);
      setBudgetModalOpen(false);
      setBudgetAmountInput('');
    }
  };

  const handleSaveGoal = (overrideVal?: number) => {
    const val = typeof overrideVal === 'number' ? overrideVal : parseFloat(goalTargetAmount);
    if (goalName.trim() && !isNaN(val) && val > 0) {
      onAddGoal?.({
        name: goalName.trim(),
        targetAmount: val,
        currentAmount: 0,
        targetDate: goalTargetDate.trim() || undefined,
        color: '#508A59',
      });
      setGoalModalOpen(false);
      setIsNewGoalKeypadOpen(false);
      setGoalName('');
      setGoalTargetAmount('');
      setGoalTargetDate('');
    }
  };

  const handleGoalDepositConfirm = (overrideVal?: number) => {
    if (!selectedGoal) return;
    const val = typeof overrideVal === 'number' ? overrideVal : parseFloat(depositAmountInput);
    if (isNaN(val) || val <= 0) return;

    if (goalActionTab === 'deposit') {
      onContributeGoal?.(selectedGoal.id, val, selectedFundingAccountId);
    } else if (goalActionTab === 'withdraw') {
      onContributeGoal?.(selectedGoal.id, -val, selectedFundingAccountId);
    }

    setDepositAmountInput('');
    setSelectedGoal(null);
  };

  const handleUpdateGoalConfirm = () => {
    if (!selectedGoal) return;
    const target = parseFloat(editGoalTarget);
    if (editGoalName.trim() && !isNaN(target) && target > 0) {
      onUpdateGoal?.(selectedGoal.id, {
        name: editGoalName.trim(),
        targetAmount: target,
      });
      setSelectedGoal(null);
    }
  };

  const handleDeleteGoalConfirm = () => {
    if (!selectedGoal) return;
    Alert.alert('Delete Goal', `Remove "${selectedGoal.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          onDeleteGoal?.(selectedGoal.id);
          setSelectedGoal(null);
        },
      },
    ]);
  };

  const handleSaveDebt = () => {
    const val = parseFloat(debtAmount);
    if (debtName.trim() && !isNaN(val) && val > 0) {
      onAddDebt?.({
        name: debtName.trim(),
        amount: val,
        type: debtType,
        dueDate: debtDueDate.trim() || undefined,
      });
      setDebtModalOpen(false);
      setIsDebtKeypadOpen(false);
      setDebtName('');
      setDebtAmount('');
      setDebtDueDate('');
    }
  };

  const handleSaveRecurring = () => {
    const val = parseFloat(recAmount);
    if (recName.trim() && !isNaN(val) && val > 0) {
      onAddRecurring?.({
        name: recName.trim(),
        amount: val,
        type: recType,
        accountId: recAccountId || activeAccounts[0]?.id || '',
        categoryId: categories[0]?.id || '',
        frequency: recFrequency,
        nextDueDate: getLocalDateString(),
        isActive: true,
      });
      setRecModalOpen(false);
      setIsRecKeypadOpen(false);
      setRecName('');
      setRecAmount('');
    }
  };

  const handleSaveInstallment = () => {
    const total = parseFloat(instTotalAmount);
    const terms = parseInt(instTotalTerms, 10) || 12;
    if (instName.trim() && !isNaN(total) && total > 0 && terms > 0) {
      const monthly = Math.round((total / terms) * 100) / 100;
      onAddInstallment?.({
        name: instName.trim(),
        totalAmount: total,
        monthlyAmount: monthly,
        totalTerms: terms,
        paidTerms: 0,
        accountId: instAccountId || activeAccounts[0]?.id,
        startDate: getLocalDateString(),
      });
      setInstModalOpen(false);
      setIsInstKeypadOpen(false);
      setInstName('');
      setInstTotalAmount('');
      setInstTotalTerms('12');
    }
  };

  const filterChips: Array<{ id: PlanFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: '503020', label: '50/30/20' },
    { id: 'budgets', label: `Budgets (${budgets.length})` },
    { id: 'goals', label: `Goals (${goals.length})` },
    { id: 'bills', label: `Bills (${recurring.length})` },
    { id: 'installments', label: `Installments (${installments.length})` },
    { id: 'debts', label: `Debts (${debts.filter(d => !d.closedAt).length})` },
    { id: 'lists', label: 'Lists & Notes' },
    { id: 'tax', label: 'BIR Tax' },
  ];

  const listsTotalCount = shoppingList.length + warranties.length + notes.length;

  return (
    <View style={styles.screen}>
      {/* Plan Header */}
      <View style={styles.pageHeader}>
        <Text style={styles.pageTitle}>Plan</Text>
      </View>

      {/* Filter Chips Bar */}
      <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterContent}
        >
          {filterChips.map(chip => {
            const active = activeFilter === chip.id;
            return (
              <Pressable
                key={chip.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setActiveFilter(chip.id)}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* High-Level Overview Card */}
        {activeFilter === 'all' && (
          <View style={styles.heroOverviewCard}>
            <View style={styles.heroTopRow}>
              <View>
                <Text style={styles.heroLabel}>Monthly Budget Limit</Text>
                <Text style={styles.heroAmount}>{formatCurrency(totalBudgetLimit, currency)}</Text>
              </View>
              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>{budgetUsagePercent}% Spent</Text>
              </View>
            </View>

            <View style={styles.heroProgressBarBg}>
              <View
                style={[
                  styles.heroProgressBarFill,
                  {
                    width: `${Math.min(100, budgetUsagePercent)}%`,
                    backgroundColor: budgetUsagePercent > 100 ? theme.danger : theme.primary,
                  },
                ]}
              />
            </View>

            <View style={styles.heroStatsRow}>
              <View style={styles.heroStatItem}>
                <Text style={styles.heroStatLabel}>Spent this Month</Text>
                <Text
                  style={[
                    styles.heroStatValue,
                    { color: budgetUsagePercent > 100 ? theme.danger : theme.text },
                  ]}
                >
                  {formatCurrency(totalMonthlySpend, currency)}
                </Text>
              </View>
              <View style={styles.heroStatDivider} />
              <View style={styles.heroStatItem}>
                <Text style={styles.heroStatLabel}>Recurring & Loans</Text>
                <Text style={[styles.heroStatValue, { color: theme.textSecondary }]}>
                  {formatCurrency(monthlyRecurringBills + monthlyInstallmentBills, currency)}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* SECTION: 50/30/20 RULE BREAKDOWN */}
        {(activeFilter === 'all' || activeFilter === '503020') && (
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleGroup}>
                <Ionicons name="pie-chart" size={18} color="#38BDF8" />
                <Text style={styles.sectionTitle}>50/30/20 Rule</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [styles.categoryClassifyBtn, pressed && { opacity: 0.7 }]}
                onPress={() => setCatClassificationModalOpen(true)}
                hitSlop={8}
              >
                <Ionicons name="options-outline" size={14} color={theme.info} />
                <Text style={styles.categoryClassifyBtnText}>Classify</Text>
              </Pressable>
            </View>

            <View style={styles.ruleSummaryCard}>
              <View style={styles.ruleHeroRow}>
                <View>
                  <Text style={styles.ruleHeroLabel}>Monthly Cash Flow</Text>
                  <Text style={styles.ruleHeroAmount}>
                    {breakdown503020.totalIncome > 0
                      ? formatCurrency(breakdown503020.totalIncome, currency)
                      : formatCurrency(breakdown503020.totalExpenses, currency)}
                  </Text>
                  <Text style={styles.ruleHeroSub}>
                    {breakdown503020.totalIncome > 0 ? 'Total Monthly Income' : 'Based on Monthly Outflow'}
                  </Text>
                </View>
                <View style={styles.ruleBadge}>
                  <Text style={styles.ruleBadgeText}>
                    {Math.round(effectiveRuleConfig.needsRatio * 100)}/
                    {Math.round(effectiveRuleConfig.wantsRatio * 100)}/
                    {Math.round(effectiveRuleConfig.savingsRatio * 100)}
                  </Text>
                </View>
              </View>

              <View style={styles.ruleSplitBar}>
                <View
                  style={[
                    styles.ruleSplitSegment,
                    {
                      flex: Math.max(0.05, breakdown503020.needs.actual),
                      backgroundColor: '#3B82F6',
                    },
                  ]}
                />
                <View
                  style={[
                    styles.ruleSplitSegment,
                    {
                      flex: Math.max(0.05, breakdown503020.wants.actual),
                      backgroundColor: '#F59E0B',
                    },
                  ]}
                />
                <View
                  style={[
                    styles.ruleSplitSegment,
                    {
                      flex: Math.max(0.05, breakdown503020.savings.actual),
                      backgroundColor: '#10B981',
                    },
                  ]}
                />
              </View>

              <View style={styles.pillarsGrid}>
                {[
                  {
                    name: 'Needs',
                    dot: '#3B82F6',
                    percentColor: '#93C5FD',
                    targetPct: Math.round(effectiveRuleConfig.needsRatio * 100),
                    actual: breakdown503020.needs.actual,
                    capLabel: `Cap ${formatCurrency(breakdown503020.needs.target, currency)}`,
                    pctIncome: breakdown503020.needs.percentOfIncome,
                    isBad: breakdown503020.needs.status === 'over',
                    statusText:
                      breakdown503020.needs.status === 'over'
                        ? `Over ${formatCurrency(Math.abs(breakdown503020.needs.diff), currency)}`
                        : `${formatCurrency(breakdown503020.needs.diff, currency)} left`,
                  },
                  {
                    name: 'Wants',
                    dot: '#F59E0B',
                    percentColor: '#FCD34D',
                    targetPct: Math.round(effectiveRuleConfig.wantsRatio * 100),
                    actual: breakdown503020.wants.actual,
                    capLabel: `Cap ${formatCurrency(breakdown503020.wants.target, currency)}`,
                    pctIncome: breakdown503020.wants.percentOfIncome,
                    isBad: breakdown503020.wants.status === 'over',
                    statusText:
                      breakdown503020.wants.status === 'over'
                        ? `Over ${formatCurrency(Math.abs(breakdown503020.wants.diff), currency)}`
                        : `${formatCurrency(breakdown503020.wants.diff, currency)} left`,
                  },
                  {
                    name: 'Savings',
                    dot: '#10B981',
                    percentColor: '#86EFAC',
                    targetPct: Math.round(effectiveRuleConfig.savingsRatio * 100),
                    actual: breakdown503020.savings.actual,
                    capLabel: `Goal ${formatCurrency(breakdown503020.savings.target, currency)}`,
                    pctIncome: breakdown503020.savings.percentOfIncome,
                    isBad: breakdown503020.savings.diff < 0,
                    statusText:
                      breakdown503020.savings.diff >= 0
                        ? `Surplus ${formatCurrency(breakdown503020.savings.diff, currency)}`
                        : `Deficit ${formatCurrency(Math.abs(breakdown503020.savings.diff), currency)}`,
                  },
                ].map(pillar => (
                  <View key={pillar.name} style={styles.pillarCard}>
                    <View style={styles.pillarHeader}>
                      <View style={styles.pillarTitleRow}>
                        <View style={[styles.pillarDot, { backgroundColor: pillar.dot }]} />
                        <Text style={styles.pillarName}>{pillar.name}</Text>
                      </View>
                      <Text style={styles.pillarTargetPercent}>Target {pillar.targetPct}%</Text>
                    </View>

                    <Text style={styles.pillarActual}>
                      {formatCurrency(pillar.actual, currency)}
                    </Text>
                    <Text style={styles.pillarTarget}>{pillar.capLabel}</Text>

                    <View style={styles.pillarFooter}>
                      <Text style={[styles.pillarPercent, { color: pillar.percentColor }]}>
                        {pillar.pctIncome}% of income
                      </Text>
                      <Text
                        style={[
                          styles.pillarStatusTag,
                          pillar.isBad ? { color: theme.dangerText } : { color: '#86EFAC' },
                        ]}
                      >
                        {pillar.statusText}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              <View style={styles.ruleAdviceBox}>
                <Ionicons name="information-circle-outline" size={16} color={theme.info} />
                <Text style={styles.ruleAdviceText}>
                  {breakdown503020.needs.status === 'over'
                    ? 'Needs exceed 50%. Try a temporary 70/20/10 split until fixed costs ease.'
                    : breakdown503020.wants.status === 'over'
                      ? 'Wants exceed 30%. Trimming dining or subscriptions will boost savings.'
                      : 'Spending pace sits within the 50/30/20 benchmark.'}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* SECTION 1: CATEGORY BUDGETS */}
        {(activeFilter === 'all' || activeFilter === 'budgets') && (
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleGroup}>
                <Ionicons name="pie-chart-outline" size={18} color={theme.primaryLight} />
                <Text style={styles.sectionTitle}>Category Budgets</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [styles.addSectionBtn, pressed && { opacity: 0.7 }]}
                onPress={() => setBudgetModalOpen(true)}
                hitSlop={8}
              >
                <Ionicons name="add" size={16} color={theme.primaryLight} />
                <Text style={styles.addSectionBtnText}>Set Budget</Text>
              </Pressable>
            </View>

            {budgets.length === 0 ? (
              activeFilter === 'budgets' ? (
                <View style={styles.emptyStateCard}>
                  <Ionicons name="pie-chart-outline" size={28} color={theme.textSecondary} />
                  <Text style={styles.emptyStateTitle}>No Category Budgets Set</Text>
                  <Text style={styles.emptyStateSubtitle}>
                    Set spending limits on Food, Transport, or Shopping.
                  </Text>
                </View>
              ) : (
                <Text style={styles.compactEmptyText}>No category budgets set yet.</Text>
              )
            ) : (
              budgets.map(budget => {
                const cat = categories.find(c => c.id === budget.categoryId);
                const { spent, limit, remaining, percent } = calculateBudgetProgress(
                  budget,
                  transactions,
                  currentYearMonth
                );
                const isOver = spent > limit && limit > 0;
                const catColor = cat?.color || theme.primary;

                return (
                  <View key={budget.id} style={styles.planCard}>
                    <View style={styles.cardHeaderRow}>
                      <View style={styles.catTitleGroup}>
                        <View style={[styles.iconBox, { backgroundColor: `${catColor}20` }]}>
                          <Ionicons
                            name={(cat?.icon as keyof typeof Ionicons.glyphMap) || 'pricetag-outline'}
                            size={16}
                            color={catColor}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cardTitleText}>{cat?.label || 'Budget'}</Text>
                          <Text style={styles.cardSubText}>
                            {isOver
                              ? `Exceeded by ${formatCurrency(spent - limit, currency)}`
                              : `${formatCurrency(remaining, currency)} remaining`}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.cardRightGroup}>
                        <Text style={[styles.cardAmountHighlight, isOver && { color: theme.danger }]}>
                          {formatCurrency(spent, currency)}
                        </Text>
                        <Text style={styles.cardLimitSub}>of {formatCurrency(limit, currency)}</Text>
                      </View>
                    </View>

                    <View style={styles.cardProgressBarBg}>
                      <View
                        style={[
                          styles.cardProgressBarFill,
                          {
                            width: `${Math.min(100, percent)}%`,
                            backgroundColor: isOver ? theme.danger : catColor,
                          },
                        ]}
                      />
                    </View>

                    <View style={styles.cardFooterRow}>
                      <Text style={[styles.percentLabel, isOver && { color: theme.dangerText }]}>
                        {percent}% utilized
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Pressable
                          accessibilityRole="button"
                          style={styles.cardEditAction}
                          onPress={() => {
                            setSelectedBudgetCatId(budget.categoryId);
                            setBudgetAmountInput(String(budget.amount));
                            setBudgetModalOpen(true);
                          }}
                        >
                          <Text style={styles.cardEditActionText}>Edit</Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Delete budget"
                          style={[styles.cardEditAction, { backgroundColor: theme.dangerSurface }]}
                          onPress={() => onDeleteBudget?.(budget.categoryId)}
                        >
                          <Ionicons name="trash-outline" size={14} color={theme.dangerText} />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* SECTION 2: SAVINGS GOALS */}
        {(activeFilter === 'all' || activeFilter === 'goals') && (
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleGroup}>
                <Ionicons name="flag-outline" size={18} color={theme.primaryLight} />
                <Text style={styles.sectionTitle}>Savings Goals</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [styles.addSectionBtn, pressed && { opacity: 0.7 }]}
                onPress={() => setGoalModalOpen(true)}
                hitSlop={8}
              >
                <Ionicons name="add" size={16} color={theme.primaryLight} />
                <Text style={styles.addSectionBtnText}>New Goal</Text>
              </Pressable>
            </View>

            {goals.length === 0 ? (
              activeFilter === 'goals' ? (
                <View style={styles.emptyStateCard}>
                  <Ionicons name="trophy-outline" size={28} color={theme.textSecondary} />
                  <Text style={styles.emptyStateTitle}>No Active Goals</Text>
                  <Text style={styles.emptyStateSubtitle}>
                    Create a goal for an Emergency Fund, Travel, or Gadget.
                  </Text>
                </View>
              ) : (
                <Text style={styles.compactEmptyText}>No active savings goals yet.</Text>
              )
            ) : (
              goals.map(goal => {
                const progress =
                  goal.targetAmount > 0
                    ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
                    : 0;

                return (
                  <Pressable
                    key={goal.id}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.planCard, pressed && { opacity: 0.9 }]}
                    onPress={() => openGoalSheet(goal, 'deposit')}
                  >
                    <View style={styles.cardHeaderRow}>
                      <View style={styles.catTitleGroup}>
                        <View style={[styles.iconBox, { backgroundColor: `${goal.color || theme.primary}25` }]}>
                          <Ionicons name="trophy-outline" size={16} color={goal.color || theme.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cardTitleText}>{goal.name}</Text>
                          <Text style={styles.cardSubText}>
                            {progress}% reached, {formatCurrency(Math.max(0, goal.targetAmount - goal.currentAmount), currency)} left
                          </Text>
                        </View>
                      </View>

                      <View style={styles.cardRightGroup}>
                        <Text style={styles.cardAmountHighlight}>
                          {formatCurrency(goal.currentAmount, currency)}
                        </Text>
                        <Text style={styles.cardLimitSub}>
                          target {formatCurrency(goal.targetAmount, currency)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.cardProgressBarBg}>
                      <View
                        style={[
                          styles.cardProgressBarFill,
                          { width: `${progress}%`, backgroundColor: goal.color || theme.primary },
                        ]}
                      />
                    </View>

                    <View style={styles.cardFooterRow}>
                      <Text style={styles.percentLabel}>
                        {goal.targetDate ? `Target ${goal.targetDate}` : 'Open-ended'}
                      </Text>

                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Pressable
                          accessibilityRole="button"
                          style={styles.contributeButton}
                          onPress={() => openGoalSheet(goal, 'deposit')}
                        >
                          <Ionicons name="arrow-down-circle-outline" size={14} color={theme.primaryLight} />
                          <Text style={styles.contributeButtonText}>Deposit</Text>
                        </Pressable>

                        <Pressable
                          accessibilityRole="button"
                          style={[styles.contributeButton, { backgroundColor: theme.surface2 }]}
                          onPress={() => openGoalSheet(goal, 'withdraw')}
                        >
                          <Ionicons name="arrow-up-circle-outline" size={14} color={theme.textSecondary} />
                          <Text style={[styles.contributeButtonText, { color: theme.textSecondary }]}>
                            Withdraw
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>
        )}

        {/* SECTION 3: RECURRING BILLS & SUBSCRIPTIONS */}
        {(activeFilter === 'all' || activeFilter === 'bills') && (
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleGroup}>
                <Ionicons name="repeat-outline" size={18} color={theme.primaryLight} />
                <Text style={styles.sectionTitle}>Recurring Bills</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [styles.addSectionBtn, pressed && { opacity: 0.7 }]}
                onPress={() => setRecModalOpen(true)}
                hitSlop={8}
              >
                <Ionicons name="add" size={16} color={theme.primaryLight} />
                <Text style={styles.addSectionBtnText}>Add Bill</Text>
              </Pressable>
            </View>

            {recurring.length === 0 ? (
              activeFilter === 'bills' ? (
                <View style={styles.emptyStateCard}>
                  <Ionicons name="repeat-outline" size={28} color={theme.textSecondary} />
                  <Text style={styles.emptyStateTitle}>No Recurring Items</Text>
                  <Text style={styles.emptyStateSubtitle}>
                    Track rent, internet, or subscriptions.
                  </Text>
                </View>
              ) : (
                <Text style={styles.compactEmptyText}>No recurring bills tracked yet.</Text>
              )
            ) : (
              recurring.map(rec => {
                const isExpense = rec.type === 'expense';
                const acc = accounts.find(a => a.id === rec.accountId);
                return (
                  <View key={rec.id} style={[styles.planCard, !rec.isActive && { opacity: 0.65 }]}>
                    <View style={styles.cardHeaderRow}>
                      <View style={styles.catTitleGroup}>
                        <View
                          style={[
                            styles.iconBox,
                            { backgroundColor: isExpense ? theme.dangerSurface : theme.primarySoft },
                          ]}
                        >
                          <Ionicons
                            name={isExpense ? 'arrow-up-outline' : 'arrow-down-outline'}
                            size={16}
                            color={isExpense ? theme.dangerText : theme.primaryLight}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cardTitleText}>{rec.name}</Text>
                          <Text style={styles.cardSubText}>
                            {rec.frequency.charAt(0).toUpperCase() + rec.frequency.slice(1)}, {acc ? acc.name : 'Any account'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.cardRightGroup}>
                        <Text
                          style={[
                            styles.cardAmountHighlight,
                            { color: isExpense ? theme.danger : theme.primaryLight },
                          ]}
                        >
                          {isExpense ? '-' : '+'}
                          {formatCurrency(rec.amount, currency)}
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                          {rec.isActive && onLogRecurringNow && (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`Log ${rec.name} now`}
                              style={[styles.statusTogglePill, { backgroundColor: theme.primarySoft }]}
                              onPress={() => onLogRecurringNow(rec.id)}
                            >
                              <Text style={[styles.statusToggleText, { color: theme.primaryLight }]}>
                                Log
                              </Text>
                            </Pressable>
                          )}
                          <Pressable
                            accessibilityRole="button"
                            style={[styles.statusTogglePill, !rec.isActive && styles.statusTogglePillPaused]}
                            onPress={() => onToggleRecurring?.(rec.id)}
                          >
                            <Text
                              style={[
                                styles.statusToggleText,
                                !rec.isActive && { color: theme.textSecondary },
                              ]}
                            >
                              {rec.isActive ? 'Active' : 'Paused'}
                            </Text>
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Delete recurring bill"
                            style={[styles.statusTogglePill, { backgroundColor: theme.dangerSurface }]}
                            onPress={() => onDeleteRecurring?.(rec.id)}
                          >
                            <Ionicons name="trash-outline" size={13} color={theme.dangerText} />
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* SECTION 4: INSTALLMENTS & LOANS */}
        {(activeFilter === 'all' || activeFilter === 'installments') && (
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleGroup}>
                <Ionicons name="card-outline" size={18} color={theme.primaryLight} />
                <Text style={styles.sectionTitle}>Installments</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [styles.addSectionBtn, pressed && { opacity: 0.7 }]}
                onPress={() => setInstModalOpen(true)}
                hitSlop={8}
              >
                <Ionicons name="add" size={16} color={theme.primaryLight} />
                <Text style={styles.addSectionBtnText}>Add Plan</Text>
              </Pressable>
            </View>

            {installments.length === 0 ? (
              activeFilter === 'installments' ? (
                <View style={styles.emptyStateCard}>
                  <Ionicons name="card-outline" size={28} color={theme.textSecondary} />
                  <Text style={styles.emptyStateTitle}>No Installment Plans</Text>
                  <Text style={styles.emptyStateSubtitle}>
                    Track 0% card purchases or loans term by term.
                  </Text>
                </View>
              ) : (
                <Text style={styles.compactEmptyText}>No installment plans yet.</Text>
              )
            ) : (
              installments.map(inst => {
                const isCompleted = inst.paidTerms >= inst.totalTerms;
                const progress = Math.min(
                  100,
                  Math.round((inst.paidTerms / inst.totalTerms) * 100)
                );

                return (
                  <View key={inst.id} style={[styles.planCard, isCompleted && { opacity: 0.65 }]}>
                    <View style={styles.cardHeaderRow}>
                      <View style={styles.catTitleGroup}>
                        <View style={[styles.iconBox, { backgroundColor: '#152A38' }]}>
                          <Ionicons name="card-outline" size={16} color={theme.info} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cardTitleText}>{inst.name}</Text>
                          <Text style={styles.cardSubText}>
                            {inst.paidTerms} of {inst.totalTerms} paid, {formatCurrency(inst.monthlyAmount, currency)}/mo
                          </Text>
                        </View>
                      </View>

                      <View style={styles.cardRightGroup}>
                        <Text style={styles.cardAmountHighlight}>
                          {formatCurrency(inst.totalAmount, currency)}
                        </Text>
                        <Text style={styles.cardLimitSub}>
                          {isCompleted
                            ? 'Completed'
                            : `${formatCurrency(Math.max(0, inst.totalAmount - inst.paidTerms * inst.monthlyAmount), currency)} left`}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.cardProgressBarBg}>
                      <View
                        style={[
                          styles.cardProgressBarFill,
                          { width: `${progress}%`, backgroundColor: isCompleted ? theme.success : '#38BDF8' },
                        ]}
                      />
                    </View>

                    <View style={styles.cardFooterRow}>
                      <Text style={styles.percentLabel}>{progress}% amortized</Text>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        {!isCompleted && (
                          <Pressable
                            accessibilityRole="button"
                            style={styles.contributeButton}
                            onPress={() => onIncrementInstallment?.(inst.id)}
                          >
                            <Ionicons name="checkmark-circle-outline" size={14} color={theme.primaryLight} />
                            <Text style={styles.contributeButtonText}>+1 Term</Text>
                          </Pressable>
                        )}
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Delete installment"
                          style={[styles.cardEditAction, { backgroundColor: theme.dangerSurface }]}
                          onPress={() => onDeleteInstallment?.(inst.id)}
                        >
                          <Ionicons name="trash-outline" size={14} color={theme.dangerText} />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* SECTION 5: DEBTS & RECEIVABLES */}
        {(activeFilter === 'all' || activeFilter === 'debts') && (
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleGroup}>
                <Ionicons name="swap-horizontal-outline" size={18} color={theme.primaryLight} />
                <Text style={styles.sectionTitle}>Debts & Receivables</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [styles.addSectionBtn, pressed && { opacity: 0.7 }]}
                onPress={() => setDebtModalOpen(true)}
                hitSlop={8}
              >
                <Ionicons name="add" size={16} color={theme.primaryLight} />
                <Text style={styles.addSectionBtnText}>Add Entry</Text>
              </Pressable>
            </View>

            {debts.length === 0 ? (
              activeFilter === 'debts' ? (
                <View style={styles.emptyStateCard}>
                  <Ionicons name="receipt-outline" size={28} color={theme.textSecondary} />
                  <Text style={styles.emptyStateTitle}>No Outstanding Debts</Text>
                  <Text style={styles.emptyStateSubtitle}>
                    Keep track of money you owe or money lent to others.
                  </Text>
                </View>
              ) : (
                <Text style={styles.compactEmptyText}>No open debts or receivables.</Text>
              )
            ) : (
              debts.map(debt => {
                const isClosed = Boolean(debt.closedAt);
                const isDebt = debt.type === 'debt';

                return (
                  <View key={debt.id} style={[styles.planCard, isClosed && { opacity: 0.55 }]}>
                    <View style={styles.cardHeaderRow}>
                      <View style={styles.catTitleGroup}>
                        <View
                          style={[
                            styles.iconBox,
                            { backgroundColor: isDebt ? theme.dangerSurface : '#152A38' },
                          ]}
                        >
                          <Ionicons
                            name={isDebt ? 'arrow-down-circle-outline' : 'arrow-up-circle-outline'}
                            size={16}
                            color={isDebt ? theme.dangerText : theme.info}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.cardTitleText, isClosed && styles.strikethrough]}>
                            {debt.name}
                          </Text>
                          <Text style={styles.cardSubText}>
                            {isDebt ? 'You Owe' : 'Owed to You'}
                            {debt.dueDate ? `, due ${debt.dueDate}` : ''}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.cardRightGroup}>
                        <Text
                          style={[
                            styles.cardAmountHighlight,
                            { color: isDebt ? theme.danger : theme.info },
                          ]}
                        >
                          {formatCurrency(debt.amount, currency)}
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                          <Pressable
                            accessibilityRole="button"
                            style={[styles.statusTogglePill, isClosed && styles.statusTogglePillPaused]}
                            onPress={() => onToggleDebt?.(debt.id)}
                          >
                            <Text
                              style={[
                                styles.statusToggleText,
                                isClosed && { color: theme.textSecondary },
                              ]}
                            >
                              {isClosed ? 'Settled' : 'Settle'}
                            </Text>
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Delete debt entry"
                            style={[styles.statusTogglePill, { backgroundColor: theme.dangerSurface }]}
                            onPress={() => onDeleteDebt?.(debt.id)}
                          >
                            <Ionicons name="trash-outline" size={13} color={theme.dangerText} />
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* SECTION 6: SHOPPING LIST, WARRANTIES & NOTES */}
        {(activeFilter === 'lists' || (activeFilter === 'all' && listsTotalCount > 0)) && (
          <PlanListsSection
            shoppingList={shoppingList}
            warranties={warranties}
            notes={notes}
            currency={currency}
            onAddShoppingItem={onAddShoppingItem}
            onToggleShoppingItem={onToggleShoppingItem}
            onAddWarranty={onAddWarranty}
            onSaveNote={onSaveNote}
          />
        )}

        {/* SECTION 7: BIR 2026 INCOME TAX ESTIMATOR */}
        {(activeFilter === 'all' || activeFilter === 'tax') && (
          <View style={styles.sectionWrap}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleGroup}>
                <Ionicons name="calculator-outline" size={18} color={theme.primaryLight} />
                <Text style={styles.sectionTitle}>BIR 2026 Tax Estimator</Text>
              </View>
            </View>

            <View style={styles.planCard}>
              <View style={styles.taxResultBanner}>
                <Text style={styles.taxBannerLabel}>Estimated Annual Tax</Text>
                <Text style={styles.taxBannerAmount}>
                  {taxCalculation.taxDue !== null
                    ? formatCurrency(taxCalculation.taxDue, 'PHP')
                    : '₱0.00'}
                </Text>
                <Text style={styles.taxBannerSub}>
                  Monthly{' '}
                  {taxCalculation.monthlyEquivalent !== null
                    ? formatCurrency(taxCalculation.monthlyEquivalent, 'PHP')
                    : '₱0.00'}
                  , Effective Rate{' '}
                  {taxCalculation.effectiveRate
                    ? `${(taxCalculation.effectiveRate * 100).toFixed(1)}%`
                    : '0%'}
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                style={styles.taxIncomeTouchCard}
                onPress={() => setTaxCalculatorModalOpen(true)}
              >
                <View>
                  <Text style={styles.taxIncomeTouchSub}>Annual Taxable Income (PHP)</Text>
                  <Text style={styles.taxIncomeTouchValue}>
                    ₱{formatNumberWithCommas(taxAnnualIncome || '0')}
                  </Text>
                </View>
                <View style={styles.taxCalcBadge}>
                  <Ionicons name="keypad-outline" size={16} color={theme.primaryLight} />
                  <Text style={styles.taxCalcBadgeText}>Edit</Text>
                </View>
              </Pressable>

              <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Tax Regime</Text>
              <View style={styles.regimeRow}>
                <Pressable
                  accessibilityRole="button"
                  style={[styles.regimeBtn, taxRegime === 'compensation' && styles.regimeBtnActive]}
                  onPress={() => setTaxRegime('compensation')}
                >
                  <Text
                    style={[
                      styles.regimeBtnText,
                      taxRegime === 'compensation' && styles.regimeBtnTextActive,
                    ]}
                  >
                    Employed (Graduated)
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  style={[
                    styles.regimeBtn,
                    taxRegime === 'self-employed-8' && styles.regimeBtnActive,
                  ]}
                  onPress={() => setTaxRegime('self-employed-8')}
                >
                  <Text
                    style={[
                      styles.regimeBtnText,
                      taxRegime === 'self-employed-8' && styles.regimeBtnTextActive,
                    ]}
                  >
                    8% Self-Employed
                  </Text>
                </Pressable>
              </View>

              <View style={styles.taxFormulaBox}>
                <Text style={styles.taxFormulaTitle}>Rule Basis</Text>
                <Text style={styles.taxFormulaBody}>{taxCalculation.formulaLabel}</Text>
                {taxCalculation.statusMessage ? (
                  <Text style={styles.taxFormulaSub}>{taxCalculation.statusMessage}</Text>
                ) : null}
              </View>
            </View>
          </View>
        )}

        <View style={{ height: bottomInset + 120 }} />
      </ScrollView>

      {/* ================= FULL-SCREEN SHEETS ================= */}

      {/* BIR Tax Keypad */}
      <FullScreenSheet
        visible={taxCalculatorModalOpen}
        title="Annual Taxable Income"
        onClose={() => setTaxCalculatorModalOpen(false)}
        footer={
          <CalculatorKeypad
            currency="PHP"
            initialValue={taxAnnualIncome || '600000'}
            showPreview={false}
            compact
            onValueChange={(_val, cur) => setTaxAnnualIncome(cur)}
            showFooterAction
            footerActionLabel="Apply Tax Income"
            onFooterActionPress={resolvedVal => {
              setTaxAnnualIncome(String(resolvedVal));
              setTaxCalculatorModalOpen(false);
            }}
          />
        }
      >
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <AmountHero
            label="Annual Gross (PHP)"
            value={taxAnnualIncome}
            currency="PHP"
            isActive
            onPress={() => {}}
          />
        </View>
      </FullScreenSheet>

      {/* Goal Manage / Deposit / Withdraw / Edit Sheet */}
      <FullScreenSheet
        visible={Boolean(selectedGoal)}
        title={selectedGoal?.name || 'Goal'}
        onClose={() => {
          setSelectedGoal(null);
          setIsEditGoalKeypadOpen(false);
        }}
        rightSlot={
          goalActionTab === 'edit' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete goal"
              style={styles.headerDeleteCircle}
              onPress={handleDeleteGoalConfirm}
            >
              <Ionicons name="trash-outline" size={18} color={theme.dangerText} />
            </Pressable>
          ) : undefined
        }
        footer={
          goalActionTab === 'edit' ? (
            isEditGoalKeypadOpen ? (
              <CalculatorKeypad
                compact
                showPreview={false}
                initialValue={editGoalTarget || '0'}
                onValueChange={(_val, cur) => setEditGoalTarget(cur)}
                showFooterAction
                footerActionLabel="Done"
                onFooterActionPress={val => {
                  setEditGoalTarget(String(val));
                  setIsEditGoalKeypadOpen(false);
                }}
                onHidePress={() => setIsEditGoalKeypadOpen(false)}
              />
            ) : (
              <Pressable
                accessibilityRole="button"
                style={styles.primaryActionBtn}
                onPress={handleUpdateGoalConfirm}
              >
                <Text style={styles.primaryActionBtnText}>Save Changes</Text>
              </Pressable>
            )
          ) : (
            <CalculatorKeypad
              compact
              showPreview={false}
              initialValue={depositAmountInput || '0'}
              onValueChange={(_val, cur, expr) => {
                setDepositAmountInput(cur);
                setDepositExpression(expr);
              }}
              showFooterAction
              footerActionLabel={goalActionTab === 'deposit' ? 'Confirm Deposit' : 'Confirm Withdrawal'}
              onFooterActionPress={resolvedVal => handleGoalDepositConfirm(resolvedVal)}
            />
          )
        }
      >
        <View style={styles.goalActionSwitcher}>
          {(
            [
              { id: 'deposit', label: 'Deposit' },
              { id: 'withdraw', label: 'Withdraw' },
              { id: 'edit', label: 'Edit Goal' },
            ] as const
          ).map(tab => {
            const active = goalActionTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={[styles.switcherBtn, active && styles.switcherBtnActive]}
                onPress={() => {
                  setGoalActionTab(tab.id);
                  setIsEditGoalKeypadOpen(false);
                }}
              >
                <Text style={[styles.switcherBtnText, active && styles.switcherBtnTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {goalActionTab === 'edit' ? (
          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={styles.sheetScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <AmountHero
              label="Target Amount"
              value={editGoalTarget}
              currency={currency}
              isActive={isEditGoalKeypadOpen}
              onPress={() => {
                Keyboard.dismiss();
                setIsEditGoalKeypadOpen(true);
              }}
            />

            <Text style={styles.fieldLabel}>Goal Title</Text>
            <TextInput
              style={styles.formInput}
              value={editGoalName}
              onChangeText={setEditGoalName}
              placeholder="Goal Title"
              placeholderTextColor={theme.placeholder}
              onFocus={() => setIsEditGoalKeypadOpen(false)}
            />
          </ScrollView>
        ) : (
          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={styles.sheetScrollContent}
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.goalProgressCaption}>
              Saved {formatCurrency(selectedGoal?.currentAmount || 0, currency)} of{' '}
              {formatCurrency(selectedGoal?.targetAmount || 0, currency)}
            </Text>

            <AmountHero
              label={goalActionTab === 'deposit' ? 'Deposit Amount' : 'Withdrawal Amount'}
              value={depositAmountInput}
              currency={currency}
              expression={depositExpression}
              isActive
              onPress={() => {}}
            />

            <View style={styles.quickChipsRow}>
              {[500, 1000, 2500, 5000].map(amt => (
                <Pressable
                  key={amt}
                  accessibilityRole="button"
                  style={styles.presetChip}
                  onPress={() => {
                    const curr = parseFloat(depositAmountInput) || 0;
                    setDepositAmountInput(String(curr + amt));
                    setDepositExpression('');
                  }}
                >
                  <Text style={styles.presetChipText}>+{amt.toLocaleString()}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>
              {goalActionTab === 'deposit' ? 'From Account' : 'To Account'}
            </Text>
            <View style={styles.wrappedChipGrid}>
              {activeAccounts.map(acc => {
                const isSelected = selectedFundingAccountId === acc.id;
                return (
                  <Pressable
                    key={acc.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    style={[styles.accPill, isSelected && styles.accPillActive]}
                    onPress={() => setSelectedFundingAccountId(acc.id)}
                  >
                    <View style={[styles.accDot, { backgroundColor: acc.color }]} />
                    <Text style={[styles.accPillText, isSelected && styles.accPillTextActive]}>
                      {acc.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        )}
      </FullScreenSheet>

      {/* Set Category Budget Sheet */}
      <FullScreenSheet
        visible={budgetModalOpen}
        title="Set Category Budget"
        onClose={() => setBudgetModalOpen(false)}
        footer={
          <CalculatorKeypad
            compact
            showPreview={false}
            initialValue={budgetAmountInput || '0'}
            onValueChange={(_val, cur) => setBudgetAmountInput(cur)}
            showFooterAction
            footerActionLabel="Save Budget"
            onFooterActionPress={resolvedVal => handleSaveBudget(resolvedVal)}
          />
        }
      >
        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={styles.sheetScrollContent}
          showsVerticalScrollIndicator={false}
        >
          <AmountHero
            label="Spending Limit"
            value={budgetAmountInput}
            currency={currency}
            isActive
            onPress={() => {}}
          />

          <Text style={styles.fieldLabel}>Interval</Text>
          <View style={[styles.regimeRow, { marginBottom: 18 }]}>
            {(['monthly', 'weekly', 'yearly'] as const).map(inv => (
              <Pressable
                key={inv}
                accessibilityRole="button"
                style={[styles.regimeBtn, budgetInterval === inv && styles.regimeBtnActive]}
                onPress={() => setBudgetInterval(inv)}
              >
                <Text
                  style={[
                    styles.regimeBtnText,
                    budgetInterval === inv && styles.regimeBtnTextActive,
                  ]}
                >
                  {inv.charAt(0).toUpperCase() + inv.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.fieldLabel}>Category</Text>
          <View style={styles.wrappedChipGrid}>
            {expenseCategories.map(c => {
              const isSelected = selectedBudgetCatId === c.id;
              return (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  style={[
                    styles.catChip,
                    isSelected && {
                      backgroundColor: `${c.color || theme.primary}22`,
                      borderColor: c.color || theme.primary,
                    },
                  ]}
                  onPress={() => setSelectedBudgetCatId(c.id)}
                >
                  <Text style={[styles.catChipText, isSelected && { color: '#FFFFFF', fontWeight: '700' }]}>
                    {c.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </FullScreenSheet>

      {/* New Goal Sheet */}
      <FullScreenSheet
        visible={goalModalOpen}
        title="New Savings Goal"
        onClose={() => {
          setGoalModalOpen(false);
          setIsNewGoalKeypadOpen(false);
        }}
        footer={
          isNewGoalKeypadOpen ? (
            <CalculatorKeypad
              compact
              showPreview={false}
              initialValue={goalTargetAmount || '0'}
              onValueChange={(_val, cur) => setGoalTargetAmount(cur)}
              showFooterAction
              footerActionLabel="Done"
              onFooterActionPress={val => {
                setGoalTargetAmount(String(val));
                setIsNewGoalKeypadOpen(false);
              }}
              onHidePress={() => setIsNewGoalKeypadOpen(false)}
            />
          ) : (
            <Pressable
              accessibilityRole="button"
              style={styles.primaryActionBtn}
              onPress={() => handleSaveGoal()}
            >
              <Text style={styles.primaryActionBtnText}>Create Goal</Text>
            </Pressable>
          )
        }
      >
        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={styles.sheetScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <AmountHero
            label="Target Amount"
            value={goalTargetAmount}
            currency={currency}
            isActive={isNewGoalKeypadOpen}
            onPress={() => {
              Keyboard.dismiss();
              setIsNewGoalKeypadOpen(true);
            }}
          />

          <Text style={styles.fieldLabel}>Goal Name</Text>
          <TextInput
            style={[styles.formInput, { marginBottom: 14 }]}
            placeholder="e.g. Emergency Fund, Japan Trip"
            placeholderTextColor={theme.placeholder}
            value={goalName}
            onChangeText={setGoalName}
            onFocus={() => setIsNewGoalKeypadOpen(false)}
          />

          <Text style={styles.fieldLabel}>Target Date (Optional)</Text>
          <TextInput
            style={styles.formInput}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={theme.placeholder}
            value={goalTargetDate}
            onChangeText={setGoalTargetDate}
            onFocus={() => setIsNewGoalKeypadOpen(false)}
          />
        </ScrollView>
      </FullScreenSheet>

      {/* Add Debt / Receivable Sheet */}
      <FullScreenSheet
        visible={debtModalOpen}
        title="Track Debt or Receivable"
        onClose={() => {
          setDebtModalOpen(false);
          setIsDebtKeypadOpen(false);
        }}
        footer={
          isDebtKeypadOpen ? (
            <CalculatorKeypad
              compact
              showPreview={false}
              initialValue={debtAmount || '0'}
              onValueChange={(_val, cur) => setDebtAmount(cur)}
              showFooterAction
              footerActionLabel="Done"
              onFooterActionPress={val => {
                setDebtAmount(String(val));
                setIsDebtKeypadOpen(false);
              }}
              onHidePress={() => setIsDebtKeypadOpen(false)}
            />
          ) : (
            <Pressable
              accessibilityRole="button"
              style={styles.primaryActionBtn}
              onPress={handleSaveDebt}
            >
              <Text style={styles.primaryActionBtnText}>Save Entry</Text>
            </Pressable>
          )
        }
      >
        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={styles.sheetScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.regimeRow, { marginBottom: 10 }]}>
            <Pressable
              accessibilityRole="button"
              style={[styles.regimeBtn, debtType === 'debt' && styles.regimeBtnActive]}
              onPress={() => setDebtType('debt')}
            >
              <Text style={[styles.regimeBtnText, debtType === 'debt' && styles.regimeBtnTextActive]}>
                I Owe Money
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={[styles.regimeBtn, debtType === 'receivable' && styles.regimeBtnActive]}
              onPress={() => setDebtType('receivable')}
            >
              <Text
                style={[
                  styles.regimeBtnText,
                  debtType === 'receivable' && styles.regimeBtnTextActive,
                ]}
              >
                Owed to Me
              </Text>
            </Pressable>
          </View>

          <AmountHero
            label="Amount"
            value={debtAmount}
            currency={currency}
            isActive={isDebtKeypadOpen}
            onPress={() => {
              Keyboard.dismiss();
              setIsDebtKeypadOpen(true);
            }}
          />

          <Text style={styles.fieldLabel}>Person or Description</Text>
          <TextInput
            style={[styles.formInput, { marginBottom: 14 }]}
            placeholder="e.g. Juan, Maya Loan"
            placeholderTextColor={theme.placeholder}
            value={debtName}
            onChangeText={setDebtName}
            onFocus={() => setIsDebtKeypadOpen(false)}
          />

          <Text style={styles.fieldLabel}>Due Date (Optional)</Text>
          <TextInput
            style={styles.formInput}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={theme.placeholder}
            value={debtDueDate}
            onChangeText={setDebtDueDate}
            onFocus={() => setIsDebtKeypadOpen(false)}
          />
        </ScrollView>
      </FullScreenSheet>

      {/* Add Recurring Bill / Subscription Sheet */}
      <FullScreenSheet
        visible={recModalOpen}
        title="Add Recurring Item"
        onClose={() => {
          setRecModalOpen(false);
          setIsRecKeypadOpen(false);
        }}
        footer={
          isRecKeypadOpen ? (
            <CalculatorKeypad
              compact
              showPreview={false}
              initialValue={recAmount || '0'}
              onValueChange={(_val, cur) => setRecAmount(cur)}
              showFooterAction
              footerActionLabel="Done"
              onFooterActionPress={val => {
                setRecAmount(String(val));
                setIsRecKeypadOpen(false);
              }}
              onHidePress={() => setIsRecKeypadOpen(false)}
            />
          ) : (
            <Pressable
              accessibilityRole="button"
              style={styles.primaryActionBtn}
              onPress={handleSaveRecurring}
            >
              <Text style={styles.primaryActionBtnText}>Save Recurring</Text>
            </Pressable>
          )
        }
      >
        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={styles.sheetScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.regimeRow, { marginBottom: 10 }]}>
            <Pressable
              accessibilityRole="button"
              style={[styles.regimeBtn, recType === 'expense' && styles.regimeBtnActive]}
              onPress={() => setRecType('expense')}
            >
              <Text
                style={[styles.regimeBtnText, recType === 'expense' && styles.regimeBtnTextActive]}
              >
                Bill / Expense
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              style={[styles.regimeBtn, recType === 'income' && styles.regimeBtnActive]}
              onPress={() => setRecType('income')}
            >
              <Text
                style={[styles.regimeBtnText, recType === 'income' && styles.regimeBtnTextActive]}
              >
                Recurring Income
              </Text>
            </Pressable>
          </View>

          <AmountHero
            label="Amount"
            value={recAmount}
            currency={currency}
            isActive={isRecKeypadOpen}
            onPress={() => {
              Keyboard.dismiss();
              setIsRecKeypadOpen(true);
            }}
          />

          <Text style={styles.fieldLabel}>Title</Text>
          <TextInput
            style={[styles.formInput, { marginBottom: 14 }]}
            placeholder="e.g. Fiber Wifi, Rent, Netflix"
            placeholderTextColor={theme.placeholder}
            value={recName}
            onChangeText={setRecName}
            onFocus={() => setIsRecKeypadOpen(false)}
          />

          <Text style={styles.fieldLabel}>Frequency</Text>
          <View style={styles.regimeRow}>
            {(['monthly', 'weekly'] as const).map(freq => (
              <Pressable
                key={freq}
                accessibilityRole="button"
                style={[styles.regimeBtn, recFrequency === freq && styles.regimeBtnActive]}
                onPress={() => setRecFrequency(freq)}
              >
                <Text
                  style={[
                    styles.regimeBtnText,
                    recFrequency === freq && styles.regimeBtnTextActive,
                  ]}
                >
                  {freq.charAt(0).toUpperCase() + freq.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </FullScreenSheet>

      {/* Add Installment Plan Sheet */}
      <FullScreenSheet
        visible={instModalOpen}
        title="Add Installment Plan"
        onClose={() => {
          setInstModalOpen(false);
          setIsInstKeypadOpen(false);
        }}
        footer={
          isInstKeypadOpen ? (
            <CalculatorKeypad
              compact
              showPreview={false}
              initialValue={instTotalAmount || '0'}
              onValueChange={(_val, cur) => setInstTotalAmount(cur)}
              showFooterAction
              footerActionLabel="Done"
              onFooterActionPress={val => {
                setInstTotalAmount(String(val));
                setIsInstKeypadOpen(false);
              }}
              onHidePress={() => setIsInstKeypadOpen(false)}
            />
          ) : (
            <Pressable
              accessibilityRole="button"
              style={styles.primaryActionBtn}
              onPress={handleSaveInstallment}
            >
              <Text style={styles.primaryActionBtnText}>Save Plan</Text>
            </Pressable>
          )
        }
      >
        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={styles.sheetScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <AmountHero
            label="Total Plan Amount"
            value={instTotalAmount}
            currency={currency}
            isActive={isInstKeypadOpen}
            onPress={() => {
              Keyboard.dismiss();
              setIsInstKeypadOpen(true);
            }}
          />

          <Text style={styles.fieldLabel}>Item Name</Text>
          <TextInput
            style={[styles.formInput, { marginBottom: 14 }]}
            placeholder="e.g. MacBook Pro, Phone"
            placeholderTextColor={theme.placeholder}
            value={instName}
            onChangeText={setInstName}
            onFocus={() => setIsInstKeypadOpen(false)}
          />

          <Text style={styles.fieldLabel}>Amortization Terms</Text>
          <View style={styles.wrappedChipGrid}>
            {['3', '6', '12', '18', '24', '36'].map(term => (
              <Pressable
                key={term}
                accessibilityRole="button"
                style={[styles.termChip, instTotalTerms === term && styles.regimeBtnActive]}
                onPress={() => setInstTotalTerms(term)}
              >
                <Text
                  style={[styles.regimeBtnText, instTotalTerms === term && styles.regimeBtnTextActive]}
                >
                  {term} mos
                </Text>
              </Pressable>
            ))}
          </View>

          {parseFloat(instTotalAmount) > 0 && (
            <View style={styles.instSummaryBanner}>
              <Text style={styles.instSummaryLabel}>Estimated Monthly Payment</Text>
              <Text style={styles.instSummaryAmount}>
                {formatCurrency(
                  (parseFloat(instTotalAmount) || 0) / (parseInt(instTotalTerms, 10) || 12),
                  currency
                )}{' '}
                / month
              </Text>
            </View>
          )}
        </ScrollView>
      </FullScreenSheet>

      {/* Classify Categories Sheet for 50/30/20 */}
      <FullScreenSheet
        visible={catClassificationModalOpen}
        title="Classify Categories"
        onClose={() => setCatClassificationModalOpen(false)}
        footer={
          <Pressable
            accessibilityRole="button"
            style={styles.primaryActionBtn}
            onPress={() => setCatClassificationModalOpen(false)}
          >
            <Text style={styles.primaryActionBtnText}>Done</Text>
          </Pressable>
        }
      >
        <ScrollView
          style={styles.sheetScroll}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
          showsVerticalScrollIndicator={false}
        >
          {expenseCategories.map(cat => {
            const currentClass = inferCategoryClassification(cat);
            return (
              <View key={cat.id} style={styles.classifyRow}>
                <View style={styles.classifyLeft}>
                  <View style={[styles.classifyIconBox, { backgroundColor: `${cat.color}20` }]}>
                    <Ionicons
                      name={(cat.icon as keyof typeof Ionicons.glyphMap) || 'pricetag-outline'}
                      size={16}
                      color={cat.color}
                    />
                  </View>
                  <Text style={styles.classifyCatName} numberOfLines={1}>
                    {cat.label}
                  </Text>
                </View>

                <View style={styles.classifyPillsRow}>
                  {(
                    [
                      { id: 'needs', label: 'Needs', activeStyle: styles.classifyOptionNeeds },
                      { id: 'wants', label: 'Wants', activeStyle: styles.classifyOptionWants },
                      { id: 'savings', label: 'Savings', activeStyle: styles.classifyOptionSavings },
                    ] as const
                  ).map(opt => {
                    const active = currentClass === opt.id;
                    return (
                      <Pressable
                        key={opt.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        style={[styles.classifyOptionPill, active && opt.activeStyle]}
                        onPress={() => onUpdateCategoryClassification?.(cat.id, opt.id)}
                      >
                        <Text
                          style={[
                            styles.classifyOptionText,
                            active && styles.classifyOptionTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </ScrollView>
      </FullScreenSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.background,
  },
  pageHeader: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 6,
  },
  pageTitle: {
    fontSize: typography.title1.fontSize,
    lineHeight: typography.title1.lineHeight,
    fontWeight: typography.title1.fontWeight,
    color: theme.text,
    letterSpacing: -0.4,
  },
  filterBar: {
    paddingVertical: 8,
  },
  filterContent: {
    paddingHorizontal: 18,
    gap: 8,
  },
  filterChip: {
    minHeight: 42,
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: theme.surface1,
  },
  filterChipActive: {
    backgroundColor: theme.primaryPressed,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.textSecondary,
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  heroOverviewCard: {
    backgroundColor: theme.surface1,
    borderRadius: 22,
    padding: 18,
    marginBottom: 22,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  heroLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.textSecondary,
  },
  heroAmount: {
    fontSize: 28,
    fontWeight: '800',
    color: theme.text,
    marginTop: 2,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  heroBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: theme.primarySoft,
  },
  heroBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.primaryLight,
  },
  heroProgressBarBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.surface2,
    overflow: 'hidden',
    marginBottom: 16,
  },
  heroProgressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  heroStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.divider,
  },
  heroStatItem: {
    flex: 1,
  },
  heroStatLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.textSecondary,
  },
  heroStatValue: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  heroStatDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
    backgroundColor: theme.divider,
    marginHorizontal: 14,
  },
  sectionWrap: {
    marginBottom: 24,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: theme.text,
    letterSpacing: -0.3,
  },
  addSectionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: theme.primarySoft,
  },
  addSectionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.primaryLight,
  },
  compactEmptyText: {
    fontSize: 13,
    color: theme.textSecondary,
    paddingVertical: 4,
  },
  emptyStateCard: {
    backgroundColor: theme.surface1,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emptyStateTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.text,
    marginTop: 4,
  },
  emptyStateSubtitle: {
    fontSize: 13,
    color: theme.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  planCard: {
    backgroundColor: theme.surface1,
    borderRadius: 18,
    padding: 16,
    marginBottom: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  catTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 8,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitleText: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.text,
  },
  cardSubText: {
    fontSize: 12,
    color: theme.textSecondary,
    marginTop: 2,
  },
  cardRightGroup: {
    alignItems: 'flex-end',
  },
  cardAmountHighlight: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.text,
    fontVariant: ['tabular-nums'],
  },
  cardLimitSub: {
    fontSize: 11,
    color: theme.textSecondary,
    marginTop: 2,
  },
  cardProgressBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.surface2,
    overflow: 'hidden',
    marginBottom: 10,
  },
  cardProgressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  cardFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  percentLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.textSecondary,
  },
  cardEditAction: {
    minHeight: 38,
    minWidth: 38,
    paddingHorizontal: 12,
    borderRadius: 9,
    backgroundColor: theme.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardEditActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.textSecondary,
  },
  contributeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: theme.primarySoft,
  },
  contributeButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.primaryLight,
  },
  statusTogglePill: {
    minHeight: 38,
    minWidth: 38,
    paddingHorizontal: 11,
    borderRadius: 9,
    backgroundColor: theme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusTogglePillPaused: {
    backgroundColor: theme.surface2,
  },
  statusToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.primaryLight,
  },
  strikethrough: {
    textDecorationLine: 'line-through',
    color: theme.textSecondary,
  },
  /* 50/30/20 Rule Styles */
  categoryClassifyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: '#152A38',
  },
  categoryClassifyBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.info,
  },
  ruleSummaryCard: {
    backgroundColor: theme.surface1,
    borderRadius: 20,
    padding: 16,
    gap: 14,
  },
  ruleHeroRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  ruleHeroLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.textSecondary,
  },
  ruleHeroAmount: {
    fontSize: 24,
    fontWeight: '800',
    color: theme.text,
    letterSpacing: -0.5,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  ruleHeroSub: {
    fontSize: 12,
    color: theme.textSecondary,
    marginTop: 2,
  },
  ruleBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: '#152A38',
  },
  ruleBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: theme.info,
  },
  ruleSplitBar: {
    flexDirection: 'row',
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: theme.surface2,
    gap: 2,
  },
  ruleSplitSegment: {
    height: '100%',
  },
  pillarsGrid: {
    gap: 10,
  },
  pillarCard: {
    backgroundColor: theme.surface2,
    borderRadius: 14,
    padding: 13,
  },
  pillarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  pillarTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pillarDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  pillarName: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.text,
  },
  pillarTargetPercent: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.textSecondary,
  },
  pillarActual: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.text,
    fontVariant: ['tabular-nums'],
  },
  pillarTarget: {
    fontSize: 12,
    color: theme.textSecondary,
    marginTop: 2,
  },
  pillarFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.divider,
  },
  pillarPercent: {
    fontSize: 12,
    fontWeight: '700',
  },
  pillarStatusTag: {
    fontSize: 12,
    fontWeight: '700',
  },
  ruleAdviceBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#152A38',
    borderRadius: 12,
    padding: 12,
  },
  ruleAdviceText: {
    flex: 1,
    fontSize: 12,
    color: theme.textSecondary,
    lineHeight: 17,
  },
  /* Tax Card Styles */
  taxResultBanner: {
    backgroundColor: theme.surface2,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    alignItems: 'center',
  },
  taxBannerLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.textSecondary,
  },
  taxBannerAmount: {
    fontSize: 28,
    fontWeight: '800',
    color: theme.primaryLight,
    marginVertical: 4,
    fontVariant: ['tabular-nums'],
  },
  taxBannerSub: {
    fontSize: 12,
    color: theme.textSecondary,
    textAlign: 'center',
  },
  taxIncomeTouchCard: {
    backgroundColor: theme.surface2,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  taxIncomeTouchSub: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.textSecondary,
    marginBottom: 2,
  },
  taxIncomeTouchValue: {
    fontSize: 22,
    fontWeight: '800',
    color: theme.text,
    letterSpacing: -0.4,
    fontVariant: ['tabular-nums'],
  },
  taxCalcBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.surface1,
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 10,
  },
  taxCalcBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.primaryLight,
  },
  taxFormulaBox: {
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: theme.surface2,
  },
  taxFormulaTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.textSecondary,
  },
  taxFormulaBody: {
    fontSize: 12,
    color: theme.text,
    marginTop: 4,
    lineHeight: 17,
  },
  taxFormulaSub: {
    fontSize: 12,
    color: theme.textSecondary,
    marginTop: 4,
  },
  /* Full-Screen Sheet Inner Layout */
  sheetScroll: {
    flex: 1,
  },
  sheetScrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  headerDeleteCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.dangerSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountHeroWrap: {
    alignItems: 'center',
    paddingVertical: 18,
    paddingHorizontal: 20,
  },
  amountHeroLabel: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
  },
  amountHeroMetaRow: {
    minHeight: 18,
    justifyContent: 'center',
    marginBottom: 2,
  },
  amountHeroExpr: {
    fontSize: 12,
    color: theme.textSecondary,
    fontWeight: '600',
  },
  amountHeroHint: {
    fontSize: 12,
    color: theme.placeholder,
    fontWeight: '500',
  },
  amountHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountHeroCurrency: {
    fontSize: 26,
    fontWeight: '700',
    color: theme.primaryLight,
    marginRight: 6,
  },
  amountHeroValue: {
    fontSize: 40,
    lineHeight: 46,
    fontWeight: '800',
    color: theme.text,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  amountHeroValueMuted: {
    color: theme.textSecondary,
  },
  amountHeroCursor: {
    width: 2.5,
    height: 30,
    borderRadius: 1.5,
    backgroundColor: theme.primaryLight,
    marginLeft: 5,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.textSecondary,
    marginBottom: 8,
  },
  formInput: {
    backgroundColor: theme.surface1,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 48,
    color: theme.text,
    fontSize: 15,
  },
  regimeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  regimeBtn: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: theme.surface1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  regimeBtnActive: {
    backgroundColor: theme.primarySoft,
    borderColor: theme.primary,
  },
  regimeBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.textSecondary,
  },
  regimeBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  wrappedChipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  termChip: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: theme.surface1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  catChip: {
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: theme.surface1,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  catChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.textSecondary,
  },
  goalActionSwitcher: {
    flexDirection: 'row',
    backgroundColor: theme.surface1,
    borderRadius: 14,
    padding: 4,
    marginHorizontal: 20,
    marginBottom: 8,
  },
  switcherBtn: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  switcherBtnActive: {
    backgroundColor: theme.primaryPressed,
  },
  switcherBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.textSecondary,
  },
  switcherBtnTextActive: {
    color: '#FFFFFF',
  },
  goalProgressCaption: {
    textAlign: 'center',
    fontSize: 13,
    color: theme.textSecondary,
    marginTop: 6,
  },
  accPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: theme.surface1,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  accPillActive: {
    backgroundColor: theme.primarySoft,
    borderColor: theme.primary,
  },
  accDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  accPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.textSecondary,
  },
  accPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  quickChipsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 20,
  },
  presetChip: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: theme.surface1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.text,
  },
  primaryActionBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: theme.primaryPressed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  instSummaryBanner: {
    backgroundColor: theme.surface1,
    borderRadius: 14,
    padding: 14,
    marginTop: 16,
  },
  instSummaryLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.textSecondary,
    marginBottom: 4,
  },
  instSummaryAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: theme.primaryLight,
  },
  classifyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.divider,
  },
  classifyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  classifyIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  classifyCatName: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.text,
    flex: 1,
  },
  classifyPillsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  classifyOptionPill: {
    minHeight: 38,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: theme.surface1,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  classifyOptionNeeds: {
    backgroundColor: '#3B82F625',
    borderColor: '#3B82F6',
  },
  classifyOptionWants: {
    backgroundColor: '#F59E0B25',
    borderColor: '#F59E0B',
  },
  classifyOptionSavings: {
    backgroundColor: '#10B98125',
    borderColor: '#10B981',
  },
  classifyOptionText: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.textSecondary,
  },
  classifyOptionTextActive: {
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
