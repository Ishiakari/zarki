import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  GestureResponderEvent,
  Pressable,
  PressableProps,
  PressableStateCallbackType,
  StyleProp,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { motionTokens, springs } from '../theme/motion';

export interface ScalePressableProps extends PressableProps {
  /** Scale factor applied while pressed. Defaults to motionTokens.scale.press (0.95). */
  pressScale?: number;
  /** Opacity applied while pressed. Defaults to motionTokens.opacity.pressed (0.88). */
  pressOpacity?: number;
  /** Optional style for the outer animated scale wrapper (e.g. flex: 1). */
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Tactile spring-animated Pressable that gives buttons crisp press-in
 * and lively spring release feedback while honoring OS reduce-motion preferences.
 */
export const ScalePressable: React.FC<ScalePressableProps> = ({
  pressScale = motionTokens.scale.press,
  pressOpacity = motionTokens.opacity.pressed,
  containerStyle,
  style,
  onPressIn,
  onPressOut,
  disabled,
  children,
  ...rest
}) => {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const reduceMotionRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => {
        if (mounted) reduceMotionRef.current = enabled;
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', enabled => {
      reduceMotionRef.current = enabled;
    });

    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  const animatePress = (isPressed: boolean) => {
    if (reduceMotionRef.current) {
      Animated.timing(opacity, {
        toValue: isPressed ? motionTokens.opacity.reducedPressed : 1,
        duration: motionTokens.duration.instant,
        useNativeDriver: true,
      }).start();
      return;
    }

    const springConfig = isPressed ? springs.snappy : springs.livelyRelease;
    Animated.parallel([
      Animated.spring(scale, {
        toValue: isPressed ? pressScale : 1,
        ...springConfig,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: isPressed ? pressOpacity : 1,
        duration: isPressed ? motionTokens.duration.instant : motionTokens.duration.fast,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handlePressIn = (e: GestureResponderEvent) => {
    if (!disabled) animatePress(true);
    onPressIn?.(e);
  };

  const handlePressOut = (e: GestureResponderEvent) => {
    animatePress(false);
    onPressOut?.(e);
  };

  const flatContainer = containerStyle ? StyleSheet.flatten(containerStyle) : undefined;
  const sampleStyle = typeof style === 'function' ? style({ pressed: false }) : style;
  const flatSample = sampleStyle ? StyleSheet.flatten(sampleStyle) : undefined;

  const wrapperLayout: ViewStyle = {
    ...(flatContainer?.flex === undefined && flatSample?.flex !== undefined
      ? { flex: flatSample.flex }
      : {}),
    ...(flatContainer?.width === undefined && flatSample?.width !== undefined
      ? { width: flatSample.width }
      : {}),
  };
  const shouldStripInnerFlex =
    flatContainer?.flex !== undefined || flatSample?.flex !== undefined;
  const shouldNormalizeInnerWidth =
    flatContainer?.width === undefined && flatSample?.width !== undefined;

  // Move `flex` and `width` onto the outer Animated.View so Yoga sizes the wrapper
  // properly (prevents flexWrap grid items with percentage widths from collapsing).
  const resolveInnerStyle = (state: PressableStateCallbackType): StyleProp<ViewStyle> => {
    const resolved = typeof style === 'function' ? style(state) : style;
    if ((!shouldStripInnerFlex && !shouldNormalizeInnerWidth) || !resolved) return resolved;
    return [
      resolved,
      shouldStripInnerFlex ? { flex: undefined } : undefined,
      shouldNormalizeInnerWidth ? { width: '100%' } : undefined,
    ];
  };

  return (
    <Animated.View style={[wrapperLayout, containerStyle, { opacity, transform: [{ scale }] }]}>
      <Pressable
        {...rest}
        disabled={disabled}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={resolveInnerStyle}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
};
