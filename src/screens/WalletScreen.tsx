import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Alert,
  Animated,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableWithoutFeedback,
  UIManager,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Account, AccountType, DebtReceivable, Transaction } from '../types';
import {
  calculateNetWorth,
  calculateTotalAssets,
  calculateTotalLiabilities,
  convertCurrency,
  formatCurrency,
  formatMaskedCurrency,
  getCurrencySymbol,
} from '../domain/calculator';
import { formatNumberWithCommas } from '../domain/calculatorEngine';
import { getLocalDateString, getLocalYearMonth, shiftLocalDate } from '../domain/dateUtils';
import { CalculatorKeypad } from '../components/CalculatorKeypad';
import { CalculatorModal } from '../components/CalculatorModal';
import { FullScreenSheet } from '../components/FullScreenSheet';
import { ScalePressable } from '../components/ScalePressable';
import { Text, TextInput } from '../components/Typography';
import { WalletAccountCard, WalletViewMode } from '../components/WalletAccountCard';
import { ThemeColors, typography } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { motionTokens, springs } from '../theme/motion';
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

type CategoryFilter = 'all' | 'cash' | 'ewallets' | 'digital_banks' | 'banks' | 'credit' | 'investments';

const ACCOUNT_TYPE_OPTIONS: Array<{ type: AccountType; label: string; icon: keyof typeof Ionicons.glyphMap }> = [
  { type: 'debit', label: 'Cash / Bank', icon: 'wallet-outline' },
  { type: 'stocks', label: 'Stocks', icon: 'trending-up-outline' },
  { type: 'credit', label: 'Credit', icon: 'card-outline' },
  { type: 'crypto', label: 'Crypto', icon: 'logo-bitcoin' },
  { type: 'loans', label: 'Loan', icon: 'receipt-outline' },
];

const ACCOUNT_CURRENCY_OPTIONS = ['PHP', 'USD', 'SGD', 'EUR', 'JPY', 'GBP', 'AUD'];

interface WalletScreenProps {
  accounts: Account[];
  debts: DebtReceivable[];
  transactions: Transaction[];
  currency: string;
  fxRates?: Record<string, number>;
  isBalanceHidden?: boolean;
  onToggleBalanceHidden?: () => void;
  onOpenAddTransaction: (type?: 'expense' | 'income' | 'transfer', amount?: number) => void;
  onOpenChat?: () => void;
  onUpdateAccountBalance?: (accountId: string, newBalance: number) => void;
  onUpdateAccount?: (accountId: string, data: Partial<Account>) => void;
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
  fxRates,
  isBalanceHidden = false,
  onToggleBalanceHidden,
  onOpenAddTransaction,
  onOpenChat,
  onUpdateAccountBalance,
  onUpdateAccount,
  onAddAccount,
  onDeleteAccount,
  onArchiveAccount,
  bottomInset = 20,
}) => {
  const { theme, isDark } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [period, setPeriod] = useState<'today' | 'month' | 'net'>('net');
  const [viewMode, setViewMode] = useState<WalletViewMode>('stack');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [expandedStacks, setExpandedStacks] = useState<Record<string, boolean>>({});
  const [selectedBarIndex, setSelectedBarIndex] = useState<number | null>(null);

  // Purposeful state-driven animation values (all honor reduceMotion)
  const reduceMotionRef = useRef(false);
  const hasMountedPeriodRef = useRef(false);
  const hasMountedListRef = useRef(false);
  const heroAnim = useRef(new Animated.Value(1)).current;
  const listAnim = useRef(new Animated.Value(1)).current;
  const barAnims = useRef(Array.from({ length: 7 }, () => new Animated.Value(0))).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => {
        reduceMotionRef.current = enabled;
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!hasMountedPeriodRef.current) {
      hasMountedPeriodRef.current = true;
      return;
    }
    if (reduceMotionRef.current) {
      heroAnim.setValue(1);
      return;
    }
    heroAnim.setValue(0);
    Animated.timing(heroAnim, {
      toValue: 1,
      duration: motionTokens.duration.normal,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [period, isBalanceHidden, heroAnim]);

  useEffect(() => {
    if (!hasMountedListRef.current) {
      hasMountedListRef.current = true;
      return;
    }
    if (reduceMotionRef.current) {
      listAnim.setValue(1);
      return;
    }
    listAnim.setValue(0);
    Animated.timing(listAnim, {
      toValue: 1,
      duration: motionTokens.duration.normal,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [viewMode, categoryFilter, listAnim]);

  // Edit Account Sheet State
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [editBalanceText, setEditBalanceText] = useState('');
  const [editBalanceExpr, setEditBalanceExpr] = useState('');
  const [editVariantText, setEditVariantText] = useState('');
  const [editPhotoUri, setEditPhotoUri] = useState<string | null>(null);
  const [showCardCustomize, setShowCardCustomize] = useState(false);

  const [isStandaloneCalculatorOpen, setIsStandaloneCalculatorOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  // Add Account Modal State
  const [isAddAccountOpen, setIsAddAccountOpen] = useState(false);
  const [selectedInstitution, setSelectedInstitution] = useState<Institution | null>(INSTITUTIONS_LIST[0]);
  const [newAccountName, setNewAccountName] = useState(INSTITUTIONS_LIST[0].name);
  const [newAccountType, setNewAccountType] = useState<AccountType>(INSTITUTIONS_LIST[0].type || 'debit');
  const [newAccountCurrency, setNewAccountCurrency] = useState<string>(currency);
  const [newAccountVariant, setNewAccountVariant] = useState(INSTITUTIONS_LIST[0].defaultSubtitle);
  const [newAccountBalance, setNewAccountBalance] = useState('');
  const [newAccountPhotoUri, setNewAccountPhotoUri] = useState<string | null>(null);
  const [isNewAccountKeypadOpen, setIsNewAccountKeypadOpen] = useState(false);

  const maskedText = formatMaskedCurrency(currency);

  const formatMaybeMasked = (val: number, cur = currency) =>
    isBalanceHidden ? maskedText : formatCurrency(val, cur);

  const handlePeriodChange = (newPeriod: 'today' | 'month' | 'net') => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setPeriod(newPeriod);
  };

  const handleViewModeChange = (mode: WalletViewMode) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setViewMode(mode);
  };

  const toggleSectionCollapsed = (key: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setCollapsedSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleStackExpanded = (key: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedStacks(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const pickCardBackgroundImage = async (): Promise<string | null> => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Permission Required',
          'Allow photo library access to customize your account card background.'
        );
        return null;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [16, 10],
        quality: 0.45,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        if (asset.base64) {
          const mime = asset.mimeType || 'image/jpeg';
          return `data:${mime};base64,${asset.base64}`;
        }
        return asset.uri;
      }
    } catch {
      Alert.alert('Photo Picker Unavailable', 'Could not open the image picker on this device.');
    }
    return null;
  };

  const handleSelectInstitution = (inst: Institution | null) => {
    setSelectedInstitution(inst);
    if (inst) {
      setNewAccountName(inst.shortName);
      setNewAccountType(inst.type || 'debit');
      setNewAccountVariant(inst.variants?.[0] || inst.defaultSubtitle);
    } else {
      setNewAccountName('');
      setNewAccountVariant('');
    }
  };

  const handleCreateAccount = (overrideBalance?: number) => {
    if (!newAccountName.trim()) return;
    const balanceNum =
      typeof overrideBalance === 'number'
        ? overrideBalance
        : parseFloat(newAccountBalance) || 0;

    const resolvedIcon =
      newAccountType === 'stocks'
        ? 'trending-up-outline'
        : newAccountType === 'crypto'
        ? 'logo-bitcoin'
        : newAccountType === 'credit'
        ? 'card-outline'
        : newAccountType === 'loans'
        ? 'receipt-outline'
        : selectedInstitution?.category === 'wallet'
        ? 'phone-portrait-outline'
        : 'business-outline';

    onAddAccount?.({
      name: newAccountName.trim(),
      type: newAccountType,
      balance: balanceNum,
      currency: newAccountCurrency || currency,
      includeInNetBalance: true,
      color: selectedInstitution?.color || theme.primary,
      icon: resolvedIcon,
      institutionId: selectedInstitution?.id,
      cardVariant: newAccountVariant.trim() || undefined,
      backgroundImageUri: newAccountPhotoUri,
    });

    setIsAddAccountOpen(false);
    setNewAccountBalance('');
    setNewAccountCurrency(currency);
    setNewAccountPhotoUri(null);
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

  const netWorth = calculateNetWorth(accounts, debts, currency, fxRates);
  const totalAssets = calculateTotalAssets(accounts, currency, fxRates);
  const totalLiabilities = calculateTotalLiabilities(accounts, debts, currency, fxRates);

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

  const last7Days = Array.from({ length: 7 }).map((_, i) => {
    const dayKey = shiftLocalDate(todayStr, -(6 - i));
    const [y, m, dayNum] = dayKey.split('-').map(Number);
    const d = new Date(y, m - 1, dayNum);
    const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
    const amount = transactions
      .filter(t => t.type === 'expense' && t.date === dayKey)
      .reduce((s, t) => s + t.amount, 0);
    return { dayName, amount };
  });

  const maxBar = Math.max(...last7Days.map(d => d.amount), 50);
  const total7DaySpend = last7Days.reduce((s, d) => s + d.amount, 0);
  const barSignature = last7Days.map(d => d.amount).join(',');

  useEffect(() => {
    if (reduceMotionRef.current) {
      barAnims.forEach(anim => anim.setValue(1));
      return;
    }
    barAnims.forEach(anim => anim.setValue(0));
    Animated.stagger(
      35,
      barAnims.map(anim =>
        Animated.spring(anim, {
          toValue: 1,
          ...springs.gentle,
          useNativeDriver: true,
        })
      )
    ).start();
  }, [barSignature, barAnims]);

  const heroOpacity = heroAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 1],
  });
  const heroTranslateY = heroAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [6, 0],
  });
  const listOpacity = listAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 1],
  });
  const listTranslateY = listAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [6, 0],
  });

  const activeAccounts = useMemo(() => accounts.filter(a => !a.archivedAt), [accounts]);
  const archivedAccounts = useMemo(() => accounts.filter(a => Boolean(a.archivedAt)), [accounts]);

  // Partition active accounts cleanly into non-overlapping groups
  const grouped = useMemo(() => {
    const cash: Account[] = [];
    const ewallets: Account[] = [];
    const digitalBanks: Account[] = [];
    const traditionalBanks: Account[] = [];
    const credit: Account[] = [];
    const investments: Account[] = [];

    for (const acc of activeAccounts) {
      const inst = getInstitution(acc.institutionId || acc.name);
      if (acc.type === 'credit' || acc.type === 'loans' || inst?.category === 'credit_line') {
        credit.push(acc);
      } else if (acc.type === 'stocks' || acc.type === 'crypto' || acc.type === 'assets') {
        investments.push(acc);
      } else if (inst?.category === 'wallet') {
        ewallets.push(acc);
      } else if (inst?.category === 'digital_bank') {
        digitalBanks.push(acc);
      } else if (
        inst?.category === 'traditional_bank' ||
        acc.name.toLowerCase().includes('bank')
      ) {
        traditionalBanks.push(acc);
      } else {
        cash.push(acc);
      }
    }

    return { cash, ewallets, digitalBanks, traditionalBanks, credit, investments };
  }, [activeAccounts]);

  const openAccountEditor = (account: Account) => {
    setEditingAccount(account);
    setEditBalanceText(account.balance === 0 ? '' : account.balance.toString());
    setEditBalanceExpr('');
    setEditVariantText(account.cardVariant || '');
    setEditPhotoUri(account.backgroundImageUri || null);
    setShowCardCustomize(false);
  };

  const editingInstitution = editingAccount
    ? getInstitution(editingAccount.institutionId || editingAccount.name)
    : undefined;

  const allFilterChips: { key: CategoryFilter; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: activeAccounts.length },
    { key: 'cash', label: 'Cash', count: grouped.cash.length },
    { key: 'ewallets', label: 'E-wallets', count: grouped.ewallets.length },
    { key: 'digital_banks', label: 'Digital banks', count: grouped.digitalBanks.length },
    { key: 'banks', label: 'Bank accounts', count: grouped.traditionalBanks.length },
    { key: 'credit', label: 'Credit cards', count: grouped.credit.length },
    { key: 'investments', label: 'Investments', count: grouped.investments.length },
  ];
  const filterChips = allFilterChips.filter(chip => chip.key === 'all' || chip.count > 0);

  const sectionsToRender = [
    {
      key: 'cash',
      filterKey: 'cash' as CategoryFilter,
      title: 'Cash',
      dotColor: theme.primary,
      items: grouped.cash,
      isCredit: false,
    },
    {
      key: 'ewallets',
      filterKey: 'ewallets' as CategoryFilter,
      title: 'E-wallets',
      dotColor: '#005CE6',
      items: grouped.ewallets,
      isCredit: false,
    },
    {
      key: 'digital_banks',
      filterKey: 'digital_banks' as CategoryFilter,
      title: 'Digital banks',
      dotColor: '#00E5FF',
      items: grouped.digitalBanks,
      isCredit: false,
    },
    {
      key: 'banks',
      filterKey: 'banks' as CategoryFilter,
      title: 'Bank accounts',
      dotColor: '#3B82F6',
      items: grouped.traditionalBanks,
      isCredit: false,
    },
    {
      key: 'credit',
      filterKey: 'credit' as CategoryFilter,
      title: 'Credit cards & loans',
      dotColor: '#F59E0B',
      items: grouped.credit,
      isCredit: true,
    },
    {
      key: 'investments',
      filterKey: 'investments' as CategoryFilter,
      title: 'Investments & assets',
      dotColor: '#8B5CF6',
      items: grouped.investments,
      isCredit: false,
    },
  ].filter(sec => sec.items.length > 0 && (categoryFilter === 'all' || categoryFilter === sec.filterKey));

  const viewModes: { mode: WalletViewMode; icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
    { mode: 'stack', icon: 'layers-outline', label: 'Stacked deck view' },
    { mode: 'banner', icon: 'albums-outline', label: 'Branded banner view' },
    { mode: 'grid', icon: 'grid-outline', label: 'Grid view' },
    { mode: 'compact', icon: 'list-outline', label: 'Compact list view' },
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Home Summary Section */}
      <View style={styles.summaryContainer}>
        <View style={styles.spentTodayCard}>
          <View style={styles.periodHeaderRow}>
            <View style={styles.periodRow}>
              <ScalePressable
                pressScale={0.94}
                style={[styles.periodChip, period === 'net' && styles.periodChipActive]}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                android_ripple={{ color: 'rgba(255, 255, 255, 0.1)', borderless: false }}
                onPress={() => handlePeriodChange('net')}
              >
                <Text style={[styles.periodChipText, period === 'net' && styles.periodChipTextActive]}>
                  Net Worth
                </Text>
              </ScalePressable>

              <ScalePressable
                pressScale={0.94}
                style={[styles.periodChip, period === 'month' && styles.periodChipActive]}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                android_ripple={{ color: 'rgba(255, 255, 255, 0.1)', borderless: false }}
                onPress={() => handlePeriodChange('month')}
              >
                <Text style={[styles.periodChipText, period === 'month' && styles.periodChipTextActive]}>
                  Month
                </Text>
              </ScalePressable>

              <ScalePressable
                pressScale={0.94}
                style={[styles.periodChip, period === 'today' && styles.periodChipActive]}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                android_ripple={{ color: 'rgba(255, 255, 255, 0.1)', borderless: false }}
                onPress={() => handlePeriodChange('today')}
              >
                <Text style={[styles.periodChipText, period === 'today' && styles.periodChipTextActive]}>
                  Today
                </Text>
              </ScalePressable>
            </View>

            {/* Balance Privacy Eye Toggle (matches Image 1) */}
            <ScalePressable
              pressScale={0.88}
              accessibilityRole="button"
              accessibilityLabel={isBalanceHidden ? 'Show balances' : 'Hide balances'}
              hitSlop={10}
              style={styles.privacyEyeBtn}
              onPress={() => onToggleBalanceHidden?.()}
            >
              <Ionicons
                name={isBalanceHidden ? 'eye-off-outline' : 'eye-outline'}
                size={18}
                color={theme.textSecondary}
              />
            </ScalePressable>
          </View>

          <Animated.View
            style={{
              opacity: heroOpacity,
              transform: [{ translateY: heroTranslateY }],
            }}
          >
            <Text style={styles.metricLabel}>
              {period === 'net' ? 'Total Net Worth' : period === 'month' ? 'Month Net Cash Flow' : 'Today Net Cash Flow'}
            </Text>

            <Text style={styles.metricBigAmount} numberOfLines={1} adjustsFontSizeToFit>
              {period === 'net'
                ? formatMaybeMasked(netWorth)
                : period === 'month'
                ? formatMaybeMasked(netCashflowMonth)
                : formatMaybeMasked(netCashflowToday)}
            </Text>

            {/* Dual Inflow/Outflow or Assets/Liabilities Indicators */}
            <View style={styles.metricSubRow}>
              <View style={[styles.submetricPill, { backgroundColor: theme.surface2 }]}>
                <Ionicons
                  name={period === 'net' ? 'trending-up' : 'arrow-down'}
                  size={13}
                  color={theme.success}
                  accessible={false}
                  importantForAccessibility="no"
                />
                <Text style={[styles.submetricText, { color: theme.text }]}>
                  {period === 'net'
                    ? `Assets: ${formatMaybeMasked(totalAssets)}`
                    : `In: ${formatMaybeMasked(period === 'month' ? incomeMonth : incomeToday)}`}
                </Text>
              </View>

              <View style={[styles.submetricPill, { backgroundColor: theme.surface2 }]}>
                <Ionicons
                  name={period === 'net' ? 'trending-down' : 'arrow-up'}
                  size={13}
                  color={theme.danger}
                  accessible={false}
                  importantForAccessibility="no"
                />
                <Text style={[styles.submetricText, { color: theme.textSecondary }]}>
                  {period === 'net'
                    ? `Debts: ${formatMaybeMasked(totalLiabilities)}`
                    : `Out: ${formatMaybeMasked(period === 'month' ? spentMonth : spentToday)}`}
                </Text>
              </View>
            </View>
          </Animated.View>
        </View>

        {/* 7-Day Mini Chart Card (tap any bar to inspect that day) */}
        <View style={styles.chartCard}>
          <View style={styles.chartHeaderRow}>
            <Text style={styles.chartTitle}>7-Day Activity</Text>
            <Text style={styles.chartTotalText}>
              {selectedBarIndex !== null
                ? `${last7Days[selectedBarIndex].dayName} · ${formatMaybeMasked(last7Days[selectedBarIndex].amount)}`
                : total7DaySpend > 0
                ? `${formatMaybeMasked(total7DaySpend)} spent`
                : 'No spend yet'}
            </Text>
          </View>
          <View style={styles.chartBars}>
            {last7Days.map((bar, idx) => {
              const hasSpend = bar.amount > 0;
              const heightPercent = hasSpend
                ? Math.max(10, Math.round((bar.amount / maxBar) * 44))
                : 6;
              const isToday = idx === 6;
              const isSelected = selectedBarIndex === idx;
              const barScaleY = barAnims[idx].interpolate({
                inputRange: [0, 1],
                outputRange: [0.15, 1],
              });
              const barTranslateY = barAnims[idx].interpolate({
                inputRange: [0, 1],
                outputRange: [heightPercent * 0.42, 0],
              });
              return (
                <Pressable
                  key={idx}
                  accessibilityRole="button"
                  accessibilityLabel={`${bar.dayName}, ${formatMaybeMasked(bar.amount)} spent`}
                  accessibilityState={{ selected: isSelected }}
                  style={styles.barWrap}
                  onPress={() => setSelectedBarIndex(prev => (prev === idx ? null : idx))}
                >
                  <View style={styles.barTrack}>
                    <Animated.View
                      style={[
                        styles.barFill,
                        {
                          height: heightPercent,
                          backgroundColor: isSelected
                            ? theme.text
                            : isToday
                            ? isDark
                              ? '#D4D4D8'
                              : '#27272A'
                            : hasSpend
                            ? isDark
                              ? '#52525B'
                              : '#A1A1AA'
                            : theme.surface2,
                          transform: [{ translateY: barTranslateY }, { scaleY: barScaleY }],
                        },
                      ]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.barLabel,
                      (isToday || isSelected) && {
                        color: isSelected ? theme.text : theme.primaryLight,
                        fontWeight: '800',
                      },
                    ]}
                  >
                    {bar.dayName}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>

      {/* Quick Action Pills (inline glyph + label, no nested icon boxes) */}
      <View style={styles.quickActionsContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickActionsScroll}
        >
          <ScalePressable
            pressScale={0.95}
            accessibilityRole="button"
            accessibilityLabel="Add expense"
            style={styles.actionPill}
            android_ripple={{ color: 'rgba(255, 255, 255, 0.08)', borderless: false }}
            onPress={() => onOpenAddTransaction('expense')}
          >
            <Ionicons
              name="arrow-down"
              size={16}
              color={theme.danger}
              accessible={false}
              importantForAccessibility="no"
            />
            <Text style={styles.actionPillLabel} numberOfLines={1}>Expense</Text>
          </ScalePressable>

          <ScalePressable
            pressScale={0.95}
            accessibilityRole="button"
            accessibilityLabel="Add income"
            style={styles.actionPill}
            android_ripple={{ color: 'rgba(255, 255, 255, 0.08)', borderless: false }}
            onPress={() => onOpenAddTransaction('income')}
          >
            <Ionicons
              name="arrow-up"
              size={16}
              color={theme.success}
              accessible={false}
              importantForAccessibility="no"
            />
            <Text style={styles.actionPillLabel} numberOfLines={1}>Income</Text>
          </ScalePressable>

          <ScalePressable
            pressScale={0.95}
            accessibilityRole="button"
            accessibilityLabel="Add transfer"
            style={styles.actionPill}
            android_ripple={{ color: 'rgba(255, 255, 255, 0.08)', borderless: false }}
            onPress={() => onOpenAddTransaction('transfer')}
          >
            <Ionicons
              name="swap-horizontal"
              size={16}
              color={theme.textSecondary}
              accessible={false}
              importantForAccessibility="no"
            />
            <Text style={styles.actionPillLabel} numberOfLines={1}>Transfer</Text>
          </ScalePressable>

          <ScalePressable
            pressScale={0.95}
            accessibilityRole="button"
            accessibilityLabel="Calculator"
            style={styles.actionPill}
            android_ripple={{ color: 'rgba(255, 255, 255, 0.08)', borderless: false }}
            onPress={() => setIsStandaloneCalculatorOpen(true)}
          >
            <Ionicons
              name="calculator-outline"
              size={16}
              color={theme.textSecondary}
              accessible={false}
              importantForAccessibility="no"
            />
            <Text style={styles.actionPillLabel} numberOfLines={1}>Calculator</Text>
          </ScalePressable>

          {onOpenChat && (
            <ScalePressable
              pressScale={0.95}
              accessibilityRole="button"
              accessibilityLabel="AI Chat"
              style={styles.actionPill}
              android_ripple={{ color: 'rgba(255, 255, 255, 0.08)', borderless: false }}
              onPress={onOpenChat}
            >
              <Ionicons
                name="chatbubble-ellipses-outline"
                size={16}
                color={theme.textSecondary}
                accessible={false}
                importantForAccessibility="no"
              />
              <Text style={styles.actionPillLabel} numberOfLines={1}>Chat</Text>
            </ScalePressable>
          )}
        </ScrollView>
      </View>

      {/* Account Category Filter Chips (Image 1) */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterPillsScroll}
      >
        {filterChips.map(chip => {
          const isActive = categoryFilter === chip.key;
          return (
            <ScalePressable
              key={chip.key}
              pressScale={0.94}
              style={[styles.walletFilterChip, isActive && styles.walletFilterChipActive]}
              onPress={() => {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                setCategoryFilter(chip.key);
              }}
            >
              <Text style={[styles.walletFilterChipText, isActive && styles.walletFilterChipTextActive]}>
                {chip.label}
              </Text>
            </ScalePressable>
          );
        })}
      </ScrollView>

      {/* Account Count + View Switcher Bar + Add Account (Image 1) */}
      <View style={styles.viewToolbarRow}>
        <View style={styles.viewToolbarLeft}>
          <Text style={styles.accountCountText}>
            {activeAccounts.length} {activeAccounts.length === 1 ? 'account' : 'accounts'}
          </Text>
          <ScalePressable
            pressScale={0.94}
            style={styles.addAccountMiniBtn}
            hitSlop={8}
            onPress={() => setIsAddAccountOpen(true)}
          >
            <Ionicons name="add" size={15} color={theme.primaryLight} />
            <Text style={styles.addAccountMiniText}>Add</Text>
          </ScalePressable>
        </View>

        <View style={styles.viewSwitcherPill}>
          {viewModes.map(vm => {
            const active = viewMode === vm.mode;
            return (
              <ScalePressable
                key={vm.mode}
                pressScale={0.9}
                accessibilityRole="button"
                accessibilityLabel={vm.label}
                hitSlop={{ top: 5, bottom: 5, left: 2, right: 2 }}
                style={[styles.viewSwitchIconBtn, active && styles.viewSwitchIconBtnActive]}
                onPress={() => handleViewModeChange(vm.mode)}
              >
                <Ionicons
                  name={vm.icon}
                  size={16}
                  color={active ? '#FFFFFF' : theme.textSecondary}
                />
              </ScalePressable>
            );
          })}
        </View>
      </View>

      {/* Account Groups */}
      <Animated.View
        style={{
          opacity: listOpacity,
          transform: [{ translateY: listTranslateY }],
        }}
      >
      {sectionsToRender.map(sec => {
        const isCollapsed = Boolean(collapsedSections[sec.key]);
        const isExpandedDeck = Boolean(expandedStacks[sec.key]);
        const subtotal = sec.items.reduce((sum, acc) => {
          const converted = convertCurrency(acc.balance, acc.currency || currency, currency, fxRates);
          return sum + (sec.isCredit ? -Math.max(0, converted) : converted);
        }, 0);

        return (
          <View key={sec.key} style={styles.accountGroupContainer}>
            {/* Collapsible Section Header with Subtotal */}
            <View style={styles.sectionHeaderRow}>
              <Pressable
                style={({ pressed }) => [styles.sectionCollapseTrigger, pressed && { opacity: 0.72 }]}
                onPress={() => toggleSectionCollapsed(sec.key)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <View style={[styles.groupBadgeDot, { backgroundColor: sec.dotColor }]} />
                <Text style={styles.sectionGroupTitle}>{sec.title}</Text>
                <Ionicons
                  name={isCollapsed ? 'chevron-forward' : 'chevron-down'}
                  size={14}
                  color={theme.textSecondary}
                />
              </Pressable>

              <View style={styles.sectionHeaderRight}>
                {viewMode === 'stack' && sec.items.length > 1 && !isCollapsed && (
                  <ScalePressable
                    pressScale={0.93}
                    style={styles.fanToggleBtn}
                    onPress={() => toggleStackExpanded(sec.key)}
                    hitSlop={8}
                  >
                    <Text style={styles.fanToggleText}>
                      {isExpandedDeck ? 'Stack' : 'Expand'}
                    </Text>
                  </ScalePressable>
                )}
                <Text style={styles.sectionSubtotalText}>
                  {formatMaybeMasked(subtotal)}
                </Text>
              </View>
            </View>

            {/* Cards List / Stack / Grid */}
            {!isCollapsed && (
              <View style={viewMode === 'grid' ? styles.gridSectionWrap : undefined}>
                {sec.items.map((account, idx) => (
                  <WalletAccountCard
                    key={account.id}
                    account={account}
                    viewMode={viewMode}
                    isBalanceHidden={isBalanceHidden}
                    index={idx}
                    isLastInStack={idx === sec.items.length - 1}
                    isExpandedStack={isExpandedDeck}
                    onPress={() => openAccountEditor(account)}
                  />
                ))}
              </View>
            )}
          </View>
        );
      })}
      </Animated.View>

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
          {showArchived && (
            <View style={viewMode === 'grid' ? styles.gridSectionWrap : undefined}>
              {archivedAccounts.map((account, idx) => (
                <WalletAccountCard
                  key={account.id}
                  account={account}
                  viewMode={viewMode === 'stack' ? 'banner' : viewMode}
                  isBalanceHidden={isBalanceHidden}
                  index={idx}
                  onPress={() => openAccountEditor(account)}
                />
              ))}
            </View>
          )}
        </View>
      )}

      {/* Bottom spacer */}
      <View style={{ height: bottomInset + 110 }} />

      {/* Edit Account & Card Appearance Sheet */}
      <Modal
        visible={!!editingAccount}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingAccount(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              Keyboard.dismiss();
              setEditingAccount(null);
            }}
          />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.keyboardAvoidContainer}
          >
            <View
              style={[
                styles.editSheetCard,
                {
                  maxHeight: '88%',
                  paddingBottom:
                    Platform.OS === 'android'
                      ? Math.max(bottomInset + 16, 48)
                      : Math.max(bottomInset, 22),
                },
              ]}
            >
              <View style={styles.modalHeaderRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.editCardTitle}>{editingAccount?.name}</Text>
                <Text style={styles.editCardSub}>
                  {editVariantText || editingInstitution?.defaultSubtitle || editingAccount?.type}
                </Text>
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.customizePillBtn,
                  showCardCustomize && styles.customizePillBtnActive,
                  pressed && { opacity: 0.78 },
                ]}
                onPress={() => setShowCardCustomize(prev => !prev)}
              >
                <Ionicons
                  name="color-palette-outline"
                  size={15}
                  color={showCardCustomize ? '#FFFFFF' : theme.primaryLight}
                />
                <Text
                  style={[
                    styles.customizePillText,
                    showCardCustomize && { color: '#FFFFFF' },
                  ]}
                >
                  Card Style
                </Text>
              </Pressable>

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

            {/* Optional Card Customization Panel (Variant & Photo Background) */}
            {showCardCustomize ? (
              <View style={styles.customizeCardPanel}>
                <Text style={styles.inputFieldLabel}>Card Label / Variant</Text>
                {editingInstitution?.variants && editingInstitution.variants.length > 0 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.variantPillsRow}
                  >
                    {editingInstitution.variants.map(v => {
                      const active = editVariantText === v;
                      return (
                        <Pressable
                          key={v}
                          style={[styles.variantChip, active && styles.variantChipActive]}
                          onPress={() => setEditVariantText(v)}
                        >
                          <Text style={[styles.variantChipText, active && styles.variantChipTextActive]}>
                            {v}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                )}

                <TextInput
                  style={[styles.textInputFull, { marginBottom: 12 }]}
                  value={editVariantText}
                  onChangeText={setEditVariantText}
                  placeholder="e.g. Maya Black, Savings, Cash"
                  placeholderTextColor={theme.placeholder}
                />

                <Text style={styles.inputFieldLabel}>Custom Photo Background</Text>
                <View style={styles.photoPickerRow}>
                  <Pressable
                    style={styles.pickPhotoBtn}
                    onPress={async () => {
                      const uri = await pickCardBackgroundImage();
                      if (uri) setEditPhotoUri(uri);
                    }}
                  >
                    <Ionicons name="image-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.pickPhotoBtnText}>
                      {editPhotoUri ? 'Change Photo' : 'Choose Photo'}
                    </Text>
                  </Pressable>

                  {editPhotoUri ? (
                    <Pressable
                      style={styles.removePhotoBtn}
                      onPress={() => setEditPhotoUri(null)}
                    >
                      <Ionicons name="close-circle-outline" size={16} color={theme.dangerText} />
                      <Text style={styles.removePhotoBtnText}>Remove</Text>
                    </Pressable>
                  ) : null}
                </View>

                <Pressable
                  style={styles.saveStyleBtn}
                  onPress={() => {
                    if (editingAccount) {
                      onUpdateAccount?.(editingAccount.id, {
                        cardVariant: editVariantText.trim() || undefined,
                        backgroundImageUri: editPhotoUri,
                      });
                      setShowCardCustomize(false);
                    }
                  }}
                >
                  <Text style={styles.saveBtnText}>Apply Card Style</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={styles.editAmountHero}>
                  {editBalanceExpr ? (
                    <Text style={styles.editAmountExpr} numberOfLines={1}>
                      {editBalanceExpr}
                    </Text>
                  ) : null}
                  <View style={styles.editAmountRow}>
                    <Text style={styles.currencyPrefix}>
                      {getCurrencySymbol(currency)}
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
                      if (onUpdateAccount) {
                        onUpdateAccount(editingAccount.id, {
                          balance: resolvedVal,
                          cardVariant: editVariantText.trim() || undefined,
                          backgroundImageUri: editPhotoUri,
                        });
                      } else {
                        onUpdateAccountBalance?.(editingAccount.id, resolvedVal);
                      }
                      setEditingAccount(null);
                    }
                  }}
                />
              </>
            )}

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
                <Ionicons name="trash-outline" size={16} color={theme.dangerText} />
                <Text style={styles.deleteAccountBtnText}>Delete Account</Text>
              </Pressable>
            </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Add New Bank / Wallet Account Full-Screen Sheet (keyboard-safe on Android & iOS) */}
      <FullScreenSheet
        visible={isAddAccountOpen}
        title="Add Account"
        onClose={() => {
          Keyboard.dismiss();
          setIsAddAccountOpen(false);
          setIsNewAccountKeypadOpen(false);
        }}
        footer={
          isNewAccountKeypadOpen ? (
            <CalculatorKeypad
              currency={newAccountCurrency || currency}
              initialValue={newAccountBalance || '0'}
              showPreview={false}
              compact
              onValueChange={(_val, cur) => setNewAccountBalance(cur)}
              onHidePress={() => setIsNewAccountKeypadOpen(false)}
              showFooterAction
              footerActionLabel="Create Account"
              onFooterActionPress={resolvedVal => handleCreateAccount(resolvedVal)}
            />
          ) : (
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.88 }]}
              android_ripple={{ color: 'rgba(255, 255, 255, 0.2)' }}
              onPress={() => handleCreateAccount()}
            >
              <Text style={styles.saveBtnText}>Create Account</Text>
            </Pressable>
          )
        }
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.addAccountScrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
                  <Text style={styles.selectInstitutionLabel}>Institution or Custom</Text>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.institutionsScroll}
                  >
                    <Pressable
                      style={({ pressed }) => [
                        styles.institutionChip,
                        !selectedInstitution && styles.institutionChipActive,
                        pressed && { opacity: 0.8 },
                      ]}
                      onPress={() => handleSelectInstitution(null)}
                    >
                      <View style={[styles.institutionLogoBox, { backgroundColor: theme.surface2 }]}>
                        <Ionicons name="add-outline" size={20} color={theme.text} />
                      </View>
                      <Text
                        style={[styles.institutionChipName, !selectedInstitution && styles.institutionChipNameActive]}
                        numberOfLines={1}
                      >
                        Custom
                      </Text>
                    </Pressable>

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

                  <Text style={styles.inputFieldLabel}>Account Name</Text>
                  <TextInput
                    style={styles.textInputFull}
                    value={newAccountName}
                    onChangeText={setNewAccountName}
                    placeholder="e.g. GoTrade, GCash, Maya, Cash Wallet"
                    placeholderTextColor={theme.placeholder}
                    onFocus={() => setIsNewAccountKeypadOpen(false)}
                  />

                  <Text style={[styles.inputFieldLabel, { marginTop: 12 }]}>Account Type</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.variantPillsRow}
                  >
                    {ACCOUNT_TYPE_OPTIONS.map(opt => {
                      const active = newAccountType === opt.type;
                      return (
                        <Pressable
                          key={opt.type}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          style={[
                            styles.variantChip,
                            { flexDirection: 'row', alignItems: 'center', gap: 5 },
                            active && styles.variantChipActive,
                          ]}
                          onPress={() => {
                            setNewAccountType(opt.type);
                            if (opt.type === 'stocks' && !selectedInstitution && newAccountCurrency === 'PHP') {
                              setNewAccountCurrency('USD');
                            }
                          }}
                        >
                          <Ionicons
                            name={opt.icon}
                            size={14}
                            color={active ? theme.text : theme.textSecondary}
                            accessible={false}
                            importantForAccessibility="no"
                          />
                          <Text style={[styles.variantChipText, active && styles.variantChipTextActive]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  <Text style={[styles.inputFieldLabel, { marginTop: 6 }]}>Currency</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.variantPillsRow}
                  >
                    {ACCOUNT_CURRENCY_OPTIONS.map(code => {
                      const active = newAccountCurrency === code;
                      return (
                        <Pressable
                          key={code}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          style={[styles.variantChip, active && styles.variantChipActive]}
                          onPress={() => setNewAccountCurrency(code)}
                        >
                          <Text style={[styles.variantChipText, active && styles.variantChipTextActive]}>
                            {code}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  {selectedInstitution?.variants && selectedInstitution.variants.length > 0 && (
                    <View style={{ marginTop: 12 }}>
                      <Text style={styles.inputFieldLabel}>Card Variant</Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.variantPillsRow}
                      >
                        {selectedInstitution.variants.map(v => {
                          const active = newAccountVariant === v;
                          return (
                            <Pressable
                              key={v}
                              style={[styles.variantChip, active && styles.variantChipActive]}
                              onPress={() => setNewAccountVariant(v)}
                            >
                              <Text style={[styles.variantChipText, active && styles.variantChipTextActive]}>
                                {v}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    </View>
                  )}

                  {!selectedInstitution && (
                    <View style={{ marginTop: 12 }}>
                      <Text style={styles.inputFieldLabel}>Card Background Photo (Optional)</Text>
                      <View style={styles.photoPickerRow}>
                        <Pressable
                          style={styles.pickPhotoBtn}
                          onPress={async () => {
                            const uri = await pickCardBackgroundImage();
                            if (uri) setNewAccountPhotoUri(uri);
                          }}
                        >
                          <Ionicons name="image-outline" size={16} color={theme.text} />
                          <Text style={styles.pickPhotoBtnText}>
                            {newAccountPhotoUri ? 'Photo Selected' : 'Pick Photo'}
                          </Text>
                        </Pressable>
                        {newAccountPhotoUri ? (
                          <Pressable
                            style={styles.removePhotoBtn}
                            onPress={() => setNewAccountPhotoUri(null)}
                          >
                            <Ionicons name="close-circle-outline" size={16} color={theme.dangerText} />
                            <Text style={styles.removePhotoBtnText}>Clear</Text>
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  )}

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
                      {getCurrencySymbol(newAccountCurrency || currency)}
                    </Text>
                    <Text style={styles.balanceDisplayValue}>
                      {formatNumberWithCommas(newAccountBalance || '0')}
                    </Text>
                    <Ionicons
                      name="calculator-outline"
                      size={18}
                      color={isNewAccountKeypadOpen ? theme.primaryLight : theme.textSecondary}
                    />
                  </Pressable>
        </ScrollView>
      </FullScreenSheet>

      {/* Standalone Calculator Sheet */}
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
};

const createStyles = (theme: ThemeColors) => StyleSheet.create({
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
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  periodHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  periodRow: {
    flexDirection: 'row',
    backgroundColor: theme.surface2,
    borderRadius: 14,
    padding: 3,
    gap: 2,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  privacyEyeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodChip: {
    minHeight: 34,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 11,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  periodChipActive: {
    backgroundColor: theme.primary,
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
    fontVariant: ['tabular-nums'],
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
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  chartCard: {
    backgroundColor: theme.surface1,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  chartHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  chartTitle: {
    color: theme.textSecondary,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  chartTotalText: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  chartBars: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 66,
  },
  barWrap: {
    alignItems: 'center',
    flex: 1,
    gap: 6,
  },
  barTrack: {
    height: 46,
    justifyContent: 'flex-end',
  },
  barFill: {
    width: 18,
    borderRadius: 6,
  },
  barLabel: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  quickActionsContainer: {
    marginBottom: 14,
  },
  quickActionsScroll: {
    flexDirection: 'row',
    gap: 8,
    paddingRight: 8,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 42,
    backgroundColor: theme.surface1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 7,
  },
  actionPillLabel: {
    color: theme.text,
    fontSize: 13,
    fontWeight: '700',
  },

  /* Filter Chips + View Switcher Bar (matches Image 1) */
  filterPillsScroll: {
    gap: 8,
    paddingBottom: 12,
  },
  walletFilterChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: theme.surface1,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    justifyContent: 'center',
  },
  walletFilterChipActive: {
    backgroundColor: theme.text,
    borderColor: theme.text,
  },
  walletFilterChipText: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  walletFilterChipTextActive: {
    color: theme.background,
  },
  viewToolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  viewToolbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  accountCountText: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  addAccountMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: theme.primarySoft,
    paddingHorizontal: 10,
    minHeight: 34,
    borderRadius: 10,
  },
  addAccountMiniText: {
    color: theme.primaryLight,
    fontSize: 12,
    fontWeight: '700',
  },
  viewSwitcherPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface1,
    borderRadius: 16,
    padding: 3,
    gap: 2,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  viewSwitchIconBtn: {
    width: 38,
    height: 34,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewSwitchIconBtnActive: {
    backgroundColor: theme.surface2,
  },

  /* Section Group Headers */
  accountGroupContainer: {
    marginBottom: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  sectionCollapseTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  groupBadgeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  sectionGroupTitle: {
    color: theme.text,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  sectionHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  fanToggleBtn: {
    backgroundColor: theme.surface1,
    borderRadius: 8,
    minHeight: 32,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  fanToggleText: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  sectionSubtotalText: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  gridSectionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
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
  customizePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.primarySoft,
    paddingHorizontal: 10,
    height: 36,
    borderRadius: 18,
    marginRight: 8,
  },
  customizePillBtnActive: {
    backgroundColor: theme.primary,
  },
  customizePillText: {
    color: theme.primaryLight,
    fontSize: 12,
    fontWeight: '700',
  },
  customizeCardPanel: {
    paddingVertical: 14,
  },
  variantPillsRow: {
    gap: 8,
    paddingBottom: 10,
  },
  variantChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  variantChipActive: {
    backgroundColor: theme.primarySoft,
    borderColor: theme.primary,
  },
  variantChipText: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  variantChipTextActive: {
    color: '#FFFFFF',
  },
  photoPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  pickPhotoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  pickPhotoBtnText: {
    color: theme.text,
    fontSize: 13,
    fontWeight: '700',
  },
  removePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: theme.dangerSurface,
  },
  removePhotoBtnText: {
    color: theme.dangerText,
    fontSize: 13,
    fontWeight: '700',
  },
  saveStyleBtn: {
    minHeight: 48,
    borderRadius: 16,
    backgroundColor: theme.text,
    alignItems: 'center',
    justifyContent: 'center',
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
  addAccountScrollContent: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 24,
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
    color: theme.primaryLight,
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
    minHeight: 52,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: theme.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: theme.background,
    fontSize: 16,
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
    backgroundColor: theme.dangerSurface,
  },
  deleteAccountBtnText: {
    color: theme.dangerText,
    fontSize: 13,
    fontWeight: '700',
  },
});
