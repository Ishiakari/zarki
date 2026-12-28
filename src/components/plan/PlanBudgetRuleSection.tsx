import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BudgetRuleBreakdown, BudgetRuleConfig } from '../../domain/budgetRule';
import { formatCurrency } from '../../domain/calculator';
import { ScalePressable } from '../ScalePressable';
import { Text } from '../Typography';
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
  onOpenClassify: () => void;
  onUpdateConfig?: (config: BudgetRuleConfig) => void;
}

/** 50/30/20 (and custom split) monthly cash-flow rule breakdown section. */
export const PlanBudgetRuleSection: React.FC<PlanBudgetRuleSectionProps> = ({
  breakdown,
  config,
  currency,
  onOpenClassify,
  onUpdateConfig,
}) => {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const activeSplitLabel = `${Math.round(config.needsRatio * 100)}/${Math.round(
    config.wantsRatio * 100
  )}/${Math.round(config.savingsRatio * 100)}`;

  return (
    <View style={styles.sectionWrap}>
      <View style={styles.sectionHeaderRow}>
        <View style={styles.sectionTitleGroup}>
          <Ionicons name="pie-chart" size={18} color="#38BDF8" />
          <Text style={styles.sectionTitle}>50/30/20 Rule</Text>
        </View>
        <ScalePressable
          pressScale={0.94}
          accessibilityRole="button"
          style={styles.categoryClassifyBtn}
          onPress={onOpenClassify}
          hitSlop={8}
        >
          <Ionicons name="options-outline" size={14} color={theme.info} />
          <Text style={styles.categoryClassifyBtnText}>Classify</Text>
        </ScalePressable>
      </View>

      <View style={styles.ruleSummaryCard}>
        <View style={styles.ruleHeroRow}>
          <View>
            <Text style={styles.ruleHeroLabel}>Monthly Cash Flow</Text>
            <Text style={styles.ruleHeroAmount}>
              {breakdown.totalIncome > 0
                ? formatCurrency(breakdown.totalIncome, currency)
                : formatCurrency(breakdown.totalExpenses, currency)}
            </Text>
            <Text style={styles.ruleHeroSub}>
              {breakdown.totalIncome > 0 ? 'Total Monthly Income' : 'Based on Monthly Outflow'}
            </Text>
          </View>
          <View style={styles.ruleBadge}>
            <Text style={styles.ruleBadgeText}>{activeSplitLabel}</Text>
          </View>
        </View>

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
          </View>
        )}

        <View style={styles.ruleSplitBar}>
          <View
            style={[
              styles.ruleSplitSegment,
              {
                flex: Math.max(0.05, breakdown.needs.actual),
                backgroundColor: '#3B82F6',
              },
            ]}
          />
          <View
            style={[
              styles.ruleSplitSegment,
              {
                flex: Math.max(0.05, breakdown.wants.actual),
                backgroundColor: '#F59E0B',
              },
            ]}
          />
          <View
            style={[
              styles.ruleSplitSegment,
              {
                flex: Math.max(0.05, breakdown.savings.actual),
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
              targetPct: Math.round(config.needsRatio * 100),
              actual: breakdown.needs.actual,
              capLabel: `Cap ${formatCurrency(breakdown.needs.target, currency)}`,
              pctIncome: breakdown.needs.percentOfIncome,
              isBad: breakdown.needs.status === 'over',
              statusText:
                breakdown.needs.status === 'over'
                  ? `Over ${formatCurrency(Math.abs(breakdown.needs.diff), currency)}`
                  : `${formatCurrency(breakdown.needs.diff, currency)} left`,
            },
            {
              name: 'Wants',
              dot: '#F59E0B',
              percentColor: '#FCD34D',
              targetPct: Math.round(config.wantsRatio * 100),
              actual: breakdown.wants.actual,
              capLabel: `Cap ${formatCurrency(breakdown.wants.target, currency)}`,
              pctIncome: breakdown.wants.percentOfIncome,
              isBad: breakdown.wants.status === 'over',
              statusText:
                breakdown.wants.status === 'over'
                  ? `Over ${formatCurrency(Math.abs(breakdown.wants.diff), currency)}`
                  : `${formatCurrency(breakdown.wants.diff, currency)} left`,
            },
            {
              name: 'Savings',
              dot: '#10B981',
              percentColor: '#86EFAC',
              targetPct: Math.round(config.savingsRatio * 100),
              actual: breakdown.savings.actual,
              capLabel: `Goal ${formatCurrency(breakdown.savings.target, currency)}`,
              pctIncome: breakdown.savings.percentOfIncome,
              isBad: breakdown.savings.diff < 0,
              statusText:
                breakdown.savings.diff >= 0
                  ? `Surplus ${formatCurrency(breakdown.savings.diff, currency)}`
                  : `Deficit ${formatCurrency(Math.abs(breakdown.savings.diff), currency)}`,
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

              <Text style={styles.pillarActual}>{formatCurrency(pillar.actual, currency)}</Text>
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
            {breakdown.needs.status === 'over'
              ? `Needs exceed ${Math.round(config.needsRatio * 100)}%. Try switching to 70/20/10 above until fixed costs ease.`
              : breakdown.wants.status === 'over'
                ? `Wants exceed ${Math.round(config.wantsRatio * 100)}%. Trimming dining or subscriptions will boost savings.`
                : `Spending pace sits within the ${activeSplitLabel} benchmark.`}
          </Text>
        </View>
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
  categoryClassifyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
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
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  ruleHeroRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  ruleHeroLabel: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  ruleHeroAmount: {
    color: theme.text,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  ruleHeroSub: {
    color: theme.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  ruleBadge: {
    backgroundColor: '#152A38',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  ruleBadgeText: {
    color: theme.info,
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  presetChip: {
    paddingHorizontal: 10,
    minHeight: 32,
    borderRadius: 10,
    backgroundColor: theme.surface2,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  presetChipActive: {
    backgroundColor: '#152A38',
    borderColor: theme.info,
  },
  presetChipText: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  presetChipTextActive: {
    color: theme.info,
  },
  ruleSplitBar: {
    flexDirection: 'row',
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    gap: 3,
    marginBottom: 14,
    backgroundColor: theme.surface2,
  },
  ruleSplitSegment: {
    borderRadius: 4,
  },
  pillarsGrid: {
    gap: 10,
  },
  pillarCard: {
    backgroundColor: theme.surface2,
    borderRadius: 14,
    padding: 12,
  },
  pillarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  pillarTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pillarDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pillarName: {
    color: theme.text,
    fontSize: 14,
    fontWeight: '700',
  },
  pillarTargetPercent: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  pillarActual: {
    color: theme.text,
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  pillarTarget: {
    color: theme.textSecondary,
    fontSize: 12,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  pillarFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.divider,
  },
  pillarPercent: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  pillarStatusTag: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  ruleAdviceBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: theme.surface2,
  },
  ruleAdviceText: {
    flex: 1,
    color: theme.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
});
