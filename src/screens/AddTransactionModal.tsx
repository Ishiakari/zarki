import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Alert,
  Animated,
  Easing,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalculatorKeypad } from '../components/CalculatorKeypad';
import { ScalePressable } from '../components/ScalePressable';
import { Text, TextInput } from '../components/Typography';
import { formatNumberWithCommas } from '../domain/calculatorEngine';
import { convertCurrency, formatCurrency, getCurrencySymbol } from '../domain/calculator';
import {
  formatRelativeDateLabel,
  getLocalDateString,
  shiftLocalDate,
} from '../domain/dateUtils';
import { getInstitution } from '../domain/institutions';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { motionTokens, springs } from '../theme/motion';
import { Account, Category, Transaction, TransactionType } from '../types';

const CATEGORY_COLORS = [
  '#358AC9', '#907E4F', '#4EA898', '#E87A7A', '#96C2E3',
  '#8B5CF6', '#06B6D4', '#F59E0B', '#EC4899', '#64748B',
];

const AVAILABLE_CATEGORY_ICONS: (keyof typeof Ionicons.glyphMap)[] = [
  'cart-outline', 'restaurant-outline', 'cafe-outline', 'car-outline', 'flash-outline',
  'wifi-outline', 'home-outline', 'bag-handle-outline', 'medkit-outline', 'cut-outline',
  'film-outline', 'school-outline', 'people-outline', 'shield-checkmark-outline', 'paw-outline',
  'cash-outline', 'laptop-outline', 'storefront-outline', 'trending-up-outline', 'wallet-outline',
  'gift-outline', 'fitness-outline', 'airplane-outline', 'book-outline', 'game-controller-outline',
];

const TYPE_ORDER: TransactionType[] = ['expense', 'income', 'transfer'];

function getTypeMeta(theme: ThemeColors): Record<
  TransactionType,
  { label: string; activeBg: string; activeText: string; accent: string }
> {
  return {
    expense: {
      label: 'Expense',
      activeBg: theme.surface2,
      activeText: theme.text,
      accent: theme.danger,
    },
    income: {
      label: 'Income',
      activeBg: theme.surface2,
      activeText: theme.text,
      accent: theme.success,
    },
    transfer: {
      label: 'Transfer',
      activeBg: theme.surface2,
      activeText: theme.text,
      accent: theme.primaryLight,
    },
  };
}

type ActivePicker = null | 'from' | 'to' | 'category' | 'date';

export interface AddTransactionModalProps {
  visible: boolean;
  initialType?: TransactionType;
  initialAmount?: number;
  editingTransaction?: Transaction | null;
  currency?: string;
  fxRates?: Record<string, number>;
  onClose: () => void;
  accounts: Account[];
  categories: Category[];
  onAddTransaction: (data: {
    type: TransactionType;
    amount: number;
    toAmount?: number;
    accountId: string;
    toAccountId?: string;
    categoryId: string;
    date: string;
    note?: string;
  }) => void;
  onUpdateTransaction?: (
    txId: string,
    data: {
      type: TransactionType;
      amount: number;
      toAmount?: number;
      accountId: string;
      toAccountId?: string;
      categoryId: string;
      date: string;
      note?: string;
    }
  ) => void;
  onDeleteTransaction?: (txId: string) => void;
  onAddCategory?: (category: Omit<Category, 'id'>) => void;
}

function getAccountFallbackIcon(acc?: Account): keyof typeof Ionicons.glyphMap {
  if (!acc) return 'wallet-outline';
  if (acc.type === 'credit') return 'card-outline';
  if (acc.type === 'stocks') return 'trending-up-outline';
  if (acc.type === 'crypto') return 'logo-bitcoin';
  if (acc.type === 'loans') return 'receipt-outline';
  if (acc.name.toLowerCase().includes('bank')) return 'business-outline';
  return 'cash-outline';
}

const AccountAvatar: React.FC<{ account?: Account; size?: number }> = ({
  account,
  size = 34,
}) => {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const inst = account ? getInstitution(account.institutionId || account.name) : undefined;
  const radius = size / 2;
  const logoSize = Math.round(size * 0.68);

  if (inst) {
    return (
      <View
        style={[
          styles.avatarBase,
          {
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: inst.cardTheme.badgeBgColor,
          },
        ]}
      >
        <Image
          source={inst.logo}
          style={{ width: logoSize, height: logoSize, borderRadius: logoSize / 2 }}
          resizeMode="contain"
        />
      </View>
    );
  }

  const color = account?.color || theme.primary;
  return (
    <View
      style={[
        styles.avatarBase,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: `${color}22`,
        },
      ]}
    >
      <Ionicons
        name={getAccountFallbackIcon(account)}
        size={Math.round(size * 0.5)}
        color={color}
        accessible={false}
        importantForAccessibility="no"
      />
    </View>
  );
};

interface CustomCategoryPanelProps {
  kind: 'expense' | 'income';
  name: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  classification: 'needs' | 'wants' | 'savings';
  onChangeName: (value: string) => void;
  onChangeIcon: (value: keyof typeof Ionicons.glyphMap) => void;
  onChangeColor: (value: string) => void;
  onChangeClassification: (value: 'needs' | 'wants' | 'savings') => void;
  onCancel: () => void;
  onSave: () => void;
}

const CustomCategoryPanel: React.FC<CustomCategoryPanelProps> = ({
  kind,
  name,
  icon,
  color,
  classification,
  onChangeName,
  onChangeIcon,
  onChangeColor,
  onChangeClassification,
  onCancel,
  onSave,
}) => {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [nameError, setNameError] = useState(false);

  const handlePressSave = () => {
    if (!name.trim()) {
      setNameError(true);
      return;
    }
    setNameError(false);
    onSave();
  };

  return (
    <View style={styles.newCatCard}>
      <Text style={styles.newCatTitle}>
        New {kind === 'income' ? 'Income' : 'Expense'} Category
      </Text>

      <TextInput
        style={[styles.newCatInput, nameError && styles.newCatInputError]}
        placeholder="Category name"
        placeholderTextColor={theme.placeholder}
        value={name}
        onChangeText={val => {
          onChangeName(val);
          if (val.trim()) setNameError(false);
        }}
        returnKeyType="done"
        accessibilityLabel="Category name"
      />
      {nameError && <Text style={styles.newCatErrorText}>Enter a category name</Text>}

      <Text style={styles.newCatSubLabel}>Icon</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.iconPickerScroll}>
        {AVAILABLE_CATEGORY_ICONS.map(ic => {
          const isIconSelected = icon === ic;
          return (
            <Pressable
              key={ic}
              accessibilityRole="button"
              accessibilityState={{ selected: isIconSelected }}
              style={[
                styles.iconChip,
                isIconSelected && { backgroundColor: `${color}28`, borderColor: color },
              ]}
              onPress={() => onChangeIcon(ic)}
            >
              <Ionicons
                name={ic}
                size={18}
                color={isIconSelected ? color : theme.textSecondary}
                accessible={false}
                importantForAccessibility="no"
              />
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={[styles.newCatSubLabel, { marginTop: 12 }]}>Color</Text>
      <View style={styles.colorPaletteRow}>
        {CATEGORY_COLORS.map(c => (
          <Pressable
            key={c}
            accessibilityRole="button"
            accessibilityLabel={`Color ${c}`}
            accessibilityState={{ selected: color === c }}
            hitSlop={6}
            style={[
              styles.colorCircle,
              { backgroundColor: c },
              color === c && styles.colorCircleActive,
            ]}
            onPress={() => onChangeColor(c)}
          />
        ))}
      </View>

      {kind === 'expense' && (
        <View style={{ marginTop: 12 }}>
          <Text style={styles.newCatSubLabel}>Budget Group</Text>
          <View style={styles.catClassSwitchRow}>
            {(
              [
                { id: 'needs', label: 'Needs (50%)', activeStyle: styles.catClassBtnNeeds },
                { id: 'wants', label: 'Wants (30%)', activeStyle: styles.catClassBtnWants },
                { id: 'savings', label: 'Savings (20%)', activeStyle: styles.catClassBtnSavings },
              ] as const
            ).map(option => {
              const active = classification === option.id;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.catClassSwitchBtn, active && option.activeStyle]}
                  onPress={() => onChangeClassification(option.id)}
                >
                  <Text
                    style={[
                      styles.catClassSwitchText,
                      active && styles.catClassSwitchTextActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      <View style={styles.newCatActions}>
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [styles.newCatCancelBtn, pressed && { opacity: 0.7 }]}
          onPress={onCancel}
        >
          <Text style={styles.newCatCancelText}>Cancel</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [styles.newCatSaveBtn, pressed && { opacity: 0.85 }]}
          onPress={handlePressSave}
        >
          <Text style={styles.newCatSaveText}>Save Category</Text>
        </Pressable>
      </View>
    </View>
  );
};

export const AddTransactionModal: React.FC<AddTransactionModalProps> = ({
  visible,
  initialType = 'expense',
  initialAmount,
  editingTransaction = null,
  currency = 'PHP',
  fxRates,
  onClose,
  accounts,
  categories,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onAddCategory,
}) => {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const typeMeta = useMemo(() => getTypeMeta(theme), [theme]);
  const isEditing = Boolean(editingTransaction);

  const activeAccounts = useMemo(() => {
    const unarchived = accounts.filter(
      a =>
        !a.archivedAt ||
        a.id === editingTransaction?.accountId ||
        a.id === editingTransaction?.toAccountId
    );
    return unarchived.length > 0 ? unarchived : accounts;
  }, [accounts, editingTransaction]);

  const [type, setType] = useState<TransactionType>(initialType);
  const [amountStr, setAmountStr] = useState(initialAmount ? String(initialAmount) : '');
  const [toAmountStr, setToAmountStr] = useState('');
  const [accountId, setAccountId] = useState(activeAccounts[0]?.id || '');
  const [toAccountId, setToAccountId] = useState(
    activeAccounts[1]?.id || activeAccounts[0]?.id || ''
  );
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [txDate, setTxDate] = useState(() => getLocalDateString());
  const [note, setNote] = useState('');
  const [expressionStr, setExpressionStr] = useState('');
  const [isKeypadVisible, setIsKeypadVisible] = useState(true);
  const [amountError, setAmountError] = useState(false);
  const [activePicker, setActivePicker] = useState<ActivePicker>(null);

  // Custom Category State
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [customCatName, setCustomCatName] = useState('');
  const [customCatColor, setCustomCatColor] = useState(CATEGORY_COLORS[0]);
  const [customCatClassification, setCustomCatClassification] = useState<
    'needs' | 'wants' | 'savings'
  >('wants');
  const [customCatIcon, setCustomCatIcon] =
    useState<keyof typeof Ionicons.glyphMap>('pricetag-outline');
  const pendingCategoryLabelRef = useRef<string | null>(null);

  // Sliding segmented control & sheet entrance animations
  const [typeTrackWidth, setTypeTrackWidth] = useState(0);
  const reduceMotionRef = useRef(false);
  const typePillX = useRef(new Animated.Value(0)).current;
  const amountShake = useRef(new Animated.Value(0)).current;
  const sheetAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!activePicker) return;
    if (reduceMotionRef.current) {
      sheetAnim.setValue(1);
      return;
    }
    sheetAnim.setValue(0);
    Animated.spring(sheetAnim, {
      toValue: 1,
      ...springs.snappy,
      useNativeDriver: true,
    }).start();
  }, [activePicker, sheetAnim]);

  const sheetTranslateY = sheetAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [44, 0],
  });

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => {
        reduceMotionRef.current = enabled;
      })
      .catch(() => {});
  }, []);

  const typeSlotWidth = typeTrackWidth > 8 ? (typeTrackWidth - 8) / TYPE_ORDER.length : 0;

  useEffect(() => {
    if (typeSlotWidth <= 0) return;
    const targetX = TYPE_ORDER.indexOf(type) * typeSlotWidth;
    if (reduceMotionRef.current) {
      typePillX.setValue(targetX);
      return;
    }
    Animated.spring(typePillX, {
      toValue: targetX,
      ...springs.snappy,
      useNativeDriver: true,
    }).start();
  }, [type, typeSlotWidth, typePillX]);

  const triggerAmountShake = () => {
    if (reduceMotionRef.current) return;
    amountShake.setValue(0);
    Animated.sequence([
      Animated.timing(amountShake, { toValue: -7, duration: 45, useNativeDriver: true }),
      Animated.timing(amountShake, { toValue: 7, duration: 55, useNativeDriver: true }),
      Animated.timing(amountShake, { toValue: -4, duration: 45, useNativeDriver: true }),
      Animated.timing(amountShake, { toValue: 0, duration: 45, useNativeDriver: true }),
    ]).start();
  };

  const filteredCategories = useMemo(
    () => categories.filter(c => c.kind === (type === 'income' ? 'income' : 'expense')),
    [categories, type]
  );

  // Reset form cleanly whenever the logger opens
  useEffect(() => {
    if (visible) {
      setExpressionStr('');
      setAmountError(false);
      setActivePicker(null);
      setIsCreatingCategory(false);
      setIsKeypadVisible(true);

      const firstAcc = activeAccounts[0]?.id || '';
      const secondAcc = activeAccounts[1]?.id || firstAcc;

      if (editingTransaction) {
        setType(editingTransaction.type);
        setAmountStr(String(editingTransaction.amount));
        setToAmountStr(
          editingTransaction.toAmount !== undefined ? String(editingTransaction.toAmount) : ''
        );
        setAccountId(editingTransaction.accountId || firstAcc);
        setToAccountId(editingTransaction.toAccountId || secondAcc);
        setCategoryId(editingTransaction.categoryId || categories[0]?.id || '');
        setTxDate(editingTransaction.date || getLocalDateString());
        setNote(editingTransaction.note || '');
      } else {
        setType(initialType);
        setAmountStr(initialAmount !== undefined ? String(initialAmount) : '');
        setToAmountStr('');
        setTxDate(getLocalDateString());
        setNote('');
        setAccountId(prev => (activeAccounts.some(a => a.id === prev) ? prev : firstAcc));
        setToAccountId(prev => {
          if (activeAccounts.some(a => a.id === prev) && prev !== firstAcc) return prev;
          return secondAcc;
        });
      }
      Keyboard.dismiss();
    }
  }, [visible, initialType, initialAmount, editingTransaction, activeAccounts, categories]);

  // Keep selected category valid when switching between expense and income
  useEffect(() => {
    if (type === 'transfer') return;
    if (pendingCategoryLabelRef.current) {
      const created = filteredCategories.find(c => c.label === pendingCategoryLabelRef.current);
      if (created) {
        setCategoryId(created.id);
        pendingCategoryLabelRef.current = null;
        return;
      }
    }
    if (!filteredCategories.some(c => c.id === categoryId)) {
      setCategoryId(filteredCategories[0]?.id || '');
    }
  }, [type, filteredCategories, categoryId]);

  const handleClose = () => {
    Keyboard.dismiss();
    setAmountStr('');
    setToAmountStr('');
    setExpressionStr('');
    setNote('');
    setAmountError(false);
    setActivePicker(null);
    setIsCreatingCategory(false);
    onClose();
  };

  const handleSelectSourceAccount = (id: string) => {
    if (type === 'transfer' && id === toAccountId && activeAccounts.length > 1) {
      setToAccountId(accountId);
    }
    setAccountId(id);
    setActivePicker(null);
  };

  const handleSelectDestAccount = (id: string) => {
    if (id === accountId && activeAccounts.length > 1) {
      setAccountId(toAccountId);
    }
    setToAccountId(id);
    setActivePicker(null);
  };

  const handleSwapTransferAccounts = () => {
    const prevFrom = accountId;
    setAccountId(toAccountId);
    setToAccountId(prevFrom);
  };

  const handleCreateCustomCategory = () => {
    const trimmed = customCatName.trim();
    if (!trimmed) return;
    const kind = type === 'income' ? 'income' : 'expense';
    pendingCategoryLabelRef.current = trimmed;
    onAddCategory?.({
      label: trimmed,
      icon: customCatIcon,
      color: customCatColor,
      kind,
      classification: kind === 'expense' ? customCatClassification : undefined,
    });
    setCustomCatName('');
    setCustomCatClassification('wants');
    setIsCreatingCategory(false);
    setActivePicker(null);
    Keyboard.dismiss();
    setIsKeypadVisible(true);
  };

  const handleSave = (overrideAmount?: number) => {
    const num = typeof overrideAmount === 'number' ? overrideAmount : parseFloat(amountStr);
    if (isNaN(num) || num <= 0) {
      setAmountError(true);
      triggerAmountShake();
      return;
    }

    const srcAcc = activeAccounts.find(a => a.id === accountId) || activeAccounts[0];
    const dstAcc = activeAccounts.find(a => a.id === toAccountId) || activeAccounts[1] || activeAccounts[0];
    const srcCur = (srcAcc?.currency || currency).toUpperCase();
    const dstCur = (dstAcc?.currency || currency).toUpperCase();
    let resolvedToAmount: number | undefined;
    if (type === 'transfer' && srcCur !== dstCur) {
      const manualTo = parseFloat(toAmountStr.replace(/,/g, ''));
      if (!isNaN(manualTo) && manualTo > 0) {
        resolvedToAmount = manualTo;
      } else {
        resolvedToAmount = Math.round(convertCurrency(num, srcCur, dstCur, fxRates) * 100) / 100;
      }
    }

    const payload = {
      type,
      amount: num,
      toAmount: resolvedToAmount,
      accountId,
      toAccountId: type === 'transfer' ? toAccountId : undefined,
      categoryId: type === 'transfer' ? 'transfer' : categoryId,
      date: txDate || getLocalDateString(),
      note: note.trim() || undefined,
    };

    if (editingTransaction && onUpdateTransaction) {
      onUpdateTransaction(editingTransaction.id, payload);
    } else {
      onAddTransaction(payload);
    }

    handleClose();
  };

  const handleConfirmDelete = () => {
    if (!editingTransaction || !onDeleteTransaction) return;
    Alert.alert(
      'Delete Transaction',
      'Remove this transaction and adjust account balances?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            onDeleteTransaction(editingTransaction.id);
            handleClose();
          },
        },
      ]
    );
  };

  const handleFocusAmount = () => {
    Keyboard.dismiss();
    setActivePicker(null);
    setIsCreatingCategory(false);
    setIsKeypadVisible(true);
  };

  const openPicker = (picker: ActivePicker) => {
    Keyboard.dismiss();
    setIsCreatingCategory(false);
    setActivePicker(picker);
  };

  const androidStatusBarHeight = RNStatusBar.currentHeight || 28;
  const topInset =
    Platform.OS === 'android'
      ? Math.max(insets.top, androidStatusBarHeight)
      : Math.max(insets.top, 16);
  const bottomInset =
    Platform.OS === 'android'
      ? Math.max(insets.bottom, 16)
      : Math.max(insets.bottom, 20);
  const sheetBottomPad =
    Platform.OS === 'android'
      ? Math.max(insets.bottom + 20, 60)
      : Math.max(insets.bottom + 12, 28);

  const selectedAccount = activeAccounts.find(a => a.id === accountId) || activeAccounts[0];
  const selectedDestAccount = activeAccounts.find(a => a.id === toAccountId) || activeAccounts[1] || activeAccounts[0];
  const selectedCategory =
    filteredCategories.find(c => c.id === categoryId) || filteredCategories[0];

  const sourceCurrency = (selectedAccount?.currency || currency).toUpperCase();
  const destCurrency = (selectedDestAccount?.currency || currency).toUpperCase();
  const isCrossCurrencyTransfer = type === 'transfer' && sourceCurrency !== destCurrency;

  const currencySymbol = getCurrencySymbol(sourceCurrency);
  const parsedAmount = parseFloat(amountStr || '0');
  const hasAmount = !isNaN(parsedAmount) && parsedAmount > 0;
  const suggestedDestAmount =
    isCrossCurrencyTransfer && hasAmount
      ? Math.round(convertCurrency(parsedAmount, sourceCurrency, destCurrency, fxRates) * 100) / 100
      : 0;
  const activeTypeMeta = typeMeta[type];
  const formattedLiveAmount = hasAmount
    ? `${currencySymbol}${formatNumberWithCommas(amountStr)}`
    : '';
  const saveButtonLabel = !hasAmount
    ? 'Enter an amount'
    : isEditing
    ? `Save Changes · ${formattedLiveAmount}`
    : `Save ${formattedLiveAmount}`;

  const todayStr = getLocalDateString();
  const yesterdayStr = shiftLocalDate(todayStr, -1);
  const twoDaysAgoStr = shiftLocalDate(todayStr, -2);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={() => {
        if (activePicker) {
          setActivePicker(null);
        } else {
          handleClose();
        }
      }}
    >
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Top Navigation Bar */}
        <View style={[styles.header, { paddingTop: topInset + 6 }]}>
          <ScalePressable
            pressScale={0.9}
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={8}
            onPress={handleClose}
            style={styles.closeBtn}
          >
            <Ionicons name="close" size={20} color={theme.textSecondary} />
          </ScalePressable>

          <Text style={styles.headerTitle}>
            {isEditing ? 'Edit Transaction' : 'New Transaction'}
          </Text>

          {isEditing && onDeleteTransaction ? (
            <ScalePressable
              pressScale={0.9}
              accessibilityRole="button"
              accessibilityLabel="Delete transaction"
              hitSlop={8}
              onPress={handleConfirmDelete}
              style={styles.deleteHeaderBtn}
            >
              <Ionicons name="trash-outline" size={18} color={theme.dangerText} />
            </ScalePressable>
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>

        {/* Sliding Segmented Transaction Type Switcher (concentric radii: 14 outer / 10 inner) */}
        <View
          style={styles.typeTrack}
          onLayout={e => {
            const w = e.nativeEvent.layout.width;
            if (w !== typeTrackWidth) setTypeTrackWidth(w);
          }}
        >
          {typeSlotWidth > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.typeActivePill,
                {
                  width: typeSlotWidth,
                  backgroundColor: activeTypeMeta.activeBg,
                  transform: [{ translateX: typePillX }],
                },
              ]}
            />
          )}
          {TYPE_ORDER.map(t => {
            const isActive = type === t;
            const meta = typeMeta[t];
            return (
              <ScalePressable
                key={t}
                pressScale={0.96}
                containerStyle={{ flex: 1 }}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                style={[
                  styles.typeBtn,
                  typeSlotWidth === 0 && isActive && { backgroundColor: meta.activeBg },
                ]}
                onPress={() => setType(t)}
              >
                <Text style={[styles.typeBtnText, isActive && { color: meta.activeText }]}>
                  {meta.label}
                </Text>
              </ScalePressable>
            );
          })}
        </View>

        {/* Hero Amount Stage */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Amount ${currencySymbol}${formatNumberWithCommas(amountStr || '0')}`}
          style={styles.amountHero}
          onPress={handleFocusAmount}
        >
          <View style={styles.amountMetaRow}>
            {expressionStr ? (
              <Text style={styles.amountExpressionText} numberOfLines={1}>
                {expressionStr}
              </Text>
            ) : !isKeypadVisible ? (
              <Text style={styles.amountHintText}>Tap amount to open keypad</Text>
            ) : null}
          </View>

          <Animated.View
            style={[styles.amountNumberRow, { transform: [{ translateX: amountShake }] }]}
          >
            <Text style={[styles.amountCurrency, { color: activeTypeMeta.accent }]}>
              {currencySymbol}
            </Text>
            <Text
              style={[styles.amountValue, !hasAmount && styles.amountValueEmpty]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatNumberWithCommas(amountStr || '0')}
            </Text>
            {isKeypadVisible && (
              <View style={[styles.cursorBar, { backgroundColor: activeTypeMeta.accent }]} />
            )}
          </Animated.View>

          {amountError && (
            <View style={styles.errorRow}>
              <Ionicons
                name="alert-circle-outline"
                size={14}
                color={theme.danger}
                accessible={false}
                importantForAccessibility="no"
              />
              <Text style={styles.errorText}>Enter an amount greater than 0</Text>
            </View>
          )}
        </Pressable>

        {/* Native Grouped Form Card (Fits cleanly above keypad — zero scrolling required!) */}
        <View style={styles.formContainer}>
          <View style={styles.groupedCard}>
            {type === 'transfer' ? (
              /* Transfer From -> To Row with Swap Button */
              <View style={styles.transferRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`From account: ${selectedAccount?.name || 'Select'}`}
                  style={({ pressed }) => [styles.transferSide, pressed && styles.rowPressed]}
                  onPress={() => openPicker('from')}
                >
                  <AccountAvatar account={selectedAccount} size={32} />
                  <View style={styles.transferTextCol}>
                    <Text style={styles.rowCaption}>From</Text>
                    <Text style={styles.rowValue} numberOfLines={1}>
                      {selectedAccount?.name || 'Select'}
                    </Text>
                  </View>
                </Pressable>

                <ScalePressable
                  pressScale={0.9}
                  accessibilityRole="button"
                  accessibilityLabel="Swap transfer accounts"
                  hitSlop={8}
                  style={styles.swapBtn}
                  onPress={handleSwapTransferAccounts}
                >
                  <Ionicons name="swap-horizontal" size={16} color={theme.info} />
                </ScalePressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`To account: ${selectedDestAccount?.name || 'Select'}`}
                  style={({ pressed }) => [styles.transferSide, pressed && styles.rowPressed]}
                  onPress={() => openPicker('to')}
                >
                  <AccountAvatar account={selectedDestAccount} size={32} />
                  <View style={styles.transferTextCol}>
                    <Text style={styles.rowCaption}>To</Text>
                    <Text style={styles.rowValue} numberOfLines={1}>
                      {selectedDestAccount?.name || 'Select'}
                    </Text>
                  </View>
                </Pressable>
              </View>
            ) : (
              /* Single Account Row with Real Logo & Live Balance */
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Account: ${selectedAccount?.name || 'Select'}`}
                style={({ pressed }) => [styles.formRow, pressed && styles.rowPressed]}
                onPress={() => openPicker('from')}
              >
                <AccountAvatar account={selectedAccount} size={34} />
                <View style={styles.formRowMain}>
                  <Text style={styles.rowCaption}>Account</Text>
                  <Text style={styles.rowValue} numberOfLines={1}>
                    {selectedAccount?.name || 'Select account'}
                  </Text>
                </View>
                {selectedAccount && (
                  <Text style={styles.rowBalance} numberOfLines={1}>
                    {formatCurrency(selectedAccount.balance, selectedAccount.currency)}
                  </Text>
                )}
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={theme.textMuted}
                  accessible={false}
                  importantForAccessibility="no"
                />
              </Pressable>
            )}

            {/* Cross-Currency Received Amount Row (e.g. PHP -> USD GoTrade transfer) */}
            {isCrossCurrencyTransfer && (
              <>
                <View style={styles.rowDivider} />
                <View style={styles.fxReceivedRow}>
                  <View style={styles.fxReceivedLeft}>
                    <Text style={styles.rowCaption}>Received in {destCurrency}</Text>
                    <Text style={styles.fxReceivedHint}>
                      {hasAmount
                        ? `Est. ${formatCurrency(suggestedDestAmount, destCurrency)} (leave blank to auto-convert)`
                        : `Exact ${destCurrency} after FX & fees`}
                    </Text>
                  </View>
                  <View style={styles.fxReceivedInputWrap}>
                    <Text style={styles.fxReceivedSymbol}>{getCurrencySymbol(destCurrency)}</Text>
                    <TextInput
                      style={styles.fxReceivedInput}
                      value={toAmountStr}
                      onChangeText={setToAmountStr}
                      keyboardType="decimal-pad"
                      placeholder={hasAmount ? suggestedDestAmount.toFixed(2) : '0.00'}
                      placeholderTextColor={theme.placeholder}
                      accessibilityLabel={`Received amount in ${destCurrency}`}
                      onFocus={() => setIsKeypadVisible(false)}
                      onSubmitEditing={() => {
                        Keyboard.dismiss();
                        setIsKeypadVisible(true);
                      }}
                    />
                  </View>
                </View>
              </>
            )}

            {/* Category Row (for Expense & Income) */}
            {type !== 'transfer' && (
              <>
                <View style={styles.rowDivider} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Category: ${selectedCategory?.label || 'Select'}`}
                  style={({ pressed }) => [styles.formRow, pressed && styles.rowPressed]}
                  onPress={() => openPicker('category')}
                >
                  <View
                    style={[
                      styles.categoryIconCircle,
                      { backgroundColor: `${selectedCategory?.color || theme.primary}22` },
                    ]}
                  >
                    <Ionicons
                      name={
                        ((selectedCategory?.icon ||
                          (type === 'income'
                            ? 'trending-up-outline'
                            : 'pricetag-outline')) as keyof typeof Ionicons.glyphMap)
                      }
                      size={17}
                      color={selectedCategory?.color || theme.primary}
                      accessible={false}
                      importantForAccessibility="no"
                    />
                  </View>
                  <View style={styles.formRowMain}>
                    <Text style={styles.rowCaption}>Category</Text>
                    <Text style={styles.rowValue} numberOfLines={1}>
                      {selectedCategory?.label || 'Select category'}
                    </Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={theme.textMuted}
                    accessible={false}
                    importantForAccessibility="no"
                  />
                </Pressable>
              </>
            )}

            {/* Combined Note Input + Date Pill Row */}
            <View style={styles.rowDivider} />
            <View style={styles.noteDateRow}>
              <Ionicons
                name="create-outline"
                size={17}
                color={theme.textSecondary}
                accessible={false}
                importantForAccessibility="no"
              />
              <TextInput
                style={styles.inlineNoteInput}
                placeholder="Add a note..."
                placeholderTextColor={theme.placeholder}
                value={note}
                onChangeText={setNote}
                returnKeyType="done"
                accessibilityLabel="Note"
                onFocus={() => setIsKeypadVisible(false)}
                onSubmitEditing={() => {
                  Keyboard.dismiss();
                  setIsKeypadVisible(true);
                }}
              />
              <ScalePressable
                pressScale={0.94}
                accessibilityRole="button"
                accessibilityLabel={`Date: ${formatRelativeDateLabel(txDate)}`}
                style={styles.datePill}
                onPress={() => openPicker('date')}
              >
                <Ionicons
                  name="calendar-outline"
                  size={14}
                  color={theme.primaryLight}
                  accessible={false}
                  importantForAccessibility="no"
                />
                <Text style={styles.datePillText}>{formatRelativeDateLabel(txDate)}</Text>
              </ScalePressable>
            </View>
          </View>
        </View>

        {/* Sticky Bottom Keypad & State-Aware Save CTA */}
        <View style={[styles.bottomDock, { paddingBottom: bottomInset }]}>
          {isKeypadVisible ? (
            <CalculatorKeypad
              currency={selectedAccount?.currency || currency}
              initialValue={amountStr || '0'}
              showPreview={false}
              compact
              onValueChange={(val, curStr, expr) => {
                setAmountStr(curStr);
                setExpressionStr(expr);
                if (val > 0) setAmountError(false);
              }}
              onHidePress={() => setIsKeypadVisible(false)}
              showFooterAction
              footerActionLabel={saveButtonLabel}
              footerActionDisabled={!hasAmount}
              onFooterActionPress={resolvedVal => handleSave(resolvedVal)}
            />
          ) : (
            <View style={styles.collapsedDockActions}>
              <ScalePressable
                pressScale={0.94}
                accessibilityRole="button"
                accessibilityLabel="Open keypad"
                style={styles.reopenKeypadBtn}
                onPress={handleFocusAmount}
              >
                <Ionicons name="keypad-outline" size={16} color={theme.textSecondary} />
                <Text style={styles.reopenKeypadText}>Keypad</Text>
              </ScalePressable>
              <ScalePressable
                pressScale={0.97}
                containerStyle={{ flex: 1 }}
                accessibilityRole="button"
                accessibilityLabel={saveButtonLabel}
                accessibilityState={{ disabled: !hasAmount }}
                style={[styles.saveBtn, !hasAmount && styles.saveBtnDisabled]}
                android_ripple={{ color: 'rgba(255, 255, 255, 0.2)' }}
                onPress={() => handleSave()}
              >
                <Text style={[styles.saveBtnText, !hasAmount && styles.saveBtnTextDisabled]}>
                  {saveButtonLabel}
                </Text>
              </ScalePressable>
            </View>
          )}
        </View>

        {/* ===================================================== */}
        {/* NATIVE BOTTOM PICKER SHEETS (Account / Category / Date) */}
        {/* ===================================================== */}
        <Modal
          visible={activePicker !== null}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setActivePicker(null)}
        >
          <View style={styles.sheetBackdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => {
                setIsCreatingCategory(false);
                setActivePicker(null);
              }}
            />

            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              style={styles.sheetAvoidWrap}
            >
              <Animated.View
                style={[
                  styles.sheetCard,
                  {
                    paddingBottom: sheetBottomPad,
                    opacity: sheetAnim,
                    transform: [{ translateY: sheetTranslateY }],
                  },
                ]}
              >
                <View style={styles.sheetHandle} />

                {/* Account Picker Sheet */}
                {(activePicker === 'from' || activePicker === 'to') && (
                  <>
                    <View style={styles.sheetHeaderRow}>
                      <Text style={styles.sheetTitle}>
                        {type === 'transfer'
                          ? activePicker === 'from'
                            ? 'Transfer From'
                            : 'Transfer To'
                          : 'Select Account'}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Close picker"
                        hitSlop={10}
                        onPress={() => setActivePicker(null)}
                      >
                        <Ionicons name="close" size={20} color={theme.textSecondary} />
                      </Pressable>
                    </View>

                    <ScrollView
                      style={styles.sheetScroll}
                      showsVerticalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled"
                    >
                      {activeAccounts.map(acc => {
                        const isSelected =
                          activePicker === 'from'
                            ? accountId === acc.id
                            : toAccountId === acc.id;
                        const inst = getInstitution(acc.institutionId || acc.name);
                        const subtitle =
                          acc.cardVariant ||
                          inst?.defaultSubtitle ||
                          acc.type.charAt(0).toUpperCase() + acc.type.slice(1);
                        return (
                          <Pressable
                            key={acc.id}
                            accessibilityRole="button"
                            accessibilityState={{ selected: isSelected }}
                            style={({ pressed }) => [
                              styles.pickerAccountRow,
                              isSelected && styles.pickerAccountRowActive,
                              pressed && { opacity: 0.8 },
                            ]}
                            onPress={() =>
                              activePicker === 'from'
                                ? handleSelectSourceAccount(acc.id)
                                : handleSelectDestAccount(acc.id)
                            }
                          >
                            <AccountAvatar account={acc} size={38} />
                            <View style={styles.pickerAccountMeta}>
                              <Text style={styles.pickerAccountName} numberOfLines={1}>
                                {acc.name}
                              </Text>
                              <Text style={styles.pickerAccountSub} numberOfLines={1}>
                                {subtitle}
                              </Text>
                            </View>
                            <Text style={styles.pickerAccountBal}>
                              {formatCurrency(acc.balance, acc.currency)}
                            </Text>
                            {isSelected && (
                              <Ionicons
                                name="checkmark-circle"
                                size={20}
                                color={theme.primaryLight}
                              />
                            )}
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </>
                )}

                {/* Category Picker Sheet (Clean 2-Column Native Grid + New Category) */}
                {activePicker === 'category' && (
                  <>
                    <View style={styles.sheetHeaderRow}>
                      <Text style={styles.sheetTitle}>
                        {type === 'income' ? 'Income Category' : 'Expense Category'}
                      </Text>
                      <View style={styles.sheetHeaderActions}>
                        <ScalePressable
                          pressScale={0.94}
                          accessibilityRole="button"
                          style={styles.newCatPillBtn}
                          onPress={() => setIsCreatingCategory(prev => !prev)}
                        >
                          <Ionicons
                            name={isCreatingCategory ? 'chevron-back' : 'add'}
                            size={15}
                            color={theme.primaryLight}
                          />
                          <Text style={styles.newCatPillText}>
                            {isCreatingCategory ? 'Back' : 'New'}
                          </Text>
                        </ScalePressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Close picker"
                          hitSlop={10}
                          onPress={() => {
                            setIsCreatingCategory(false);
                            setActivePicker(null);
                          }}
                        >
                          <Ionicons name="close" size={20} color={theme.textSecondary} />
                        </Pressable>
                      </View>
                    </View>

                    <ScrollView
                      style={styles.sheetScroll}
                      showsVerticalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled"
                    >
                      {isCreatingCategory ? (
                        <CustomCategoryPanel
                          kind={type === 'income' ? 'income' : 'expense'}
                          name={customCatName}
                          icon={customCatIcon}
                          color={customCatColor}
                          classification={customCatClassification}
                          onChangeName={setCustomCatName}
                          onChangeIcon={setCustomCatIcon}
                          onChangeColor={setCustomCatColor}
                          onChangeClassification={setCustomCatClassification}
                          onCancel={() => {
                            setIsCreatingCategory(false);
                            setCustomCatName('');
                          }}
                          onSave={handleCreateCustomCategory}
                        />
                      ) : (
                        <View style={styles.categoryGrid}>
                          {filteredCategories.map(cat => {
                            const isSelected = categoryId === cat.id;
                            const iconName = (cat.icon ||
                              (type === 'income'
                                ? 'trending-up-outline'
                                : 'pricetag-outline')) as keyof typeof Ionicons.glyphMap;
                            const catColor = cat.color || theme.primary;
                            return (
                              <Pressable
                                key={cat.id}
                                accessibilityRole="button"
                                accessibilityState={{ selected: isSelected }}
                                style={({ pressed }) => [
                                  styles.categoryTile,
                                  isSelected && {
                                    backgroundColor: `${catColor}22`,
                                    borderColor: catColor,
                                  },
                                  pressed && { opacity: 0.78 },
                                ]}
                                onPress={() => {
                                  setCategoryId(cat.id);
                                  setActivePicker(null);
                                }}
                              >
                                <Ionicons
                                  name={iconName}
                                  size={18}
                                  color={isSelected ? '#FFFFFF' : catColor}
                                  accessible={false}
                                  importantForAccessibility="no"
                                />
                                <Text
                                  style={[
                                    styles.categoryTileLabel,
                                    isSelected && styles.categoryTileLabelActive,
                                  ]}
                                  numberOfLines={2}
                                >
                                  {cat.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      )}
                    </ScrollView>
                  </>
                )}

                {/* Date Picker Sheet */}
                {activePicker === 'date' && (
                  <>
                    <View style={styles.sheetHeaderRow}>
                      <Text style={styles.sheetTitle}>Transaction Date</Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Close picker"
                        hitSlop={10}
                        onPress={() => setActivePicker(null)}
                      >
                        <Ionicons name="close" size={20} color={theme.textSecondary} />
                      </Pressable>
                    </View>

                    <View style={styles.quickDateRow}>
                      {[
                        { label: 'Today', value: todayStr },
                        { label: 'Yesterday', value: yesterdayStr },
                        { label: '2 days ago', value: twoDaysAgoStr },
                      ].map(opt => {
                        const active = txDate === opt.value;
                        return (
                          <ScalePressable
                            key={opt.label}
                            pressScale={0.95}
                            containerStyle={{ flex: 1 }}
                            style={[styles.quickDateChip, active && styles.quickDateChipActive]}
                            onPress={() => {
                              setTxDate(opt.value);
                              setActivePicker(null);
                            }}
                          >
                            <Text
                              style={[
                                styles.quickDateChipText,
                                active && styles.quickDateChipTextActive,
                              ]}
                            >
                              {opt.label}
                            </Text>
                          </ScalePressable>
                        );
                      })}
                    </View>

                    <View style={styles.dateStepperCard}>
                      <ScalePressable
                        pressScale={0.92}
                        accessibilityRole="button"
                        accessibilityLabel="Previous day"
                        style={styles.dateStepBtn}
                        onPress={() => setTxDate(prev => shiftLocalDate(prev, -1))}
                      >
                        <Ionicons name="chevron-back" size={20} color={theme.text} />
                      </ScalePressable>
                      <View style={styles.dateStepperCenter}>
                        <Text style={styles.dateStepperMain}>
                          {formatRelativeDateLabel(txDate)}
                        </Text>
                        <Text style={styles.dateStepperIso}>{txDate}</Text>
                      </View>
                      <ScalePressable
                        pressScale={0.92}
                        accessibilityRole="button"
                        accessibilityLabel="Next day"
                        style={styles.dateStepBtn}
                        onPress={() => setTxDate(prev => shiftLocalDate(prev, 1))}
                      >
                        <Ionicons name="chevron-forward" size={20} color={theme.text} />
                      </ScalePressable>
                    </View>

                    <ScalePressable
                      pressScale={0.97}
                      style={styles.dateDoneBtn}
                      onPress={() => setActivePicker(null)}
                    >
                      <Text style={styles.dateDoneText}>Done</Text>
                    </ScalePressable>
                  </>
                )}
              </Animated.View>
            </KeyboardAvoidingView>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const createStyles = (theme: ThemeColors, isDark: boolean) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 6,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.surface1,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: theme.text,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  headerSpacer: {
    width: 44,
    height: 44,
  },
  deleteHeaderBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.dangerSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Sliding Segmented Control (14 outer / 4 pad / 10 inner) */
  typeTrack: {
    flexDirection: 'row',
    backgroundColor: theme.surface1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    padding: 4,
    marginHorizontal: 18,
    marginTop: 4,
    position: 'relative',
  },
  typeActivePill: {
    position: 'absolute',
    left: 4,
    top: 4,
    bottom: 4,
    borderRadius: 10,
  },
  typeBtn: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  typeBtnText: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },

  /* Hero Amount */
  amountHero: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 12,
  },
  amountMetaRow: {
    minHeight: 16,
    justifyContent: 'center',
    marginBottom: 2,
  },
  amountExpressionText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  amountHintText: {
    fontSize: 12,
    fontWeight: '500',
    color: theme.placeholder,
  },
  amountNumberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountCurrency: {
    fontSize: 28,
    fontWeight: '700',
    marginRight: 6,
  },
  amountValue: {
    color: theme.text,
    fontSize: 44,
    lineHeight: 50,
    fontWeight: '800',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  amountValueEmpty: {
    color: theme.textMuted,
  },
  cursorBar: {
    width: 2.5,
    height: 34,
    borderRadius: 1.5,
    marginLeft: 5,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
  },
  errorText: {
    color: theme.dangerText,
    fontSize: 12,
    fontWeight: '600',
  },

  /* Native Grouped Form Card */
  formContainer: {
    flex: 1,
    paddingHorizontal: 18,
    justifyContent: 'flex-start',
  },
  groupedCard: {
    backgroundColor: theme.surface1,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    overflow: 'hidden',
  },
  formRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 58,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 12,
  },
  rowPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  formRowMain: {
    flex: 1,
  },
  rowCaption: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  rowValue: {
    color: theme.text,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 1,
  },
  rowBalance: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  rowDivider: {
    height: 1,
    backgroundColor: theme.divider,
    marginLeft: 14,
  },
  avatarBase: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: isDark ? 'rgba(255, 255, 255, 0.12)' : theme.cardBorder,
  },
  categoryIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Transfer From -> To Row */
  transferRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 62,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  transferSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderRadius: 12,
  },
  transferTextCol: {
    flex: 1,
  },
  swapBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Cross-Currency Transfer Received Row */
  fxReceivedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 10,
  },
  fxReceivedLeft: {
    flex: 1,
  },
  fxReceivedHint: {
    color: theme.textMuted,
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  fxReceivedInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    minHeight: 40,
    minWidth: 104,
  },
  fxReceivedSymbol: {
    color: theme.textSecondary,
    fontSize: 14,
    fontWeight: '700',
    marginRight: 4,
  },
  fxReceivedInput: {
    minWidth: 68,
    color: theme.text,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
    paddingVertical: 4,
  },

  /* Inline Note + Date Row */
  noteDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    paddingLeft: 16,
    paddingRight: 10,
    gap: 10,
  },
  inlineNoteInput: {
    flex: 1,
    color: theme.text,
    fontSize: 14,
    fontWeight: '500',
    paddingVertical: 8,
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    borderRadius: 10,
    paddingHorizontal: 10,
    minHeight: 34,
  },
  datePillText: {
    color: theme.text,
    fontSize: 12,
    fontWeight: '700',
  },

  /* Bottom Dock */
  bottomDock: {
    backgroundColor: theme.surface1,
    borderTopWidth: 1,
    borderTopColor: theme.divider,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  collapsedDockActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 4,
  },
  reopenKeypadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 52,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  reopenKeypadText: {
    color: theme.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
  saveBtn: {
    backgroundColor: theme.text,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: {
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  saveBtnText: {
    color: theme.background,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  saveBtnTextDisabled: {
    color: theme.textMuted,
  },

  /* Native Bottom Picker Sheets */
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  sheetAvoidWrap: {
    width: '100%',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: theme.surface1,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderColor: theme.cardBorder,
    paddingHorizontal: 18,
    paddingTop: 10,
    maxHeight: '78%',
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.cardBorder,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sheetHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sheetTitle: {
    color: theme.text,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  sheetScroll: {
    flexShrink: 1,
  },

  /* Account Picker Rows */
  pickerAccountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 16,
    marginBottom: 6,
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  pickerAccountRowActive: {
    borderColor: theme.primary,
    backgroundColor: theme.primarySoft,
  },
  pickerAccountMeta: {
    flex: 1,
  },
  pickerAccountName: {
    color: theme.text,
    fontSize: 15,
    fontWeight: '700',
  },
  pickerAccountSub: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  pickerAccountBal: {
    color: theme.text,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },

  /* Category 2-Column Grid */
  newCatPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: theme.primarySoft,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 10,
  },
  newCatPillText: {
    color: theme.primaryLight,
    fontSize: 12,
    fontWeight: '700',
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingBottom: 8,
  },
  categoryTile: {
    width: '48.5%',
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    marginBottom: 8,
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  categoryTileLabel: {
    flex: 1,
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  categoryTileLabelActive: {
    color: '#FFFFFF',
  },

  /* Date Picker Sheet */
  quickDateRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  quickDateChip: {
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickDateChipActive: {
    backgroundColor: theme.primarySoft,
    borderColor: theme.primary,
  },
  quickDateChipText: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  quickDateChipTextActive: {
    color: theme.primaryLight,
  },
  dateStepperCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.surface2,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    padding: 8,
    marginBottom: 14,
  },
  dateStepBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.surface1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateStepperCenter: {
    alignItems: 'center',
  },
  dateStepperMain: {
    color: theme.text,
    fontSize: 16,
    fontWeight: '800',
  },
  dateStepperIso: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  dateDoneBtn: {
    backgroundColor: theme.primary,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateDoneText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },

  /* Custom Category Panel */
  newCatCard: {
    backgroundColor: theme.surface2,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  newCatTitle: {
    color: theme.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10,
  },
  newCatInput: {
    backgroundColor: theme.surface1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    color: theme.text,
    paddingHorizontal: 14,
    height: 44,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 12,
  },
  newCatInputError: {
    borderColor: theme.danger,
  },
  newCatErrorText: {
    color: theme.dangerText,
    fontSize: 12,
    fontWeight: '600',
    marginTop: -6,
    marginBottom: 10,
  },
  newCatSubLabel: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 8,
  },
  iconPickerScroll: {
    flexDirection: 'row',
  },
  iconChip: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: theme.surface1,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  colorPaletteRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  colorCircleActive: {
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
  },
  catClassSwitchRow: {
    flexDirection: 'row',
    gap: 6,
  },
  catClassSwitchBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: theme.surface1,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catClassBtnNeeds: {
    backgroundColor: '#1E3A8A30',
    borderColor: '#3B82F6',
  },
  catClassBtnWants: {
    backgroundColor: '#78350F30',
    borderColor: '#F59E0B',
  },
  catClassBtnSavings: {
    backgroundColor: '#14532D30',
    borderColor: '#10B981',
  },
  catClassSwitchText: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  catClassSwitchTextActive: {
    color: '#FFFFFF',
  },
  newCatActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  newCatCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.surface1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newCatCancelText: {
    color: theme.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
  newCatSaveBtn: {
    flex: 1.4,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newCatSaveText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
