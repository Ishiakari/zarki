import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatCurrency } from '../../domain/calculator';
import { formatNumberWithCommas } from '../../domain/calculatorEngine';
import {
  computePhilippineStatutoryContributions2026,
  TaxCalculationResult,
  TaxRegimeMode,
} from '../../domain/philippineTax';
import { ScalePressable } from '../ScalePressable';
import { Text } from '../Typography';
import { ThemeColors } from '../../theme/colors';
import { useTheme, useThemedStyles } from '../../theme/ThemeContext';

interface PlanTaxSectionProps {
  taxAnnualIncome: string;
  taxRegime: TaxRegimeMode;
  taxCalculation: TaxCalculationResult;
  onChangeRegime: (regime: TaxRegimeMode) => void;
  onOpenIncomeKeypad: () => void;
}

/** BIR 2026 Philippine Income Tax & Statutory Contributions Estimator section. */
export const PlanTaxSection: React.FC<PlanTaxSectionProps> = ({
  taxAnnualIncome,
  taxRegime,
  taxCalculation,
  onChangeRegime,
  onOpenIncomeKeypad,
}) => {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const annualNum = parseFloat(taxAnnualIncome) || 0;
  const statutory = computePhilippineStatutoryContributions2026(annualNum / 12);

  return (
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

        <ScalePressable
          pressScale={0.98}
          accessibilityRole="button"
          style={styles.taxIncomeTouchCard}
          onPress={onOpenIncomeKeypad}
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
        </ScalePressable>

        <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Tax Regime</Text>
        <View style={styles.regimeRow}>
          <Pressable
            accessibilityRole="button"
            style={[styles.regimeBtn, taxRegime === 'compensation' && styles.regimeBtnActive]}
            onPress={() => onChangeRegime('compensation')}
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
            onPress={() => onChangeRegime('self-employed-8')}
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

        {taxRegime === 'compensation' && annualNum > 0 && (
          <View style={styles.statutoryBox}>
            <Text style={styles.taxFormulaTitle}>Est. Monthly Statutory Deductions</Text>
            <View style={styles.statutoryRow}>
              <Text style={styles.statutoryLabel}>SSS</Text>
              <Text style={styles.statutoryValue}>{formatCurrency(statutory.sssEmployee, 'PHP')}</Text>
            </View>
            <View style={styles.statutoryRow}>
              <Text style={styles.statutoryLabel}>PhilHealth</Text>
              <Text style={styles.statutoryValue}>{formatCurrency(statutory.philHealthEmployee, 'PHP')}</Text>
            </View>
            <View style={styles.statutoryRow}>
              <Text style={styles.statutoryLabel}>Pag-IBIG</Text>
              <Text style={styles.statutoryValue}>{formatCurrency(statutory.pagIbigEmployee, 'PHP')}</Text>
            </View>
            <View style={[styles.statutoryRow, styles.statutoryTotalRow]}>
              <Text style={styles.statutoryTotalLabel}>Total / month</Text>
              <Text style={styles.statutoryTotalValue}>
                {formatCurrency(statutory.totalMonthlyContributions, 'PHP')}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.taxFormulaBox}>
          <Text style={styles.taxFormulaTitle}>Rule Basis</Text>
          <Text style={styles.taxFormulaBody}>{taxCalculation.formulaLabel}</Text>
          {taxCalculation.statusMessage ? (
            <Text style={styles.taxFormulaSub}>{taxCalculation.statusMessage}</Text>
          ) : null}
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
  planCard: {
    backgroundColor: theme.surface1,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  taxResultBanner: {
    backgroundColor: theme.surface2,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  taxBannerLabel: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  taxBannerAmount: {
    color: theme.text,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginVertical: 4,
    fontVariant: ['tabular-nums'],
  },
  taxBannerSub: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  taxIncomeTouchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.surface2,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  taxIncomeTouchSub: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  taxIncomeTouchValue: {
    color: theme.text,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  taxCalcBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.primarySoft,
    paddingHorizontal: 10,
    minHeight: 34,
    borderRadius: 10,
  },
  taxCalcBadgeText: {
    color: theme.primaryLight,
    fontSize: 12,
    fontWeight: '700',
  },
  fieldLabel: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  regimeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  regimeBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: theme.surface2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  regimeBtnActive: {
    backgroundColor: theme.primarySoft,
    borderColor: theme.primary,
  },
  regimeBtnText: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  regimeBtnTextActive: {
    color: '#FFFFFF',
  },
  statutoryBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: theme.surface2,
    gap: 6,
  },
  statutoryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statutoryLabel: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  statutoryValue: {
    color: theme.text,
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  statutoryTotalRow: {
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.divider,
  },
  statutoryTotalLabel: {
    color: theme.text,
    fontSize: 12,
    fontWeight: '700',
  },
  statutoryTotalValue: {
    color: theme.primaryLight,
    fontSize: 13,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  taxFormulaBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: theme.surface2,
  },
  taxFormulaTitle: {
    color: theme.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  taxFormulaBody: {
    color: theme.text,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  taxFormulaSub: {
    color: theme.textSecondary,
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },
});
