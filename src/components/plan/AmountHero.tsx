import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../Typography';
import { getCurrencySymbol } from '../../domain/calculator';
import { formatNumberWithCommas } from '../../domain/calculatorEngine';
import { ThemeColors } from '../../theme/colors';
import { useThemedStyles } from '../../theme/ThemeContext';

export interface AmountHeroProps {
  label: string;
  value: string;
  currency?: string;
  expression?: string;
  isActive?: boolean;
  onPress: () => void;
}

/** Calm borderless hero numeric display used across Plan full-screen sheets. */
export const AmountHero: React.FC<AmountHeroProps> = ({
  label,
  value,
  currency = 'PHP',
  expression,
  isActive = false,
  onPress,
}) => {
  const styles = useThemedStyles(createStyles);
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

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  amountHeroWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  amountHeroLabel: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  amountHeroMetaRow: {
    minHeight: 16,
    justifyContent: 'center',
    marginBottom: 2,
  },
  amountHeroExpr: {
    color: theme.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  amountHeroHint: {
    color: theme.placeholder,
    fontSize: 11,
    fontWeight: '600',
  },
  amountHeroRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
  },
  amountHeroCurrency: {
    color: theme.primaryLight,
    fontSize: 22,
    fontWeight: '700',
    marginRight: 6,
  },
  amountHeroValue: {
    color: theme.text,
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  amountHeroValueMuted: {
    color: theme.textMuted,
  },
  amountHeroCursor: {
    width: 2,
    height: 30,
    borderRadius: 1,
    backgroundColor: theme.primaryLight,
    marginLeft: 4,
    alignSelf: 'center',
  },
});
