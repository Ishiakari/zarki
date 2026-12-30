import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Alert,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { ScalePressable } from '../components/ScalePressable';
import { Text, TextInput } from '../components/Typography';
import { Account, Category, Transaction, TransactionType } from '../types';
import { formatCurrency } from '../domain/calculator';
import { formatRelativeDateLabel } from '../domain/dateUtils';
import { ThemeColors, typography } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { motionTokens } from '../theme/motion';

type HistoryFilter = 'all' | TransactionType;

type HistoryListItem =
  | {
      kind: 'header';
      id: string;
      date: string;
      netAmount: number;
    }
  | {
      kind: 'tx';
      id: string;
      tx: Transaction;
      isFirst: boolean;
      isLast: boolean;
    };

interface HistoryScreenProps {
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  currency: string;
  bottomInset?: number;
  onPressTransaction?: (tx: Transaction) => void;
  onDeleteTransaction?: (txId: string) => void;
}

const FILTER_OPTIONS: Array<{ id: HistoryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'expense', label: 'Expenses' },
  { id: 'income', label: 'Income' },
  { id: 'transfer', label: 'Transfers' },
];

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  transactions,
  accounts,
  categories,
  currency,
  bottomInset = 20,
  onPressTransaction,
  onDeleteTransaction,
}) => {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<HistoryFilter>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');

  const reduceMotionRef = useRef(false);
  const hasMountedFilterRef = useRef(false);
  const listAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => {
        reduceMotionRef.current = enabled;
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!hasMountedFilterRef.current) {
      hasMountedFilterRef.current = true;
      return;
    }
    if (reduceMotionRef.current) {
      listAnim.setValue(1);
      return;
    }
    listAnim.setValue(0);
    Animated.timing(listAnim, {
      toValue: 1,
      duration: motionTokens.duration.fast,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [typeFilter, accountFilter, listAnim]);

  const listOpacity = listAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 1],
  });
  const listTranslateY = listAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [6, 0],
  });

  const categoryMap = useMemo(
    () => new Map(categories.map(c => [c.id, c])),
    [categories]
  );
  const accountMap = useMemo(
    () => new Map(accounts.map(a => [a.id, a])),
    [accounts]
  );

  const activeAccounts = useMemo(
    () => accounts.filter(a => !a.archivedAt),
    [accounts]
  );

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...transactions]
      .filter(tx => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (
          accountFilter !== 'all' &&
          tx.accountId !== accountFilter &&
          tx.toAccountId !== accountFilter
        ) {
          return false;
        }
        if (!q) return true;

        const cat = categoryMap.get(tx.categoryId);
        const src = accountMap.get(tx.accountId);
        const dst = tx.toAccountId ? accountMap.get(tx.toAccountId) : undefined;
        const haystack = [
          tx.note,
          cat?.label,
          src?.name,
          dst?.name,
          tx.type,
          String(tx.amount),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [transactions, searchQuery, typeFilter, accountFilter, categoryMap, accountMap]);

  const listItems = useMemo<HistoryListItem[]>(() => {
    const groups = new Map<string, Transaction[]>();
    for (const tx of filteredTransactions) {
      const existing = groups.get(tx.date);
      if (existing) {
        existing.push(tx);
      } else {
        groups.set(tx.date, [tx]);
      }
    }

    const items: HistoryListItem[] = [];
    for (const [date, txs] of groups.entries()) {
      const netAmount = txs.reduce((sum, tx) => {
        if (tx.type === 'income') return sum + tx.amount;
        if (tx.type === 'expense') return sum - tx.amount;
        return sum;
      }, 0);

      items.push({
        kind: 'header',
        id: `hdr_${date}`,
        date,
        netAmount,
      });

      txs.forEach((tx, index) => {
        items.push({
          kind: 'tx',
          id: tx.id,
          tx,
          isFirst: index === 0,
          isLast: index === txs.length - 1,
        });
      });
    }
    return items;
  }, [filteredTransactions]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || typeFilter !== 'all' || accountFilter !== 'all';

  const confirmDelete = (tx: Transaction) => {
    if (!onDeleteTransaction) return;
    Alert.alert(
      'Delete Transaction',
      'Remove this transaction and adjust account balances?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => onDeleteTransaction(tx.id),
        },
      ]
    );
  };

  const getCategoryIcon = (catId?: string, type?: string): keyof typeof Ionicons.glyphMap => {
    if (type === 'transfer') return 'swap-horizontal';
    const cat = catId ? categoryMap.get(catId) : null;
    if (cat?.icon) {
      return cat.icon as keyof typeof Ionicons.glyphMap;
    }
    return type === 'income' ? 'trending-up-outline' : 'pricetag-outline';
  };

  const renderItem = ({ item }: { item: HistoryListItem }) => {
    if (item.kind === 'header') {
      const netColor =
        item.netAmount > 0
          ? theme.primaryLight
          : item.netAmount < 0
            ? theme.dangerText
            : theme.textSecondary;
      const netPrefix = item.netAmount > 0 ? '+' : '';
      return (
        <View style={styles.dayHeader}>
          <Text style={styles.dayHeaderTitle}>{formatRelativeDateLabel(item.date)}</Text>
          <Text style={[styles.dayHeaderTotal, { color: netColor }]}>
            {item.netAmount === 0
              ? formatCurrency(0, currency)
              : `${netPrefix}${formatCurrency(item.netAmount, currency)}`}
          </Text>
        </View>
      );
    }

    const { tx, isFirst, isLast } = item;
    const cat = categoryMap.get(tx.categoryId);
    const sourceAcc = accountMap.get(tx.accountId);
    const destAcc = tx.toAccountId ? accountMap.get(tx.toAccountId) : undefined;
    const isExpense = tx.type === 'expense';
    const isIncome = tx.type === 'income';
    const iconColor =
      cat?.color || (isExpense ? theme.danger : isIncome ? theme.success : '#38BDF8');

    const titleText =
      tx.note ||
      cat?.label ||
      (tx.type === 'transfer' ? 'Transfer' : tx.type === 'income' ? 'Income' : 'Expense');

    const subtitleText =
      tx.type === 'transfer' && sourceAcc && destAcc
        ? `${sourceAcc.name} → ${destAcc.name}`
        : tx.note && cat?.label && sourceAcc?.name
          ? `${cat.label}, ${sourceAcc.name}`
          : sourceAcc?.name || cat?.label || '';

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${titleText}, ${formatCurrency(tx.amount, currency)}`}
        accessibilityActions={[
          { name: 'activate', label: 'Edit transaction' },
          ...(onDeleteTransaction ? [{ name: 'delete', label: 'Delete transaction' }] : []),
        ]}
        onAccessibilityAction={event => {
          if (event.nativeEvent.actionName === 'delete') {
            confirmDelete(tx);
          } else {
            onPressTransaction?.(tx);
          }
        }}
        style={({ pressed }) => [
          styles.txRow,
          isFirst && styles.txRowFirst,
          isLast && styles.txRowLast,
          !isLast && styles.txRowBorderBottom,
          pressed && styles.txRowPressed,
        ]}
        android_ripple={{ color: 'rgba(255, 255, 255, 0.06)' }}
        onPress={() => onPressTransaction?.(tx)}
        onLongPress={() => confirmDelete(tx)}
      >
        <View style={[styles.categoryCircle, { backgroundColor: `${iconColor}20` }]}>
          <Ionicons name={getCategoryIcon(tx.categoryId, tx.type)} size={20} color={iconColor} />
        </View>

        <View style={styles.txInfo}>
          <Text style={styles.txTitle} numberOfLines={1}>
            {titleText}
          </Text>
          {subtitleText ? (
            <Text style={styles.txSub} numberOfLines={1}>
              {subtitleText}
            </Text>
          ) : null}
        </View>

        <View style={styles.txAmountCol}>
          <Text
            style={[
              styles.txAmount,
              isExpense && { color: theme.danger },
              isIncome && { color: theme.success },
              tx.type === 'transfer' && { color: theme.info },
            ]}
          >
            {isExpense ? `-${formatCurrency(tx.amount, sourceAcc?.currency || currency)}` : ''}
            {isIncome ? `+${formatCurrency(tx.amount, sourceAcc?.currency || currency)}` : ''}
            {tx.type === 'transfer'
              ? formatCurrency(tx.amount, sourceAcc?.currency || currency)
              : ''}
          </Text>
          {tx.type === 'transfer' &&
            typeof tx.toAmount === 'number' &&
            destAcc &&
            (destAcc.currency || currency) !== (sourceAcc?.currency || currency) && (
              <Text style={styles.txSubAmount}>
                → {formatCurrency(tx.toAmount, destAcc.currency || currency)}
              </Text>
            )}
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>History</Text>
      </View>

      {transactions.length > 0 && (
        <View style={styles.controlsWrap}>
          {/* Search Field */}
          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={18} color={theme.textSecondary} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search notes, category, or account"
              placeholderTextColor={theme.placeholder}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
              accessibilityLabel="Search transactions"
            />
            {searchQuery.length > 0 && (
              <ScalePressable
                pressScale={0.88}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                hitSlop={10}
                onPress={() => setSearchQuery('')}
                style={styles.clearSearchBtn}
              >
                <Ionicons name="close-circle" size={18} color={theme.textSecondary} />
              </ScalePressable>
            )}
          </View>

          {/* Type & Account Filter Strip */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterStrip}
          >
            {FILTER_OPTIONS.map(opt => {
              const active = typeFilter === opt.id;
              return (
                <ScalePressable
                  key={opt.id}
                  pressScale={0.94}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setTypeFilter(opt.id)}
                >
                  <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                    {opt.label}
                  </Text>
                </ScalePressable>
              );
            })}

            {activeAccounts.length > 1 && (
              <View style={styles.filterDivider} />
            )}

            {activeAccounts.length > 1 &&
              activeAccounts.map(acc => {
                const active = accountFilter === acc.id;
                return (
                  <ScalePressable
                    key={acc.id}
                    pressScale={0.94}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    onPress={() => setAccountFilter(prev => (prev === acc.id ? 'all' : acc.id))}
                  >
                    <View style={[styles.filterDot, { backgroundColor: acc.color }]} />
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {acc.name}
                    </Text>
                  </ScalePressable>
                );
              })}
          </ScrollView>
        </View>
      )}

      {transactions.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyHeadingRow}>
            <Ionicons
              name="receipt-outline"
              size={20}
              color={theme.textSecondary}
              accessible={false}
              importantForAccessibility="no"
            />
            <Text style={styles.emptyTitle}>No Transactions Yet</Text>
          </View>
          <Text style={styles.emptyText}>Tap + below to record your first entry.</Text>
        </View>
      ) : listItems.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyHeadingRow}>
            <Ionicons
              name="search-outline"
              size={20}
              color={theme.textSecondary}
              accessible={false}
              importantForAccessibility="no"
            />
            <Text style={styles.emptyTitle}>No Matching Entries</Text>
          </View>
          <Text style={styles.emptyText}>Try a different search or clear active filters.</Text>
          {hasActiveFilters && (
            <ScalePressable
              pressScale={0.95}
              accessibilityRole="button"
              style={styles.resetFiltersBtn}
              onPress={() => {
                setSearchQuery('');
                setTypeFilter('all');
                setAccountFilter('all');
              }}
            >
              <Text style={styles.resetFiltersText}>Clear filters</Text>
            </ScalePressable>
          )}
        </View>
      ) : (
        <Animated.View
          style={{
            flex: 1,
            opacity: listOpacity,
            transform: [{ translateY: listTranslateY }],
          }}
        >
          <FlashList
            data={listItems}
            renderItem={renderItem}
            keyExtractor={item => item.id}
            getItemType={item => item.kind}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.listContent, { paddingBottom: bottomInset + 110 }]}
          />
        </Animated.View>
      )}
    </View>
  );
};

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  header: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 8,
  },
  title: {
    color: theme.text,
    fontSize: typography.title1.fontSize,
    lineHeight: typography.title1.lineHeight,
    fontWeight: typography.title1.fontWeight,
    letterSpacing: -0.4,
  },
  controlsWrap: {
    paddingBottom: 6,
    gap: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 18,
    backgroundColor: theme.surface1,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    color: theme.text,
    fontSize: 14,
    minHeight: 46,
  },
  clearSearchBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterStrip: {
    paddingHorizontal: 18,
    gap: 8,
    alignItems: 'center',
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: theme.surface1,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  filterChipActive: {
    backgroundColor: theme.text,
    borderColor: theme.text,
  },
  filterDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  filterChipText: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: theme.background,
    fontWeight: '700',
  },
  filterDivider: {
    width: 1,
    height: 18,
    backgroundColor: theme.divider,
    marginHorizontal: 2,
  },
  listContent: {
    paddingHorizontal: 18,
    paddingTop: 4,
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  dayHeaderTitle: {
    color: theme.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  dayHeaderTotal: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  txRow: {
    backgroundColor: theme.surface1,
    paddingHorizontal: 14,
    paddingVertical: 13,
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
  },
  txRowFirst: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  txRowLast: {
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
  },
  txRowBorderBottom: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.divider,
  },
  txRowPressed: {
    backgroundColor: theme.surface2,
  },
  categoryCircle: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  txInfo: {
    flex: 1,
    marginRight: 10,
  },
  txTitle: {
    color: theme.text,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  txSub: {
    color: theme.textSecondary,
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  txAmountCol: {
    alignItems: 'flex-end',
  },
  txAmount: {
    color: theme.text,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  txSubAmount: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingBottom: 80,
  },
  emptyHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  emptyTitle: {
    color: theme.text,
    fontSize: 17,
    fontWeight: '700',
  },
  emptyText: {
    color: theme.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  resetFiltersBtn: {
    marginTop: 16,
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: theme.surface1,
    justifyContent: 'center',
  },
  resetFiltersText: {
    color: theme.primaryLight,
    fontSize: 14,
    fontWeight: '700',
  },
});
