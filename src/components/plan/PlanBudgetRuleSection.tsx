import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  BudgetRuleBreakdown,
  BudgetRuleConfig,
  computePaydaySplit,
} from '../../domain/budgetRule';
import { formatCurrency, getCurrencySymbol } from '../../domain/calculator';
import { Goal } from '../../types';
import { ScalePressable } from '../ScalePressable';
import { Text, TextInput } from '../Typography';
import { ThemeColors } from '../../theme/colors';
import { useTheme, useThemedStyles } from '../../theme/ThemeContext';

const RULE_PRESETS: Array<{ label: string; config: BudgetRuleConfig }> = [
  { label: '50/30/20', config: { needsRatio: 0.5, wantsRatio: 0.3, savingsRatio: 0.2 } },
  { label: '60/20/20', config: { needsRatio: 0.6, wantsRatio: 0.2, savingsRatio: 0.2 } },
  { label: '70/20/10', config: { needsRatio: 0.7, wantsRatio: 0.2, savingsRatio: 0.1 } },
];

interface PlanBudgetRuleSectionProps {
  breakdown: BudgetRuleBreakdown;
  config: BudgetRuleConfig;
  currency: string;
  lastIncomeAmount?: number;
  primaryGoal?: Goal;
  onQuickDepositToGoal?: (goal: Goal, suggestedAmount: number) => void;
  onOpenClassify: () => void;
  onUpdateConfig?: (config: BudgetRuleConfig) => void;
}

/** Interactive Payday Splitter + Fixed Monthly 50/30/20 Tracker (counts Goal deposits & investments). */
export const PlanBudgetRuleSection: React.FC<PlanBudgetRuleSectionProps> = ({
  breakdown,
  config,
  currency,
  lastIncomeAmount = 0,
  primaryGoal,
  onQuickDepositToGoal,
  onOpenClassify,
  onUpdateConfig,
}) => {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [mode, setMode] = useState<'splitter' | 'month'>('splitter');
  const [paydayText, setPaydayText] = useState(() =>
    lastIncomeAmount > 0 ? String(Math.round(lastIncomeAmount)) : ''
  );

  const activeSplitLabel = `${Math.round(config.needsRatio * 100)}/${Math.round(
    config.wantsRatio * 100
  )}/${Math.round(config.savingsRatio * 100)}`;

  const parsedPayday = parseFloat(paydayText.replace(/,/g, '')) || 0;
  const split = useMemo(
    () => computePaydaySplit(parsedPayday, config),
    [parsedPayday, config]
  );

  const currencySymbol = getCurrencySymbol(currency);
  const quickAmounts = useMemo(() => {
    const list: Array<{ label: string; value: number }> = [];
    if (lastIncomeAmount > 0) {
      list.push({ label: `Last (${formatCurrency(lastIncomeAmount, currency)})`, value: lastIncomeAmount });
    }
    list.push(
      { label: `${currencySymbol}5k`, value: 5000 },
      { label: `${currencySymbol}10k`, value: 10000 },
      { label: `${currencySymbol}20k`, value: 20000 }
    );
    return list;
  }, [lastIncomeAmount, currency, currencySymbol]);

  return (
    <View style={styles.sectionWrap}>
      <View style={styles.sectionHeaderRow}>
        <View style={styles.sectionTitleGroup}>
          <Ionicons
            name="git-branch-outline"
            size={18}
            color={theme.text}
            accessible={false}
            importantForAccessibility="no"
          />
          <Text style={styles.sectionTitle}>Payday Splitter</Text>
        </View>

        <View style={styles.modeSwitchTrack}>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'splitter' }}
            style={[styles.modeSwitchBtn, mode === 'splitter' && styles.modeSwitchBtnActive]}
            onPress={() => setMode('splitter')}
          >
            <Text style={[styles.modeSwitchText, mode === 'splitter' && styles.modeSwitchTextActive]}>
              Split
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'month' }}
            style={[styles.modeSwitchBtn, mode === 'month' && styles.modeSwitchBtnActive]}
            onPress={() => setMode('month')}
          >
            <Text style={[styles.modeSwitchText, mode === 'month' && styles.modeSwitchTextActive]}>
              Month
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        {/* Preset Ratio Switcher */}
        {onUpdateConfig && (
          <View style={styles.presetRow}>
            {RULE_PRESETS.map(preset => {
              const isActive = preset.label === activeSplitLabel;
              return (
                <Pressable
                  key={preset.label}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  style={[styles.presetChip, isActive && styles.presetChipActive]}
                  onPress={() => onUpdateConfig(preset.config)}
                >
                  <Text style={[styles.presetChipText, isActive && styles.presetChipTextActive]}>
                    {preset.label}
                  </Text>
                </Pressable>
              );
            })}
            {mode === 'month' && (
              <ScalePressable
                pressScale={0.94}
                accessibilityRole="button"
                style={styles.classifyBtn}
                onPress={onOpenClassify}
                hitSlop={6}
              >
                <Ionicons name="options-outline" size={14} color={theme.textSecondary} />
                <Text style={styles.classifyBtnText}>Classify</Text>
              </ScalePressable>
            )}
          </View>
        )}

        {mode === 'splitter' ? (
          <>
            {/* Payday Input */}
            <Text style={styles.inputCaption}>Got money? Enter the amount to split</Text>
            <View style={styles.paydayInputWrap}>
              <Text style={styles.paydayCurrency}>{currencySymbol}</Text>
              <TextInput
                style={styles.paydayInput}
                value={paydayText}
                onChangeText={setPaydayText}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={theme.placeholder}
                accessibilityLabel="Payday amount to split"
              />
              {paydayText.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear amount"
                  hitSlop={10}
                  onPress={() => setPaydayText('')}
                >
                  <Ionicons name="close-circle" size={18} color={theme.textMuted} />
                </Pressable>
              )}
            </View>

            {/* Quick Fill Chips */}
            <View style={styles.quickFillRow}>
              {quickAmounts.map(item => (
                <Pressable
                  key={item.label}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.quickFillChip, pressed && { opacity: 0.75 }]}
                  onPress={() => setPaydayText(String(Math.round(item.value * 100) / 100))}
                >
                  <Text style={styles.quickFillText}>{item.label}</Text>
                </Pressable>
              ))}
            </View>

            {/* Instant Split Breakdown */}
            <View style={styles.splitList}>
              <View style={styles.splitRow}>
                <View style={styles.splitRowLeft}>
                  <Text style={styles.splitBucketName}>Needs</Text>
                  <Text style={styles.splitBucketMeta}>
                    {Math.round(config.needsRatio * 100)}% · Bills, groceries, essentials
                  </Text>
                </View>
                <Text style={styles.splitAmount}>{formatCurrency(split.needs, currency)}</Text>
              </View>

              <View style={styles.rowDivider} />

              <View style={styles.splitRow}>
                <View style={styles.splitRowLeft}>
                  <Text style={styles.splitBucketName}>Wants</Text>
                  <Text style={styles.splitBucketMeta}>
                    {Math.round(config.wantsRatio * 100)}% · Dining, coffee, shopping
                  </Text>
                </View>
                <Text style={styles.splitAmount}>{formatCurrency(split.wants, currency)}</Text>
              </View>

              <View style={styles.rowDivider} />

              <View style={styles.splitRow}>
                <View style={styles.splitRowLeft}>
                  <Text style={[styles.splitBucketName, { color: theme.success }]}>
                    Savings & Invest
                  </Text>
                  <Text style={styles.splitBucketMeta}>
                    {Math.round(config.savingsRatio * 100)}% · Goals, emergency fund, stocks
                  </Text>
                </View>
                <Text style={[styles.splitAmount, { color: theme.success }]}>
                  {formatCurrency(split.savings, currency)}
                </Text>
              </View>
            </View>

            {/* One-Tap Send Savings to Primary Goal */}
            {primaryGoal && onQuickDepositToGoal && split.savings > 0 && (
              <ScalePressable
                pressScale={0.97}
                accessibilityRole="button"
                style={styles.quickGoalBtn}
                onPress={() => onQuickDepositToGoal(primaryGoal, split.savings)}
              >
                <Ionicons
                  name="arrow-forward-circle-outline"
                  size={17}
                  color={theme.background}
                  accessible={false}
                  importantForAccessibility="no"
                />
                <Text style={styles.quickGoalBtnText} numberOfLines={1}>
                  Deposit {formatCurrency(split.savings, currency)} to {primaryGoal.name}
                </Text>
              </ScalePressable>
            )}
          </>
        ) : (
          /* Fixed Monthly Breakdown (Counts Goal Deposits & Stock/Crypto Transfers!) */
          <>
            <View style={styles.monthHeaderRow}>
              <View>
                <Text style={styles.inputCaption}>
                  {breakdown.totalIncome > 0 ? 'Logged Monthly Income' : 'Monthly Outflow Basis'}
                </Text>
                <Text style={styles.monthHeroAmount}>
                  {breakdown.totalIncome > 0
                    ? formatCurrency(breakdown.totalIncome, currency)
                    : formatCurrency(breakdown.totalExpenses, currency)}
                </Text>
              </View>
              <View style={styles.savedPill}>
                <Text style={styles.savedPillText}>
                  Saved {formatCurrency(breakdown.savings.actual, currency)}
                </Text>
              </View>
            </View>

            <View style={styles.splitList}>
              {[
                {
                  name: 'Needs',
                  targetPct: Math.round(config.needsRatio * 100),
                  actual: breakdown.needs.actual,
                  capLabel: `Target ${formatCurrency(breakdown.needs.target, currency)}`,
                  isOver: breakdown.needs.status === 'over',
                  statusText:
                    breakdown.needs.status === 'over'
                      ? `Over ${formatCurrency(Math.abs(breakdown.needs.diff), currency)}`
                      : `${formatCurrency(breakdown.needs.diff, currency)} left`,
                },
                {
                  name: 'Wants',
                  targetPct: Math.round(config.wantsRatio * 100),
                  actual: breakdown.wants.actual,
                  capLabel: `Target ${formatCurrency(breakdown.wants.target, currency)}`,
                  isOver: breakdown.wants.status === 'over',
                  statusText:
                    breakdown.wants.status === 'over'
                      ? `Over ${formatCurrency(Math.abs(breakdown.wants.diff), currency)}`
                      : `${formatCurrency(breakdown.wants.diff, currency)} left`,
                },
                {
                  name: 'Savings & Invest',
                  targetPct: Math.round(config.savingsRatio * 100),
                  actual: breakdown.savings.actual,
                  capLabel: `Goal ${formatCurrency(breakdown.savings.target, currency)}`,
                  isOver: false,
                  isPositive: true,
                  statusText:
                    breakdown.savings.actual > 0
                      ? 'Includes goals & investments'
                      : 'No savings logged yet',
                },
              ].map((row, idx) => (
                <React.Fragment key={row.name}>
                  {idx > 0 && <View style={styles.rowDivider} />}
                  <View style={styles.splitRow}>
                    <View style={styles.splitRowLeft}>
                      <Text
                        style={[
                          styles.splitBucketName,
                          row.isPositive && { color: theme.success },
                        ]}
                      >
                        {row.name} ({row.targetPct}%)
                      </Text>
                      <Text style={styles.splitBucketMeta}>
                        {row.capLabel} ·{' '}
                        <Text
                          style={{
                            color: row.isOver
                              ? theme.danger
                              : row.isPositive
                              ? theme.success
                              : theme.textSecondary,
                          }}
                        >
                          {row.statusText}
                        </Text>
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.splitAmount,
                        row.isOver && { color: theme.danger },
                        row.isPositive && { color: theme.success },
                      ]}
                    >
                      {formatCurrency(row.actual, currency)}
                    </Text>
                  </View>
                </React.Fragment>
              ))}
            </View>
          </>
        )}
      </View>
    </View>
  );
};

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  sectionWrap: {
    marginBottom: 22,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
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
  modeSwitchTrack: {
    flexDirection: 'row',
    backgroundColor: theme.surface1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    padding: 3,
    gap: 2,
  },
  modeSwitchBtn: {
    paddingHorizontal: 10,
    minHeight: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeSwitchBtnActive: {
    backgroundColor: theme.text,
  },
  modeSwitchText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.textSecondary,
  },
  modeSwitchTextActive: {
    color: theme.background,
  },
  card: {
    backgroundColor: theme.surface1,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  presetChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    justifyContent: 'center',
  },
  presetChipActive: {
    backgroundColor: theme.text,
    borderColor: theme.text,
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  presetChipTextActive: {
    color: theme.background,
  },
  classifyBtn: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    minHeight: 34,
    borderRadius: 10,
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  classifyBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.textSecondary,
  },
  inputCaption: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.textSecondary,
    marginBottom: 6,
  },
  paydayInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface2,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    paddingHorizontal: 14,
    minHeight: 48,
    marginBottom: 10,
  },
  paydayCurrency: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.textSecondary,
    marginRight: 6,
  },
  paydayInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    color: theme.text,
    fontVariant: ['tabular-nums'],
    paddingVertical: 8,
  },
  quickFillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  quickFillChip: {
    paddingHorizontal: 10,
    minHeight: 30,
    borderRadius: 8,
    backgroundColor: theme.surface2,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    justifyContent: 'center',
  },
  quickFillText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  splitList: {
    backgroundColor: theme.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    paddingHorizontal: 14,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    gap: 10,
  },
  splitRowLeft: {
    flex: 1,
  },
  splitBucketName: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.text,
  },
  splitBucketMeta: {
    fontSize: 11,
    fontWeight: '500',
    color: theme.textSecondary,
    marginTop: 2,
  },
  splitAmount: {
    fontSize: 16,
    fontWeight: '800',
    color: theme.text,
    fontVariant: ['tabular-nums'],
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.divider,
  },
  quickGoalBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 46,
    borderRadius: 14,
    backgroundColor: theme.text,
    paddingHorizontal: 14,
  },
  quickGoalBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.background,
  },
  monthHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 12,
  },
  monthHeroAmount: {
    fontSize: 22,
    fontWeight: '800',
    color: theme.text,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.4,
  },
  savedPill: {
    backgroundColor: theme.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  savedPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.success,
    fontVariant: ['tabular-nums'],
  },
});
