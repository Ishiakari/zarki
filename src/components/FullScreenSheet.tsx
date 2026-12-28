import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StatusBar as RNStatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScalePressable } from './ScalePressable';
import { Text } from './Typography';
import { ThemeColors } from '../theme/colors';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';

interface FullScreenSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  rightSlot?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/** Shared calm full-screen modal canvas with safe-area header and optional sticky footer dock. */
export const FullScreenSheet: React.FC<FullScreenSheetProps> = ({
  visible,
  title,
  onClose,
  rightSlot,
  footer,
  children,
}) => {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const styles = useThemedStyles(createStyles);
  const androidStatusBarHeight = RNStatusBar.currentHeight || 28;
  const topInset =
    Platform.OS === 'android'
      ? Math.max(insets.top, androidStatusBarHeight)
      : Math.max(insets.top, 16);
  const bottomInset =
    Platform.OS === 'android'
      ? Math.max(insets.bottom, 16)
      : Math.max(insets.bottom, 20);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.header, { paddingTop: topInset + 6 }]}>
          <ScalePressable
            pressScale={0.9}
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={8}
            onPress={onClose}
            style={styles.closeBtn}
          >
            <Ionicons name="close" size={20} color={theme.textSecondary} />
          </ScalePressable>

          <Text style={styles.headerTitle} numberOfLines={1}>
            {title}
          </Text>

          <View style={styles.rightWrap}>{rightSlot || <View style={styles.spacer} />}</View>
        </View>

        <View style={styles.body}>{children}</View>

        {footer ? (
          <View style={[styles.bottomDock, { paddingBottom: bottomInset }]}>
            {footer}
          </View>
        ) : (
          <View style={{ height: bottomInset }} />
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
};

const createStyles = (theme: ThemeColors) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 10,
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
    flex: 1,
    textAlign: 'center',
    color: theme.text,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
    marginHorizontal: 8,
  },
  rightWrap: {
    minWidth: 44,
    alignItems: 'flex-end',
  },
  spacer: {
    width: 44,
    height: 44,
  },
  body: {
    flex: 1,
  },
  bottomDock: {
    backgroundColor: theme.surface1,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.divider,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
});
