import React, { useEffect, useState } from 'react';
import {
  Image,
  ImageBackground,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Account } from '../types';
import { formatCurrency, formatMaskedCurrency } from '../domain/calculator';
import {
  CardPatternStyle,
  getFallbackCardTheme,
  getInstitution,
} from '../domain/institutions';
import { ScalePressable } from './ScalePressable';
import { Text } from './Typography';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';

export type WalletViewMode = 'stack' | 'banner' | 'grid' | 'compact';

interface WalletAccountCardProps {
  account: Account;
  viewMode: WalletViewMode;
  isBalanceHidden?: boolean;
  index?: number;
  isLastInStack?: boolean;
  isExpandedStack?: boolean;
  onPress: () => void;
}

function getFallbackIcon(acc: Account): keyof typeof Ionicons.glyphMap {
  if (acc.type === 'credit') return 'card-outline';
  if (acc.type === 'stocks') return 'trending-up-outline';
  if (acc.type === 'crypto') return 'logo-bitcoin';
  if (acc.type === 'loans') return 'receipt-outline';
  if (acc.name.toLowerCase().includes('bank')) return 'business-outline';
  return 'cash-outline';
}

function getDefaultSubtitle(account: Account, isCredit: boolean): string {
  if (account.cardVariant) return account.cardVariant;
  const inst = getInstitution(account.institutionId || account.name);
  if (inst) return inst.defaultSubtitle;
  if (isCredit && account.creditLimit) {
    return `Limit ${formatCurrency(account.creditLimit, account.currency)}`;
  }
  if (account.type === 'debit') return 'Cash';
  return account.type.charAt(0).toUpperCase() + account.type.slice(1);
}

const CardPatternOverlay: React.FC<{
  pattern: CardPatternStyle;
  isLightSurface: boolean;
}> = ({ pattern, isLightSurface }) => {
  const styles = useThemedStyles(createStyles);
  const strokeColor = isLightSurface
    ? 'rgba(15, 23, 42, 0.055)'
    : 'rgba(255, 255, 255, 0.075)';
  const softFill = isLightSurface
    ? 'rgba(15, 23, 42, 0.035)'
    : 'rgba(255, 255, 255, 0.045)';

  if (pattern === 'dots') {
    return (
      <View pointerEvents="none" style={styles.patternLayer}>
        <View style={styles.dotGrid}>
          {Array.from({ length: 16 }).map((_, idx) => (
            <View key={idx} style={[styles.dotCell, { backgroundColor: strokeColor }]} />
          ))}
        </View>
      </View>
    );
  }

  if (pattern === 'glow') {
    return (
      <View pointerEvents="none" style={styles.patternLayer}>
        <View style={[styles.glowOrbLarge, { backgroundColor: softFill }]} />
        <View style={[styles.glowOrbSmall, { borderColor: strokeColor }]} />
      </View>
    );
  }

  // 'waves' default subtle metallic arcs like Image 2
  return (
    <View pointerEvents="none" style={styles.patternLayer}>
      <View style={[styles.waveArcOuter, { borderColor: strokeColor }]} />
      <View style={[styles.waveArcInner, { borderColor: softFill }]} />
    </View>
  );
};

export const WalletAccountCard: React.FC<WalletAccountCardProps> = ({
  account,
  viewMode,
  isBalanceHidden = false,
  index = 0,
  isLastInStack = true,
  isExpandedStack = false,
  onPress,
}) => {
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const inst = getInstitution(account.institutionId || account.name);
  const cardTheme = inst?.cardTheme || getFallbackCardTheme(account.color, account.type);
  const isCredit = account.type === 'credit' || account.type === 'loans';

  const displayBalance = isBalanceHidden
    ? formatMaskedCurrency(account.currency)
    : isCredit && account.balance > 0
    ? `-${formatCurrency(account.balance, account.currency)}`
    : formatCurrency(account.balance, account.currency);

  const subtitle = getDefaultSubtitle(account, isCredit);
  const [photoError, setPhotoError] = useState(false);

  useEffect(() => {
    setPhotoError(false);
  }, [account.backgroundImageUri]);

  const hasCustomPhoto = Boolean(account.backgroundImageUri) && !photoError;

  // =========================================================
  // 1. PHOTO-BACKED HERO CARD (Cash Card in Image 1)
  // =========================================================
  if (hasCustomPhoto && (viewMode === 'stack' || viewMode === 'banner')) {
    return (
      <ScalePressable
        pressScale={0.98}
        onPress={onPress}
        containerStyle={[
          viewMode === 'stack' && index > 0 && { marginTop: isExpandedStack ? 10 : -98 },
          viewMode === 'stack' && { zIndex: index + 1 },
        ]}
        style={styles.photoCardOuter}
      >
        <ImageBackground
          source={{ uri: account.backgroundImageUri! }}
          style={styles.photoCardBg}
          imageStyle={styles.photoCardImage}
          resizeMode="cover"
          onError={() => setPhotoError(true)}
        >
          <LinearGradient
            colors={['rgba(0,0,0,0.42)', 'rgba(0,0,0,0.14)', 'rgba(0,0,0,0.72)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.photoCardScrim}
          >
            <View style={styles.photoTopRow}>
              <View style={styles.photoTitleRow}>
                <Ionicons name={getFallbackIcon(account)} size={18} color="#FFFFFF" />
                <Text style={styles.photoTitleText} numberOfLines={1}>
                  {account.name}
                </Text>
              </View>
              {account.cardVariant ? (
                <View style={styles.photoVariantPill}>
                  <Text style={styles.photoVariantText}>{account.cardVariant}</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.photoBottomRow}>
              <Text style={styles.photoBalanceText} numberOfLines={1} adjustsFontSizeToFit>
                {displayBalance}
              </Text>
              <View style={styles.openAccountHint}>
                <Text style={styles.openAccountText}>Open account</Text>
                <Ionicons name="chevron-forward" size={14} color="rgba(255,255,255,0.86)" />
              </View>
            </View>
          </LinearGradient>
        </ImageBackground>
      </ScalePressable>
    );
  }

  // =========================================================
  // 2. APPLE WALLET OVERLAPPING STACK MODE (Image 1)
  // =========================================================
  if (viewMode === 'stack') {
    const isLightStack =
      cardTheme.stackTextColor === '#0A1318' || cardTheme.stackTextColor === '#12151C';
    const isMaya = inst?.id === 'maya' || inst?.id === 'mayabank';
    const brandHeadlineColor = isMaya ? '#05EB8A' : cardTheme.stackTextColor;

    return (
      <ScalePressable
        pressScale={0.985}
        onPress={onPress}
        containerStyle={[
          index > 0 && { marginTop: isExpandedStack ? 10 : -96 },
          { zIndex: index + 1 },
        ]}
        style={[
          styles.stackCardOuter,
          isLastInStack ? styles.stackCardLastShadow : styles.stackCardStackedShadow,
        ]}
      >
        <LinearGradient
          colors={cardTheme.stackGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.stackCardSurface,
            {
              borderColor: isLightStack
                ? 'rgba(255,255,255,0.45)'
                : 'rgba(255,255,255,0.14)',
            },
          ]}
        >
          <CardPatternOverlay pattern={cardTheme.pattern} isLightSurface={isLightStack} />

          {/* Top 62px Visible Header Strip (stays visible even when stacked!) */}
          <View style={styles.stackHeaderRow}>
            <View style={styles.stackBrandLeft}>
              {inst ? (
                <View style={[styles.stackMiniBadge, { backgroundColor: cardTheme.badgeBgColor }]}>
                  <Image source={inst.logo} style={styles.stackMiniLogo} resizeMode="contain" />
                </View>
              ) : (
                <View style={[styles.stackMiniBadge, { backgroundColor: cardTheme.badgeBgColor }]}>
                  <Ionicons name={getFallbackIcon(account)} size={16} color={cardTheme.stackTextColor} />
                </View>
              )}
              <View style={styles.stackTitleCol}>
                <Text
                  style={[styles.stackBrandName, { color: brandHeadlineColor }]}
                  numberOfLines={1}
                >
                  {account.name}
                </Text>
                <Text
                  style={[styles.stackSubLabel, { color: cardTheme.stackSubTextColor }]}
                  numberOfLines={1}
                >
                  {subtitle}
                </Text>
              </View>
            </View>

            <Text
              style={[styles.stackHeaderBalance, { color: cardTheme.stackTextColor }]}
              numberOfLines={1}
            >
              {displayBalance}
            </Text>
          </View>

          {/* Bottom Card Body (fully visible on bottom/last card or when stack is expanded) */}
          <View style={styles.stackBottomRow}>
            <View style={styles.stackChipDecoration}>
              <Text style={[styles.stackCurrencyTag, { color: cardTheme.stackSubTextColor }]}>
                {account.currency}
                {inst?.interestRate ? ` • ${inst.interestRate}% p.a.` : ''}
              </Text>
            </View>
            <View style={styles.openAccountHint}>
              <Text style={[styles.openAccountText, { color: cardTheme.stackSubTextColor }]}>
                Open account
              </Text>
              <Ionicons name="chevron-forward" size={14} color={cardTheme.stackSubTextColor} />
            </View>
          </View>
        </LinearGradient>
      </ScalePressable>
    );
  }

  // =========================================================
  // 3. GRID 2x2 COMPACT CARD MODE
  // =========================================================
  if (viewMode === 'grid') {
    const isLightBanner =
      cardTheme.bannerTextColor === '#12151C' || cardTheme.bannerTextColor === '#0A1318';

    return (
      <ScalePressable
        pressScale={0.96}
        onPress={onPress}
        containerStyle={styles.gridCardContainer}
        style={styles.gridCardOuter}
      >
        <LinearGradient
          colors={cardTheme.bannerGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gridCardSurface}
        >
          <CardPatternOverlay pattern={cardTheme.pattern} isLightSurface={isLightBanner} />

          <View style={styles.gridTopRow}>
            <View style={[styles.gridBadge, { backgroundColor: cardTheme.badgeBgColor }]}>
              {inst ? (
                <Image source={inst.logo} style={styles.gridLogo} resizeMode="contain" />
              ) : (
                <Ionicons name={getFallbackIcon(account)} size={18} color={cardTheme.bannerTextColor} />
              )}
            </View>
            <Ionicons name="chevron-forward" size={14} color={cardTheme.bannerSubTextColor} />
          </View>

          <View style={styles.gridBottomCol}>
            <Text style={[styles.gridTitle, { color: cardTheme.bannerTextColor }]} numberOfLines={1}>
              {account.name}
            </Text>
            <Text style={[styles.gridSub, { color: cardTheme.bannerSubTextColor }]} numberOfLines={1}>
              {subtitle}
            </Text>
            <Text
              style={[styles.gridBalance, { color: cardTheme.bannerTextColor }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {displayBalance}
            </Text>
          </View>
        </LinearGradient>
      </ScalePressable>
    );
  }

  // =========================================================
  // 4. COMPACT CLASSIC LIST MODE
  // =========================================================
  if (viewMode === 'compact') {
    return (
      <ScalePressable pressScale={0.98} onPress={onPress} style={styles.compactCard}>
        <View style={[styles.compactBadge, { backgroundColor: inst ? cardTheme.badgeBgColor : `${account.color}22` }]}>
          {inst ? (
            <Image source={inst.logo} style={styles.compactLogo} resizeMode="contain" />
          ) : (
            <Ionicons name={getFallbackIcon(account)} size={18} color={account.color} />
          )}
        </View>
        <View style={styles.compactMetaCol}>
          <Text style={styles.compactTitle} numberOfLines={1}>{account.name}</Text>
          <Text style={styles.compactSub} numberOfLines={1}>{subtitle}</Text>
        </View>
        <View style={styles.compactRight}>
          <Text style={[styles.compactBalance, isCredit && account.balance > 0 && { color: '#F87171' }]}>
            {displayBalance}
          </Text>
          <Ionicons name="chevron-forward" size={14} color={theme.textMuted} />
        </View>
      </ScalePressable>
    );
  }

  // =========================================================
  // 5. FULL-BLEED GRADIENT BANNER MODE (Image 2 Default)
  // =========================================================
  const isLightBanner =
    cardTheme.bannerTextColor === '#12151C' || cardTheme.bannerTextColor === '#0A1318';

  return (
    <ScalePressable pressScale={0.98} onPress={onPress} style={styles.bannerCardOuter}>
      <LinearGradient
        colors={cardTheme.bannerGradient}
        start={{ x: 0, y: 0.1 }}
        end={{ x: 1, y: 0.9 }}
        style={[
          styles.bannerCardSurface,
          {
            borderColor: isLightBanner
              ? 'rgba(255,255,255,0.4)'
              : 'rgba(255,255,255,0.1)',
          },
        ]}
      >
        <CardPatternOverlay pattern={cardTheme.pattern} isLightSurface={isLightBanner} />

        {/* Circular Left Brand Badge (matches Image 2) */}
        <View style={[styles.bannerIconCircle, { backgroundColor: cardTheme.badgeBgColor }]}>
          {inst ? (
            <Image source={inst.logo} style={styles.bannerLogo} resizeMode="contain" />
          ) : (
            <Ionicons
              name={getFallbackIcon(account)}
              size={22}
              color={cardTheme.bannerTextColor}
            />
          )}
        </View>

        {/* Left Account Title + Variant/Type */}
        <View style={styles.bannerTextCol}>
          <Text
            style={[styles.bannerTitle, { color: cardTheme.bannerTextColor }]}
            numberOfLines={1}
          >
            {account.name}
          </Text>
          <Text
            style={[styles.bannerSub, { color: cardTheme.bannerSubTextColor }]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        </View>

        {/* Right Balance + Subtle Chevron */}
        <View style={styles.bannerRightCol}>
          <Text
            style={[styles.bannerBalance, { color: cardTheme.bannerTextColor }]}
            numberOfLines={1}
          >
            {displayBalance}
          </Text>
          <Ionicons
            name="chevron-forward"
            size={15}
            color={cardTheme.bannerSubTextColor}
            style={{ marginLeft: 4 }}
          />
        </View>
      </LinearGradient>
    </ScalePressable>
  );
};

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  /* Decorative Textures */
  patternLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  waveArcOuter: {
    position: 'absolute',
    right: -36,
    top: -42,
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 26,
  },
  waveArcInner: {
    position: 'absolute',
    right: 28,
    bottom: -68,
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 20,
  },
  dotGrid: {
    position: 'absolute',
    right: 12,
    bottom: 8,
    width: 72,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    opacity: 0.9,
  },
  dotCell: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  glowOrbLarge: {
    position: 'absolute',
    right: -24,
    top: -30,
    width: 130,
    height: 130,
    borderRadius: 65,
  },
  glowOrbSmall: {
    position: 'absolute',
    right: 54,
    bottom: -36,
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 16,
  },

  /* 1. Photo Card Style (Image 1 Cash Card) */
  photoCardOuter: {
    height: 184,
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.35,
        shadowRadius: 12,
      },
      android: { elevation: 6 },
    }),
  },
  photoCardBg: {
    flex: 1,
  },
  photoCardImage: {
    borderRadius: 22,
  },
  photoCardScrim: {
    flex: 1,
    padding: 18,
    justifyContent: 'space-between',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  photoTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  photoTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  photoTitleText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  photoVariantPill: {
    backgroundColor: 'rgba(0,0,0,0.42)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  photoVariantText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  photoBottomRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  photoBalanceText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  openAccountHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  openAccountText: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 12,
    fontWeight: '700',
  },

  /* 2. Overlapping Apple Wallet Stack Style (Image 1) */
  stackCardOuter: {
    height: 158,
    borderRadius: 22,
    marginBottom: 4,
  },
  stackCardStackedShadow: {
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.32,
        shadowRadius: 8,
      },
      android: { elevation: 8 },
    }),
  },
  stackCardLastShadow: {
    marginBottom: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.34,
        shadowRadius: 12,
      },
      android: { elevation: 10 },
    }),
  },
  stackCardSurface: {
    flex: 1,
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 15,
    justifyContent: 'space-between',
    borderWidth: 1,
    overflow: 'hidden',
  },
  stackHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 36,
  },
  stackBrandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
    gap: 10,
  },
  stackMiniBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  stackMiniLogo: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  stackTitleCol: {
    flex: 1,
  },
  stackBrandName: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  stackSubLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  stackHeaderBalance: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  stackBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stackChipDecoration: {
    paddingVertical: 3,
  },
  stackCurrencyTag: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },

  /* 3. Grid 2x2 Mode */
  gridCardContainer: {
    width: '48.2%',
    marginBottom: 10,
  },
  gridCardOuter: {
    width: '100%',
    height: 132,
    borderRadius: 20,
    overflow: 'hidden',
  },
  gridCardSurface: {
    flex: 1,
    borderRadius: 20,
    padding: 14,
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  gridTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  gridBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  gridLogo: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  gridBottomCol: {
    gap: 2,
  },
  gridTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  gridSub: {
    fontSize: 11,
    fontWeight: '600',
  },
  gridBalance: {
    fontSize: 17,
    fontWeight: '800',
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },

  /* 4. Compact List Mode */
  compactCard: {
    backgroundColor: theme.surface1,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  compactBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  compactLogo: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  compactMetaCol: {
    flex: 1,
    marginRight: 8,
  },
  compactTitle: {
    color: theme.text,
    fontSize: 14,
    fontWeight: '700',
  },
  compactSub: {
    color: theme.textSecondary,
    fontSize: 11,
    marginTop: 1,
  },
  compactRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  compactBalance: {
    color: theme.text,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },

  /* 5. Full-Bleed Gradient Banner Card Style (Image 2) */
  bannerCardOuter: {
    borderRadius: 20,
    marginBottom: 10,
    minHeight: 74,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
      },
      android: { elevation: 4 },
    }),
  },
  bannerCardSurface: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 74,
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  bannerIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  bannerLogo: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  bannerTextCol: {
    flex: 1,
    marginRight: 10,
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.25,
  },
  bannerSub: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  bannerRightCol: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  bannerBalance: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
});
