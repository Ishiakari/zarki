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

export interface ScalePressableProps extends PressableProps {
  /** Scale factor applied while pressed. Defaults to 0.95. */
  pressScale?: number;
  /** Optional style for the outer animated scale wrapper (e.g. flex: 1). */
  containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Tactile spring-animated Pressable that gives buttons subtle scale feedback
 * while honoring OS reduce-motion preferences.
 */
export const ScalePressable: React.FC<ScalePressableProps> = ({
  pressScale = 0.95,
  containerStyle,
  style,
  onPressIn,
  onPressOut,
  disabled,
  children,
  ...rest
}) => {
  const scale = useRef(new Animated.Value(1)).current;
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

  const animateTo = (target: number) => {
    if (reduceMotionRef.current) return;
    Animated.spring(scale, {
      toValue: target,
      speed: 50,
      bounciness: target === 1 ? 6 : 0,
      useNativeDriver: true,
    }).start();
  };

  const handlePressIn = (e: GestureResponderEvent) => {
    if (!disabled) animateTo(pressScale);
    onPressIn?.(e);
  };

  const handlePressOut = (e: GestureResponderEvent) => {
    animateTo(1);
    onPressOut?.(e);
  };

  const flatContainer = containerStyle ? StyleSheet.flatten(containerStyle) : undefined;
  const sampleStyle = typeof style === 'function' ? style({ pressed: false }) : style;
  const flatSample = sampleStyle ? StyleSheet.flatten(sampleStyle) : undefined;

  const wrapperFlex =
    flatContainer?.flex === undefined && flatSample?.flex !== undefined
      ? { flex: flatSample.flex }
      : undefined;
  const shouldStripInnerFlex =
    flatContainer?.flex !== undefined || flatSample?.flex !== undefined;

  // Move `flex` onto the outer Animated.View and clear it on the inner Pressable
  // so Yoga doesn't treat `flex: 1` as `flexBasis: 0` vertically inside a column wrapper.
  const resolveInnerStyle = (state: PressableStateCallbackType): StyleProp<ViewStyle> => {
    const resolved = typeof style === 'function' ? style(state) : style;
    if (!shouldStripInnerFlex || !resolved) return resolved;
    return [resolved, { flex: undefined }];
  };

  return (
    <Animated.View style={[wrapperFlex, containerStyle, { transform: [{ scale }] }]}>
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
