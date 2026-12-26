import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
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
import { getCurrencySymbol } from '../domain/calculator';
import {
  formatRelativeDateLabel,
  getLocalDateString,
  shiftLocalDate,
} from '../domain/dateUtils';
import { theme } from '../theme/colors';
import { Account, Category, Transaction, TransactionType } from '../types';

const CATEGORY_COLORS = [
  '#508A59', '#F59E0B', '#3B82F6', '#EF4444', '#EC4899',
  '#8B5CF6', '#06B6D4', '#10B981', '#F43F5E', '#D97706',
];

const AVAILABLE_CATEGORY_ICONS: (keyof typeof Ionicons.glyphMap)[] = [
  'cart-outline', 'restaurant-outline', 'cafe-outline', 'car-outline', 'flash-outline',
  'wifi-outline', 'home-outline', 'bag-handle-outline', 'medkit-outline', 'sparkles-outline',
  'film-outline', 'school-outline', 'people-outline', 'shield-checkmark-outline', 'paw-outline',
  'cash-outline', 'laptop-outline', 'storefront-outline', 'trending-up-outline', 'wallet-outline',
  'gift-outline', 'fitness-outline', 'airplane-outline', 'book-outline', 'game-controller-outline',
];

const INITIAL_VISIBLE_CATEGORIES = 6;

const TYPE_META: Record<
  TransactionType,
  { label: string; activeBg: string; activeText: string; accent: string }
> = {
  expense: {
    label: 'Expense',
    activeBg: theme.dangerSurface,
    activeText: theme.dangerText,
    accent: theme.danger,
  },
  income: {
    label: 'Income',
    activeBg: '#193124',
    activeText: '#86EFAC',
    accent: theme.primary,
  },
  transfer: {
    label: 'Transfer',
    activeBg: '#152A38',
    activeText: theme.info,
    accent: '#38BDF8',
  },
};

export interface AddTransactionModalProps {
  visible: boolean;
  initialType?: TransactionType;
  initialAmount?: number;
  editingTransaction?: Transaction | null;
  currency?: string;
  onClose: () => void;
  accounts: Account[];
  categories: Category[];
  onAddTransaction: (data: {
    type: TransactionType;
    amount: number;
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

interface AccountChipGroupProps {
  label: string;
  accounts: Account[];
  selectedId: string;
  onSelect: (id: string) => void;
}

/** Wrapped selector chips for choosing a source or destination account. */
const AccountChipGroup: React.FC<AccountChipGroupProps> = ({
  label,
  accounts,
  selectedId,
  onSelect,
}) => (
  <View style={styles.section}>
    <Text style={styles.sectionLabel}>{label}</Text>
    <View style={styles.chipGrid}>
      {accounts.map(acc => {
        const isSelected = selectedId === acc.id;
        return (
          <Pressable
            key={acc.id}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${acc.name}${isSelected ? ', selected' : ''}`}
            style={({ pressed }) => [
              styles.chip,
              isSelected && styles.chipActive,
              pressed && { opacity: 0.78 },
            ]}
            android_ripple={{ color: 'rgba(255, 255, 255, 0.08)' }}
            onPress={() => onSelect(acc.id)}
          >
            <View style={[styles.accountDot, { backgroundColor: acc.color }]} />
            <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
              {acc.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  </View>
);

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

/** Inline card for creating a custom category without leaving the transaction logger. */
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
    {nameError && (
      <Text style={styles.newCatErrorText}>Enter a category name</Text>
    )}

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
                <Text style={[styles.catClassSwitchText, active && styles.catClassSwitchTextActive]}>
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
  onClose,
  accounts,
  categories,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onAddCategory,
}) => {
  const insets = useSafeAreaInsets();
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
  const [accountId, setAccountId] = useState(activeAccounts[0]?.id || '');
  const [toAccountId, setToAccountId] = useState(activeAccounts[1]?.id || activeAccounts[0]?.id || '');
  const [categoryId, setCategoryId] = useState(categories[0]?.id || '');
  const [txDate, setTxDate] = useState(() => getLocalDateString());
  const [note, setNote] = useState('');
  const [expressionStr, setExpressionStr] = useState('');
  const [isKeypadVisible, setIsKeypadVisible] = useState(true);
  const [amountError, setAmountError] = useState(false);
  const [showAllCategories, setShowAllCategories] = useState(false);

  // Custom Category State
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [customCatName, setCustomCatName] = useState('');
  const [customCatColor, setCustomCatColor] = useState(CATEGORY_COLORS[0]);
  const [customCatClassification, setCustomCatClassification] = useState<'needs' | 'wants' | 'savings'>('wants');
  const [customCatIcon, setCustomCatIcon] = useState<keyof typeof Ionicons.glyphMap>('pricetag-outline');
  const pendingCategoryLabelRef = useRef<string | null>(null);

  const filteredCategories = useMemo(
    () => categories.filter(c => c.kind === (type === 'income' ? 'income' : 'expense')),
    [categories, type]
  );

  // Visible slice for wrapped categories so initial view stays airy; always keeps selected category visible.
  const visibleCategories = useMemo(() => {
    if (showAllCategories || filteredCategories.length <= INITIAL_VISIBLE_CATEGORIES) {
      return filteredCategories;
    }
    const baseSlice = filteredCategories.slice(0, INITIAL_VISIBLE_CATEGORIES);
    if (baseSlice.some(c => c.id === categoryId)) {
      return baseSlice;
    }
    const selected = filteredCategories.find(c => c.id === categoryId);
    return selected
      ? [...filteredCategories.slice(0, INITIAL_VISIBLE_CATEGORIES - 1), selected]
      : baseSlice;
  }, [filteredCategories, showAllCategories, categoryId]);

  const hiddenCategoryCount = Math.max(0, filteredCategories.length - visibleCategories.length);

  // Reset form cleanly whenever the logger opens
  useEffect(() => {
    if (visible) {
      setExpressionStr('');
      setAmountError(false);
      setShowAllCategories(false);
      setIsCreatingCategory(false);
      setIsKeypadVisible(true);

      const firstAcc = activeAccounts[0]?.id || '';
      const secondAcc = activeAccounts[1]?.id || firstAcc;

      if (editingTransaction) {
        setType(editingTransaction.type);
        setAmountStr(String(editingTransaction.amount));
        setAccountId(editingTransaction.accountId || firstAcc);
        setToAccountId(editingTransaction.toAccountId || secondAcc);
        setCategoryId(editingTransaction.categoryId || categories[0]?.id || '');
        setTxDate(editingTransaction.date || getLocalDateString());
        setNote(editingTransaction.note || '');
      } else {
        setType(initialType);
        setAmountStr(initialAmount !== undefined ? String(initialAmount) : '');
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
    setExpressionStr('');
    setNote('');
    setAmountError(false);
    setIsCreatingCategory(false);
    onClose();
  };

  const handleSelectSourceAccount = (id: string) => {
    if (type === 'transfer' && id === toAccountId && activeAccounts.length > 1) {
      setToAccountId(accountId);
    }
    setAccountId(id);
  };

  const handleSelectDestAccount = (id: string) => {
    if (id === accountId && activeAccounts.length > 1) {
      setAccountId(toAccountId);
    }
    setToAccountId(id);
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
    Keyboard.dismiss();
    setIsKeypadVisible(true);
  };

  const handleSave = (overrideAmount?: number) => {
    const num = typeof overrideAmount === 'number' ? overrideAmount : parseFloat(amountStr);
    if (isNaN(num) || num <= 0) {
      setAmountError(true);
      return;
    }

    const payload = {
      type,
      amount: num,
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
    setIsCreatingCategory(false);
    setIsKeypadVisible(true);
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

  const currencySymbol = getCurrencySymbol(currency);
  const parsedAmount = parseFloat(amountStr || '0');
  const hasAmount = !isNaN(parsedAmount) && parsedAmount > 0;
  const activeTypeMeta = TYPE_META[type];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={handleClose}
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

        {/* Segmented Transaction Type Switcher */}
        <View style={styles.typeTrack}>
          {(['expense', 'income', 'transfer'] as TransactionType[]).map(t => {
            const isActive = type === t;
            const meta = TYPE_META[t];
            return (
              <ScalePressable
                key={t}
                pressScale={0.95}
                containerStyle={{ flex: 1 }}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                style={[
                  styles.typeBtn,
                  isActive && { backgroundColor: meta.activeBg },
                ]}
                android_ripple={{ color: 'rgba(255, 255, 255, 0.08)' }}
                onPress={() => setType(t)}
              >
                <Text style={[styles.typeBtnText, isActive && { color: meta.activeText }]}>
                  {meta.label}
                </Text>
              </ScalePressable>
            );
          })}
        </View>

        {/* Borderless Hero Amount Stage */}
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
            ) : !isKeypadVisible && !isCreatingCategory ? (
              <Text style={styles.amountHintText}>Tap to open keypad</Text>
            ) : null}
          </View>

          <View style={styles.amountNumberRow}>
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
          </View>

          {amountError && (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle-outline" size={14} color={theme.danger} />
              <Text style={styles.errorText}>Enter an amount</Text>
            </View>
          )}
        </Pressable>

        {/* Scrollable Fields: Accounts, Categories, Note */}
        <ScrollView
          style={styles.scrollBody}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <AccountChipGroup
            label={type === 'transfer' ? 'From' : 'Account'}
            accounts={activeAccounts}
            selectedId={accountId}
            onSelect={handleSelectSourceAccount}
          />

          {type === 'transfer' && (
            <AccountChipGroup
              label="To"
              accounts={activeAccounts}
              selectedId={toAccountId}
              onSelect={handleSelectDestAccount}
            />
          )}

          {type !== 'transfer' && (
            <View style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionLabel, styles.sectionLabelInline]}>Category</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="New category"
                  style={({ pressed }) => [styles.newCatTrigger, pressed && { opacity: 0.7 }]}
                  hitSlop={8}
                  onPress={() => {
                    Keyboard.dismiss();
                    setIsKeypadVisible(false);
                    setIsCreatingCategory(prev => !prev);
                  }}
                >
                  <Ionicons name="add" size={15} color={theme.primaryLight} />
                  <Text style={styles.newCatTriggerText}>New</Text>
                </Pressable>
              </View>

              <View style={styles.chipGrid}>
                {visibleCategories.map(cat => {
                  const isSelected = categoryId === cat.id;
                  const iconName = (
                    cat.icon || (type === 'income' ? 'trending-up-outline' : 'pricetag-outline')
                  ) as keyof typeof Ionicons.glyphMap;
                  const activeBorder = cat.color || theme.primary;
                  return (
                    <Pressable
                      key={cat.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`${cat.label}${isSelected ? ', selected' : ''}`}
                      style={({ pressed }) => [
                        styles.chip,
                        isSelected && {
                          backgroundColor: `${activeBorder}22`,
                          borderColor: activeBorder,
                        },
                        pressed && { opacity: 0.78 },
                      ]}
                      android_ripple={{ color: 'rgba(255, 255, 255, 0.08)' }}
                      onPress={() => setCategoryId(cat.id)}
                    >
                      <Ionicons
                        name={iconName}
                        size={16}
                        color={isSelected ? '#FFFFFF' : cat.color || theme.primary}
                        style={styles.chipIcon}
                      />
                      <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                        {cat.label}
                      </Text>
                    </Pressable>
                  );
                })}

                {filteredCategories.length > INITIAL_VISIBLE_CATEGORIES && (
                  <Pressable
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.chip,
                      styles.moreChip,
                      pressed && { opacity: 0.75 },
                    ]}
                    onPress={() => setShowAllCategories(prev => !prev)}
                  >
                    <Text style={styles.moreChipText}>
                      {showAllCategories ? 'Less' : `More (${hiddenCategoryCount})`}
                    </Text>
                    <Ionicons
                      name={showAllCategories ? 'chevron-up' : 'chevron-down'}
                      size={14}
                      color={theme.textSecondary}
                      style={{ marginLeft: 4 }}
                    />
                  </Pressable>
                )}
              </View>
            </View>
          )}

          {isCreatingCategory && (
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
                Keyboard.dismiss();
                setIsKeypadVisible(true);
              }}
              onSave={handleCreateCustomCategory}
            />
          )}

          {/* Lightweight Note Input */}
          <View style={styles.noteRow}>
            <Ionicons name="create-outline" size={18} color={theme.textSecondary} />
            <TextInput
              style={styles.noteInput}
              placeholder="Add a note"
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
          </View>

          {/* Compact Local Date Selector */}
          <View style={styles.dateRow}>
            <View style={styles.dateLabelWrap}>
              <Ionicons name="calendar-outline" size={17} color={theme.textSecondary} />
              <Text style={styles.dateValueText}>{formatRelativeDateLabel(txDate)}</Text>
            </View>
            <View style={styles.dateStepperGroup}>
              {txDate !== getLocalDateString() && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Set date to today"
                  style={({ pressed }) => [styles.todayPillBtn, pressed && { opacity: 0.75 }]}
                  onPress={() => setTxDate(getLocalDateString())}
                >
                  <Text style={styles.todayPillText}>Today</Text>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous day"
                style={({ pressed }) => [styles.dateStepBtn, pressed && { opacity: 0.7 }]}
                onPress={() => setTxDate(prev => shiftLocalDate(prev, -1))}
              >
                <Ionicons name="chevron-back" size={18} color={theme.textSecondary} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next day"
                style={({ pressed }) => [styles.dateStepBtn, pressed && { opacity: 0.7 }]}
                onPress={() => setTxDate(prev => shiftLocalDate(prev, 1))}
              >
                <Ionicons name="chevron-forward" size={18} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>
        </ScrollView>

        {/* Sticky Bottom Keypad & Save Action Dock */}
        <View style={[styles.bottomDock, { paddingBottom: bottomInset }]}>
          {isKeypadVisible ? (
            <CalculatorKeypad
              currency={currency}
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
              footerActionLabel={isEditing ? 'Save Changes' : 'Save Transaction'}
              onFooterActionPress={resolvedVal => handleSave(resolvedVal)}
            />
          ) : (
            <View style={styles.collapsedDockActions}>
              {!isCreatingCategory && (
                <ScalePressable
                  pressScale={0.94}
                  accessibilityRole="button"
                  style={styles.reopenKeypadBtn}
                  onPress={handleFocusAmount}
                >
                  <Ionicons name="keypad-outline" size={16} color={theme.textSecondary} />
                  <Text style={styles.reopenKeypadText}>Keypad</Text>
                </ScalePressable>
              )}
              <ScalePressable
                pressScale={0.97}
                containerStyle={{ flex: 1 }}
                accessibilityRole="button"
                accessibilityLabel={isEditing ? 'Save Changes' : 'Save Transaction'}
                style={styles.saveBtn}
                android_ripple={{ color: 'rgba(255, 255, 255, 0.2)' }}
                onPress={() => handleSave()}
              >
                <Text style={styles.saveBtnText}>
                  {isEditing ? 'Save Changes' : 'Save Transaction'}
                </Text>
              </ScalePressable>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.surface1,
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
  typeTrack: {
    flexDirection: 'row',
    backgroundColor: theme.surface1,
    borderRadius: 14,
    padding: 4,
    marginHorizontal: 20,
    marginTop: 4,
  },
  typeBtn: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  typeBtnText: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  amountHero: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 14,
  },
  amountMetaRow: {
    minHeight: 18,
    justifyContent: 'center',
    marginBottom: 2,
  },
  amountExpressionText: {
    fontSize: 13,
    fontWeight: '600',
    color: theme.textSecondary,
    letterSpacing: 0.2,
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
    color: theme.textSecondary,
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
  scrollBody: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
  },
  section: {
    marginBottom: 22,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionLabel: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 10,
  },
  sectionLabelInline: {
    marginBottom: 0,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface1,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: 14,
    minHeight: 44,
    borderRadius: 12,
  },
  chipActive: {
    borderColor: theme.primary,
    backgroundColor: theme.primarySoft,
  },
  accountDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  chipIcon: {
    marginRight: 7,
  },
  chipText: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  moreChip: {
    backgroundColor: 'transparent',
    borderColor: theme.cardBorder,
  },
  moreChipText: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  newCatTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    minHeight: 32,
    paddingHorizontal: 6,
  },
  newCatTriggerText: {
    color: theme.primaryLight,
    fontSize: 13,
    fontWeight: '700',
  },
  newCatCard: {
    backgroundColor: theme.surface1,
    padding: 16,
    borderRadius: 18,
    marginBottom: 20,
  },
  newCatTitle: {
    color: theme.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 12,
  },
  newCatInput: {
    backgroundColor: theme.surface2,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 46,
    color: theme.text,
    fontSize: 15,
    borderWidth: 1,
    borderColor: 'transparent',
    marginBottom: 14,
  },
  newCatInputError: {
    borderColor: theme.danger,
  },
  newCatErrorText: {
    color: theme.dangerText,
    fontSize: 12,
    fontWeight: '600',
    marginTop: -8,
    marginBottom: 10,
  },
  newCatSubLabel: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  iconPickerScroll: {
    flexDirection: 'row',
  },
  iconChip: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  colorPaletteRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  colorCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  colorCircleActive: {
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    transform: [{ scale: 1.1 }],
  },
  catClassSwitchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  catClassSwitchBtn: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catClassBtnNeeds: {
    backgroundColor: '#3B82F625',
    borderColor: '#3B82F6',
  },
  catClassBtnWants: {
    backgroundColor: '#F59E0B25',
    borderColor: '#F59E0B',
  },
  catClassBtnSavings: {
    backgroundColor: '#10B98125',
    borderColor: '#10B981',
  },
  catClassSwitchText: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.textSecondary,
  },
  catClassSwitchTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  newCatActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
  },
  newCatCancelBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  newCatCancelText: {
    color: theme.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  newCatSaveBtn: {
    backgroundColor: theme.primaryPressed,
    borderRadius: 12,
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  newCatSaveText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.surface1,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 48,
    marginBottom: 10,
  },
  noteInput: {
    flex: 1,
    color: theme.text,
    fontSize: 15,
    minHeight: 48,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.surface1,
    borderRadius: 14,
    paddingLeft: 14,
    paddingRight: 6,
    minHeight: 48,
  },
  dateLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dateValueText: {
    color: theme.text,
    fontSize: 14,
    fontWeight: '600',
  },
  dateStepperGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  todayPillBtn: {
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: theme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 2,
  },
  todayPillText: {
    color: theme.primaryLight,
    fontSize: 12,
    fontWeight: '700',
  },
  dateStepBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomDock: {
    backgroundColor: theme.surface1,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.divider,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  collapsedDockActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  reopenKeypadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 50,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: theme.surface2,
  },
  reopenKeypadText: {
    color: theme.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
  saveBtn: {
    flex: 1,
    backgroundColor: theme.primaryPressed,
    borderRadius: 14,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
