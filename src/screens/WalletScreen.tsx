import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  UIManager,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Account, DebtReceivable, Transaction } from '../types';
import {
  calculateNetWorth,
  calculateTotalAssets,
  calculateTotalLiabilities,
  formatCurrency,
} from '../domain/calculator';
import { formatNumberWithCommas } from '../domain/calculatorEngine';
import { getLocalDateString, getLocalYearMonth, shiftLocalDate } from '../domain/dateUtils';
import { CalculatorKeypad } from '../components/CalculatorKeypad';
import { CalculatorModal } from '../components/CalculatorModal';
import { theme, typography } from '../theme/colors';
import { getInstitution, INSTITUTIONS_LIST, Institution } from '../domain/institutions';

// Enable LayoutAnimation on Android legacy architecture without throwing New Architecture warning
const isFabricEnabled = (globalThis as any)?.nativeFabricUIManager != null;
if (Platform.OS === 'android' && !isFabricEnabled && UIManager.setLayoutAnimationEnabledExperimental) {
  try {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  } catch {
    // No-op in modern React Native architectures
  }
}

interface WalletScreenProps {
  accounts: Account[];
  debts: DebtReceivable[];
  transactions: Transaction[];
  currency: string;
  onOpenAddTransaction: (type?: 'expense' | 'income' | 'transfer', amount?: number) => void;
  onOpenChat?: () => void;
  onUpdateAccountBalance?: (accountId: string, newBalance: number) => void;
  onAddAccount?: (account: Omit<Account, 'id'>) => void;
  onDeleteAccount?: (accountId: string) => void;
  onArchiveAccount?: (accountId: string) => void;
  bottomInset?: number;
}

export const WalletScreen: React.FC<WalletScreenProps> = ({
  accounts,
  debts,
  transactions,
  currency,
  onOpenAddTransaction,
  onOpenChat,
  onUpdateAccountBalance,
  onAddAccount,
  onDeleteAccount,
  onArchiveAccount,
  bottomInset = 20,
}) => {
  const [period, setPeriod] = useState<'today' | 'month' | 'net'>('net');
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [editBalanceText, setEditBalanceText] = useState('');
  const [editBalanceExpr, setEditBalanceExpr] = useState('');
  const [isStandaloneCalculatorOpen, setIsStandaloneCalculatorOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  // Add Account Modal State
  const [isAddAccountOpen, setIsAddAccountOpen] = useState(false);
  const [selectedInstitution, setSelectedInstitution] = useState<Institution | null>(INSTITUTIONS_LIST[0]);
  const [newAccountName, setNewAccountName] = useState(INSTITUTIONS_LIST[0].name);
  const [newAccountBalance, setNewAccountBalance] = useState('');
  const [isNewAccountKeypadOpen, setIsNewAccountKeypadOpen] = useState(false);

  const handlePeriodChange = (newPeriod: 'today' | 'month' | 'net') => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setPeriod(newPeriod);
  };

  const handleSelectInstitution = (inst: Institution) => {
    setSelectedInstitution(inst);
    setNewAccountName(inst.name);
  };

  const handleCreateAccount = (overrideBalance?: number) => {
    if (!newAccountName.trim()) return;
    const balanceNum =
      typeof overrideBalance === 'number'
        ? overrideBalance
        : parseFloat(newAccountBalance) || 0;

    onAddAccount?.({
      name: newAccountName.trim(),
      type: selectedInstitution?.type || 'debit',
      balance: balanceNum,
      currency: currency,
      includeInNetBalance: true,
      color: selectedInstitution?.color || '#508A59',
      icon: selectedInstitution?.category === 'wallet' ? 'phone-portrait-outline' : 'business-outline',
      institutionId: selectedInstitution?.id,
    });

    setIsAddAccountOpen(false);
    setNewAccountBalance('');
    setIsNewAccountKeypadOpen(false);
  };

  const handleConfirmDeleteAccount = (acc: Account) => {
    Alert.alert(
      'Delete Account',
      `Remove "${acc.name}" and all linked transactions? Archive instead to keep your history.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            onDeleteAccount?.(acc.id);
            setEditingAccount(null);
          },
        },
      ]
    );
  };

  const netWorth = calculateNetWorth(accounts, debts);
  const totalAssets = calculateTotalAssets(accounts);
  const totalLiabilities = calculateTotalLiabilities(accounts, debts);

  // Calculate Money In (Income) & Money Out (Expenses) for Today & Month using local timezone
  const todayStr = getLocalDateString();
  const thisMonthStr = getLocalYearMonth();

  const spentToday = transactions
    .filter(t => t.type === 'expense' && t.date === todayStr)
    .reduce((s, t) => s + t.amount, 0);

  const incomeToday = transactions
    .filter(t => t.type === 'income' && t.date === todayStr)
    .reduce((s, t) => s + t.amount, 0);

  const spentMonth = transactions
    .filter(t => t.type === 'expense' && t.date.startsWith(thisMonthStr))
    .reduce((s, t) => s + t.amount, 0);

  const incomeMonth = transactions
    .filter(t => t.type === 'income' && t.date.startsWith(thisMonthStr))
    .reduce((s, t) => s + t.amount, 0);

  const netCashflowMonth = incomeMonth - spentMonth;
  const netCashflowToday = incomeToday - spentToday;

  // Last 7 days mini bar chart data
  const last7Days = Array.from({ length: 7 }).map((_, i) => {
    const dayKey = shiftLocalDate(todayStr, -(6 - i));
    const [y, m, dayNum] = dayKey.split('-').map(Number);
    const d = new Date(y, m - 1, dayNum);
    const dayName = d.toLocaleDateString('en-US', { weekday: 'narrow' });
    const amount = transactions
      .filter(t => t.type === 'expense' && t.date === dayKey)
      .reduce((s, t) => s + t.amount, 0);
    return { dayName, amount };
  });

  const maxBar = Math.max(...last7Days.map(d => d.amount), 50);

  const activeAccounts = useMemo(() => accounts.filter(a => !a.archivedAt), [accounts]);
  const archivedAccounts = useMemo(() => accounts.filter(a => Boolean(a.archivedAt)), [accounts]);

  // Group active accounts by category
  const walletAccounts = activeAccounts.filter(a => {
    const inst = getInstitution(a.institutionId || a.name);
    return inst?.category === 'wallet';
  });

  const digitalBankAccounts = activeAccounts.filter(a => {
    const inst = getInstitution(a.institutionId || a.name);
    return inst?.category === 'digital_bank';
  });

  const traditionalBankAccounts = activeAccounts.filter(a => {
    const inst = getInstitution(a.institutionId || a.name);
    return inst?.category === 'traditional_bank' || (a.type === 'debit' && !inst && a.name.toLowerCase().includes('bank'));
  });

  const cashAccounts = activeAccounts.filter(a => {
    const inst = getInstitution(a.institutionId || a.name);
    return !inst && a.type === 'debit' && !a.name.toLowerCase().includes('bank');
  });

  const creditAccounts = activeAccounts.filter(a => a.type === 'credit');
  const investmentAccounts = activeAccounts.filter(a => a.type === 'stocks' || a.type === 'crypto' || a.type === 'assets');

  const getAccountIconName = (acc: Account): keyof typeof Ionicons.glyphMap => {
    if (acc.type === 'credit') return 'card-outline';
    if (acc.type === 'stocks') return 'trending-up-outline';
    if (acc.type === 'crypto') return 'logo-bitcoin';
    if (acc.name.toLowerCase().includes('bank')) return 'business-outline';
    return 'cash-outline';
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Home Summary Section */}
      <View style={styles.summaryContainer}>
        {/* Spent / Net Balance Card */}
        <View style={styles.spentTodayCard}>
          <View style={styles.periodRow}>
            <Pressable
              style={({ pressed }) => [
                styles.periodChip,
                period === 'net' && styles.periodChipActive,
                Platform.OS === 'ios' && pressed && styles.chipPressed,
              ]}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              android_ripple={{ color: 'rgba(255, 255, 255, 0.1)', borderless: false }}
              onPress={() => handlePeriodChange('net')}
            >
              <Text style={[styles.periodChipText, period === 'net' && styles.periodChipTextActive]}>
                Net Worth
              </Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.periodChip,
                period === 'month' && styles.periodChipActive,
                Platform.OS === 'ios' && pressed && styles.chipPressed,
              ]}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              android_ripple={{ color: 'rgba(255, 255, 255, 0.1)', borderless: false }}
              onPress={() => handlePeriodChange('month')}
            >
              <Text style={[styles.periodChipText, period === 'month' && styles.periodChipTextActive]}>
                Month
              </Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.periodChip,
                period === 'today' && styles.periodChipActive,
                Platform.OS === 'ios' && pressed && styles.chipPressed,
              ]}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              android_ripple={{ color: 'rgba(255, 255, 255, 0.1)', borderless: false }}
              onPress={() => handlePeriodChange('today')}
            >
              <Text style={[styles.periodChipText, period === 'today' && styles.periodChipTextActive]}>
                Today
              </Text>
            </Pressable>
          </View>

          <Text style={styles.metricLabel}>
            {period === 'net' ? 'Total Net Worth' : period === 'month' ? 'Month Net Cash Flow' : 'Today Net Cash Flow'}
          </Text>

          <Text style={styles.metricBigAmount} numberOfLines={1} adjustsFontSizeToFit>
            {period === 'net'
              ? formatCurrency(netWorth, currency)
              : period === 'month'
              ? formatCurrency(netCashflowMonth, currency)
              : formatCurrency(netCashflowToday, currency)}
          </Text>

          {/* Tarsi Money In & Money Out Dual Inflow/Outflow Indicators */}
          <View style={styles.metricSubRow}>
            <View style={[styles.submetricPill, { backgroundColor: '#13231B' }]}>
              <Ionicons name="arrow-down" size={13} color={theme.success} />
              <Text style={[styles.submetricText, { color: theme.success }]}>
                {period === 'net'
                  ? `Assets: ${formatCurrency(totalAssets, currency)}`
                  : `In: ${formatCurrency(period === 'month' ? incomeMonth : incomeToday, currency)}`}
              </Text>
            </View>

            <View style={[styles.submetricPill, { backgroundColor: '#2C1717' }]}>
              <Ionicons name="arrow-up" size={13} color={theme.danger} />
              <Text style={[styles.submetricText, { color: theme.danger }]}>
                {period === 'net'
                  ? `Debts: ${formatCurrency(totalLiabilities, currency)}`
                  : `Out: ${formatCurrency(period === 'month' ? spentMonth : spentToday, currency)}`}
              </Text>
            </View>
          </View>
        </View>

        {/* 7-Day Mini Chart Card */}
        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>7-Day Activity</Text>
          <View style={styles.chartBars}>
            {last7Days.map((bar, idx) => {
              const heightPercent = Math.max(8, Math.round((bar.amount / maxBar) * 44));
              const isToday = idx === 6;
              return (
                <View key={idx} style={styles.barWrap}>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          height: heightPercent,
                          backgroundColor: isToday ? theme.primary : '#22322C',
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.barLabel, isToday && { color: theme.primary, fontWeight: '800' }]}>
                    {bar.dayName}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      </View>

      {/* Core Quick Action Pills - Scrollable so it never overflows or overlaps on any screen */}
      <View style={styles.quickActionsContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickActionsScroll}
        >
          <Pressable
            style={({ pressed }) => [styles.actionPill, pressed && styles.actionPillPressed]}
            android_ripple={{ color: 'rgba(255, 255, 255, 0.08)', borderless: false }}
            onPress={() => onOpenAddTransaction('expense')}
          >
            <View style={[styles.actionIconBox, { backgroundColor: '#451A1A' }]}>
              <Ionicons name="arrow-down" size={18} color="#F87171" />
            </View>
            <Text style={styles.actionPillLabel} numberOfLines={1}>Expense</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.actionPill, pressed && styles.actionPillPressed]}
            android_ripple={{ color: 'rgba(255, 255, 255, 0.08)', borderless: false }}
            onPress={() => onOpenAddTransaction('income')}
          >
            <View style={[styles.actionIconBox, { backgroundColor: theme.primarySoft }]}>
              <Ionicons name="arrow-up" size={18} color={theme.primary} />
            </View>
            <Text style={styles.actionPillLabel} numberOfLines={1}>Income</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.actionPill, pressed && styles.actionPillPressed]}
            android_ripple={{ color: 'rgba(255, 255, 255, 0.08)', borderless: false }}
            onPress={() => onOpenAddTransaction('transfer')}
          >
            <View style={[styles.actionIconBox, { backgroundColor: '#1A293B' }]}>
              <Ionicons name="swap-horizontal" size={18} color="#38BDF8" />
            </View>
            <Text style={styles.actionPillLabel} numberOfLines={1}>Transfer</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Calculator"
            style={({ pressed }) => [styles.actionPill, pressed && styles.actionPillPressed]}
            android_ripple={{ color: 'rgba(255, 255, 255, 0.08)', borderless: false }}
            onPress={() => setIsStandaloneCalculatorOpen(true)}
          >
            <View style={[styles.actionIconBox, { backgroundColor: '#162C20' }]}>
              <Ionicons name="calculator-outline" size={18} color="#74B87E" />
            </View>
            <Text style={styles.actionPillLabel} numberOfLines={1}>Calculator</Text>
          </Pressable>

          {onOpenChat && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="AI Chat"
              style={({ pressed }) => [styles.actionPill, pressed && styles.actionPillPressed]}
              android_ripple={{ color: 'rgba(255, 255, 255, 0.08)', borderless: false }}
              onPress={onOpenChat}
            >
              <View style={[styles.actionIconBox, { backgroundColor: '#2B1A3F' }]}>
                <Ionicons name="chatbubble-ellipses-outline" size={18} color="#C084FC" />
              </View>
              <Text style={styles.actionPillLabel} numberOfLines={1}>AI Chat</Text>
            </Pressable>
          )}
        </ScrollView>
      </View>

      {/* Section Header with Add Account Button */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionHeading}>Your Accounts</Text>
        <Pressable
          style={({ pressed }) => [styles.addAccountButton, pressed && { opacity: 0.7 }]}
          hitSlop={8}
          onPress={() => setIsAddAccountOpen(true)}
        >
          <Ionicons name="add" size={16} color={theme.primary} />
          <Text style={styles.addAccountButtonText}>Add Account</Text>
        </Pressable>
      </View>

      {/* 1. E-Wallets (GCash, Maya, ShopeePay, GrabPay, Coins.ph, PayPal) */}
      {walletAccounts.length > 0 && (
        <View style={styles.accountGroupContainer}>
          <View style={styles.accountGroupHeaderRow}>
            <View style={styles.groupBadgeDot} />
            <Text style={styles.accountGroupTitle}>E-Wallets & EMIs</Text>
            <Text style={styles.accountGroupCount}>{walletAccounts.length}</Text>
          </View>
          {walletAccounts.map(account => renderAccountCard(account))}
        </View>
      )}

      {/* 2. Licensed Digital Banks (GoTyme, MariBank, Maya Bank, Tonik, UNO, CIMB, OFBank) */}
      {digitalBankAccounts.length > 0 && (
        <View style={styles.accountGroupContainer}>
          <View style={styles.accountGroupHeaderRow}>
            <View style={[styles.groupBadgeDot, { backgroundColor: '#00F5FA' }]} />
            <Text style={styles.accountGroupTitle}>Digital Banks</Text>
            <Text style={styles.accountGroupCount}>{digitalBankAccounts.length}</Text>
          </View>
          {digitalBankAccounts.map(account => renderAccountCard(account))}
        </View>
      )}

      {/* 3. Traditional Commercial Banks (BPI, BDO, Metrobank, UnionBank, etc.) */}
      {traditionalBankAccounts.length > 0 && (
        <View style={styles.accountGroupContainer}>
          <View style={styles.accountGroupHeaderRow}>
            <View style={[styles.groupBadgeDot, { backgroundColor: '#3B82F6' }]} />
            <Text style={styles.accountGroupTitle}>Traditional Banks</Text>
            <Text style={styles.accountGroupCount}>{traditionalBankAccounts.length}</Text>
          </View>
          {traditionalBankAccounts.map(account => renderAccountCard(account))}
        </View>
      )}

      {/* 4. Physical Cash */}
      {cashAccounts.length > 0 && (
        <View style={styles.accountGroupContainer}>
          <View style={styles.accountGroupHeaderRow}>
            <View style={[styles.groupBadgeDot, { backgroundColor: '#508A59' }]} />
            <Text style={styles.accountGroupTitle}>Cash & Physical Wallets</Text>
            <Text style={styles.accountGroupCount}>{cashAccounts.length}</Text>
          </View>
          {cashAccounts.map(account => renderAccountCard(account))}
        </View>
      )}

      {/* 5. Credit Cards & Borrowing Liabilities */}
      {creditAccounts.length > 0 && (
        <View style={styles.accountGroupContainer}>
          <View style={styles.accountGroupHeaderRow}>
            <View style={[styles.groupBadgeDot, { backgroundColor: '#F59E0B' }]} />
            <Text style={styles.accountGroupTitle}>Credit Cards & Liabilities</Text>
            <Text style={styles.accountGroupCount}>{creditAccounts.length}</Text>
          </View>
          {creditAccounts.map(account => renderAccountCard(account, true))}
        </View>
      )}

      {/* 6. Investments, Crypto & Assets */}
      {investmentAccounts.length > 0 && (
        <View style={styles.accountGroupContainer}>
          <View style={styles.accountGroupHeaderRow}>
            <View style={[styles.groupBadgeDot, { backgroundColor: '#8B5CF6' }]} />
            <Text style={styles.accountGroupTitle}>Investments & Assets</Text>
            <Text style={styles.accountGroupCount}>{investmentAccounts.length}</Text>
          </View>
          {investmentAccounts.map(account => renderAccountCard(account))}
        </View>
      )}

      {/* Collapsed Archived Accounts Disclosure */}
      {archivedAccounts.length > 0 && (
        <View style={styles.accountGroupContainer}>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.archivedToggleBtn, pressed && { opacity: 0.75 }]}
            onPress={() => setShowArchived(prev => !prev)}
          >
            <View style={styles.archivedToggleLeft}>
              <Ionicons name="archive-outline" size={16} color={theme.textSecondary} />
              <Text style={styles.archivedToggleText}>
                Archived Accounts ({archivedAccounts.length})
              </Text>
            </View>
            <Ionicons
              name={showArchived ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={theme.textSecondary}
            />
          </Pressable>
          {showArchived &&
            archivedAccounts.map(account =>
              renderAccountCard(account, account.type === 'credit')
            )}
        </View>
      )}

      {/* Bottom spacer calculated dynamically so the floating dock NEVER overlaps content */}
      <View style={{ height: bottomInset + 110 }} />

      {/* Edit Account Balance Modal (with CalculatorKeypad & Delete Confirmation) */}
      <Modal
        visible={!!editingAccount}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingAccount(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.editSheetCard, { paddingBottom: Math.max(bottomInset, 18) }]}>
            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={styles.editCardTitle}>Edit Balance</Text>
                <Text style={styles.editCardSub}>{editingAccount?.name}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                hitSlop={10}
                style={({ pressed }) => [styles.modalCloseButton, pressed && { opacity: 0.6 }]}
                onPress={() => setEditingAccount(null)}
              >
                <Ionicons name="close" size={20} color={theme.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.editAmountHero}>
              {editBalanceExpr ? (
                <Text style={styles.editAmountExpr} numberOfLines={1}>
                  {editBalanceExpr}
                </Text>
              ) : null}
              <View style={styles.editAmountRow}>
                <Text style={styles.currencyPrefix}>
                  {currency === 'PHP' ? '₱' : currency === 'USD' ? '$' : `${currency} `}
                </Text>
                <Text style={styles.editAmountValue} numberOfLines={1} adjustsFontSizeToFit>
                  {formatNumberWithCommas(editBalanceText || '0')}
                </Text>
              </View>
            </View>

            <CalculatorKeypad
              currency={editingAccount?.currency || currency}
              initialValue={editBalanceText || '0'}
              showPreview={false}
              compact
              onValueChange={(_val, cur, expr) => {
                setEditBalanceText(cur);
                setEditBalanceExpr(expr);
              }}
              showFooterAction
              footerActionLabel="Save Balance"
              onFooterActionPress={resolvedVal => {
                if (editingAccount) {
                  onUpdateAccountBalance?.(editingAccount.id, resolvedVal);
                  setEditingAccount(null);
                }
              }}
            />

            <View style={styles.accountActionsRow}>
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [styles.archiveAccountBtn, pressed && { opacity: 0.78 }]}
                onPress={() => {
                  if (editingAccount) {
                    onArchiveAccount?.(editingAccount.id);
                    setEditingAccount(null);
                  }
                }}
              >
                <Ionicons
                  name={editingAccount?.archivedAt ? 'arrow-undo-outline' : 'archive-outline'}
                  size={16}
                  color={theme.textSecondary}
                />
                <Text style={styles.archiveAccountBtnText}>
                  {editingAccount?.archivedAt ? 'Unarchive' : 'Archive'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [styles.deleteAccountBtn, pressed && { opacity: 0.78 }]}
                onPress={() => {
                  if (editingAccount) {
                    handleConfirmDeleteAccount(editingAccount);
                  }
                }}
              >
                <Ionicons name="trash-outline" size={16} color="#FCA5A5" />
                <Text style={styles.deleteAccountBtnText}>Delete Account</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add New Bank / Wallet Account Modal */}
      <Modal
        visible={isAddAccountOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setIsAddAccountOpen(false);
          setIsNewAccountKeypadOpen(false);
        }}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.modalOverlay}>
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              style={styles.keyboardAvoidContainer}
            >
              <View style={[styles.addAccountCard, { paddingBottom: Math.max(bottomInset, 18) }]}>
                <View style={styles.modalHeaderRow}>
                  <Text style={styles.editCardTitle}>Add Account or Wallet</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    hitSlop={10}
                    style={({ pressed }) => [styles.modalCloseButton, pressed && { opacity: 0.6 }]}
                    onPress={() => {
                      setIsAddAccountOpen(false);
                      setIsNewAccountKeypadOpen(false);
                    }}
                  >
                    <Ionicons name="close" size={20} color={theme.textSecondary} />
                  </Pressable>
                </View>

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  style={{ maxHeight: isNewAccountKeypadOpen ? 220 : 380 }}
                >
                  <Text style={styles.selectInstitutionLabel}>Institution</Text>

                  {/* Institutions Horizontal Carousel */}
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.institutionsScroll}
                  >
                    {INSTITUTIONS_LIST.map(inst => {
                      const isSelected = selectedInstitution?.id === inst.id;
                      return (
                        <Pressable
                          key={inst.id}
                          style={({ pressed }) => [
                            styles.institutionChip,
                            isSelected && styles.institutionChipActive,
                            pressed && { opacity: 0.8 },
                          ]}
                          onPress={() => handleSelectInstitution(inst)}
                        >
                          <View style={styles.institutionLogoBox}>
                            <Image source={inst.logo} style={styles.institutionLogoThumb} resizeMode="contain" />
                          </View>
                          <Text
                            style={[styles.institutionChipName, isSelected && styles.institutionChipNameActive]}
                            numberOfLines={1}
                          >
                            {inst.shortName}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  {/* Account Name Input */}
                  <Text style={styles.inputFieldLabel}>Account Name</Text>
                  <TextInput
                    style={styles.textInputFull}
                    value={newAccountName}
                    onChangeText={setNewAccountName}
                    placeholder="e.g. My GCash, GoTyme Savings"
                    placeholderTextColor="#7C8E88"
                    onFocus={() => setIsNewAccountKeypadOpen(false)}
                  />

                  {/* Starting Balance Field (taps open CalculatorKeypad) */}
                  <Text style={[styles.inputFieldLabel, { marginTop: 14 }]}>Starting Balance</Text>
                  <Pressable
                    accessibilityRole="button"
                    style={[
                      styles.inputContainer,
                      isNewAccountKeypadOpen && styles.inputContainerActive,
                    ]}
                    onPress={() => {
                      Keyboard.dismiss();
                      setIsNewAccountKeypadOpen(true);
                    }}
                  >
                    <Text style={styles.currencyPrefix}>
                      {currency === 'PHP' ? '₱' : currency === 'USD' ? '$' : `${currency} `}
                    </Text>
                    <Text style={styles.balanceDisplayValue}>
                      {formatNumberWithCommas(newAccountBalance || '0')}
                    </Text>
                    <Ionicons
                      name="calculator-outline"
                      size={18}
                      color={isNewAccountKeypadOpen ? '#74B87E' : theme.textSecondary}
                    />
                  </Pressable>
                </ScrollView>

                {isNewAccountKeypadOpen ? (
                  <View style={{ marginTop: 8 }}>
                    <CalculatorKeypad
                      currency={currency}
                      initialValue={newAccountBalance || '0'}
                      showPreview={false}
                      compact
                      onValueChange={(_val, cur) => setNewAccountBalance(cur)}
                      onHidePress={() => setIsNewAccountKeypadOpen(false)}
                      showFooterAction
                      footerActionLabel="Create Account"
                      onFooterActionPress={resolvedVal => handleCreateAccount(resolvedVal)}
                    />
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.saveBtn, { marginTop: 14 }, pressed && { opacity: 0.88 }]}
                    android_ripple={{ color: 'rgba(255, 255, 255, 0.2)' }}
                    onPress={() => handleCreateAccount()}
                  >
                    <Text style={styles.saveBtnText}>Create Account</Text>
                  </Pressable>
                )}
              </View>
            </KeyboardAvoidingView>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Tarsi Standalone Calculator Sheet */}
      <CalculatorModal
        visible={isStandaloneCalculatorOpen}
        currency={currency}
        title="Calculator"
        onClose={() => setIsStandaloneCalculatorOpen(false)}
        onQuickTransaction={(quickType, amount) => {
          setIsStandaloneCalculatorOpen(false);
          onOpenAddTransaction(quickType, amount);
        }}
      />
    </ScrollView>
  );

  function renderAccountCard(account: Account, isCredit = false) {
    const inst = getInstitution(account.institutionId || account.name);

    return (
      <Pressable
        key={account.id}
        style={({ pressed }) => [styles.accountCard, pressed && styles.accountCardPressed]}
        android_ripple={{ color: 'rgba(255, 255, 255, 0.06)', borderless: false }}
        onPress={() => {
          setEditingAccount(account);
          setEditBalanceText(account.balance === 0 ? '' : account.balance.toString());
          setEditBalanceExpr('');
        }}
      >
        {/* Official Institution Logo Badge or Vector Icon */}
        <View style={[styles.accountIconFrame, { backgroundColor: inst ? '#FFFFFF' : `${account.color}22` }]}>
          {inst ? (
            <Image source={inst.logo} style={styles.accountOfficialLogo} resizeMode="contain" />
          ) : (
            <Ionicons name={getAccountIconName(account)} size={22} color={account.color} />
          )}
        </View>

        <View style={styles.accountNameCol}>
          <Text style={styles.accountTitle} numberOfLines={1}>{account.name}</Text>
          <Text style={styles.accountSub} numberOfLines={1}>
            {inst?.category === 'digital_bank'
              ? 'Digital Bank'
              : inst?.category === 'wallet'
              ? 'E-Wallet'
              : isCredit && account.creditLimit
              ? `Limit ${formatCurrency(account.creditLimit, account.currency)}`
              : account.type.charAt(0).toUpperCase() + account.type.slice(1)}
          </Text>
        </View>

        <View style={styles.accountBalanceCol}>
          <Text style={[styles.accountBalanceText, isCredit && { color: theme.danger }]}>
            {isCredit ? `-${formatCurrency(account.balance, account.currency)}` : formatCurrency(account.balance, account.currency)}
          </Text>
          <Text style={styles.accountCurrencyLabel}>{account.currency}</Text>
        </View>
      </Pressable>
    );
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  content: {
    padding: 16,
    paddingTop: 8,
  },
  summaryContainer: {
    gap: 12,
    marginBottom: 14,
  },
  spentTodayCard: {
    backgroundColor: theme.surface1,
    borderRadius: 24,
    padding: 20,
  },
  periodRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  periodChip: {
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: theme.surface2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  periodChipActive: {
    backgroundColor: '#43794B',
  },
  chipPressed: {
    opacity: 0.75,
  },
  periodChipText: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  periodChipTextActive: {
    color: '#FFFFFF',
  },
  metricLabel: {
    color: theme.textSecondary,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  metricBigAmount: {
    color: theme.text,
    fontSize: typography.metricHero.fontSize,
    lineHeight: typography.metricHero.lineHeight,
    fontWeight: typography.metricHero.fontWeight,
    letterSpacing: typography.metricHero.letterSpacing,
    marginVertical: 4,
  },
  metricSubRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  submetricPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  submetricText: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '700',
  },
  chartCard: {
    backgroundColor: theme.surface1,
    borderRadius: 22,
    padding: 16,
  },
  chartTitle: {
    color: theme.textSecondary,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  chartBars: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 56,
  },
  barWrap: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  barTrack: {
    width: 8,
    height: 44,
    backgroundColor: '#111816',
    borderRadius: 4,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 4,
  },
  barLabel: {
    color: theme.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  quickActionsContainer: {
    marginVertical: 12,
    backgroundColor: theme.surface1,
    borderRadius: 22,
    overflow: 'hidden',
  },
  quickActionsScroll: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 10,
    gap: 12,
  },
  actionPill: {
    alignItems: 'center',
    gap: 6,
    minWidth: 62,
    justifyContent: 'center',
  },
  actionPillPressed: {
    opacity: 0.7,
  },
  actionIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPillLabel: {
    color: theme.textSecondary,
    fontSize: 10,
    fontWeight: '600',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 10,
  },
  sectionHeading: {
    color: theme.text,
    fontSize: typography.headline.fontSize,
    lineHeight: typography.headline.lineHeight,
    fontWeight: typography.headline.fontWeight,
    letterSpacing: -0.2,
  },
  addAccountButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.primarySoft,
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 12,
  },
  addAccountButtonText: {
    color: '#74B87E',
    fontSize: 12,
    fontWeight: '700',
  },
  accountGroupContainer: {
    marginBottom: 14,
  },
  accountGroupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  groupBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#005CE6',
  },
  accountGroupTitle: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  accountGroupCount: {
    color: theme.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  accountCard: {
    backgroundColor: theme.surface1,
    borderRadius: 20,
    padding: 16,
    marginBottom: 10,
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
  },
  accountCardPressed: {
    backgroundColor: theme.surface2,
  },
  accountIconFrame: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    overflow: 'hidden',
  },
  accountOfficialLogo: {
    width: 34,
    height: 34,
    borderRadius: 8,
  },
  accountNameCol: {
    flex: 1,
    marginRight: 10,
  },
  accountTitle: {
    color: theme.text,
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  accountSub: {
    color: theme.textSecondary,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  accountBalanceCol: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  accountBalanceText: {
    color: theme.text,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  accountCurrencyLabel: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  archivedToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.surface1,
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 48,
    marginBottom: 10,
  },
  archivedToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  archivedToggleText: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
    justifyContent: 'flex-end',
  },
  keyboardAvoidContainer: {
    width: '100%',
    justifyContent: 'flex-end',
  },
  editSheetCard: {
    width: '100%',
    backgroundColor: theme.surface1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: Platform.OS === 'ios' ? 32 : 18,
  },
  editAmountHero: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  editAmountExpr: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
  },
  editAmountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editAmountValue: {
    color: theme.text,
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  addAccountCard: {
    width: '100%',
    backgroundColor: theme.surface1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 32 : 18,
    maxHeight: '92%',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  modalCloseButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editCardTitle: {
    color: theme.text,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  editCardSub: {
    color: theme.textSecondary,
    fontSize: 14,
    marginTop: 2,
  },
  selectInstitutionLabel: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 14,
    marginBottom: 10,
  },
  institutionsScroll: {
    gap: 8,
    paddingBottom: 16,
  },
  institutionChip: {
    alignItems: 'center',
    padding: 10,
    borderRadius: 16,
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: 'transparent',
    width: 82,
  },
  institutionChipActive: {
    borderColor: theme.primary,
    backgroundColor: theme.primarySoft,
  },
  institutionLogoBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    overflow: 'hidden',
  },
  institutionLogoThumb: {
    width: 28,
    height: 28,
  },
  institutionChipName: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  institutionChipNameActive: {
    color: '#FFFFFF',
  },
  inputFieldLabel: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  textInputFull: {
    backgroundColor: theme.surface2,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 48,
    color: theme.text,
    fontSize: 15,
    fontWeight: '600',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 54,
    marginTop: 4,
    marginBottom: 8,
  },
  inputContainerActive: {
    borderColor: theme.primary,
  },
  currencyPrefix: {
    color: '#74B87E',
    fontSize: 22,
    fontWeight: '700',
    marginRight: 8,
  },
  balanceDisplayValue: {
    flex: 1,
    color: theme.text,
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  saveBtn: {
    minHeight: 50,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#43794B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  accountActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  archiveAccountBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: theme.surface2,
  },
  archiveAccountBtnText: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  deleteAccountBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: '#3A181A',
  },
  deleteAccountBtnText: {
    color: '#FCA5A5',
    fontSize: 13,
    fontWeight: '700',
  },
});
