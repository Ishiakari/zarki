import React, { useEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  ImageStyle,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { motionTokens } from '../theme/motion';

const MASCOT_IMAGE = require('../../assets/images/mascot.png');

interface ZarkiMascotProps {
  /** Square display size in dp. */
  size?: number;
  /** Enables a one-shot entrance settle tied to loading/mount state (no idle bounce loop). */
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
}

/** Renders the Zarki wallet mascot brand mark. */
export const ZarkiMascot: React.FC<ZarkiMascotProps> = ({
  size = 48,
  animated = false,
  style,
  imageStyle,
}) => {
  const entrance = useRef(new Animated.Value(animated ? 0 : 1)).current;

  useEffect(() => {
    if (!animated) {
      entrance.setValue(1);
      return;
    }

    let isMounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(reduceMotion => {
        if (!isMounted) return;
        if (reduceMotion) {
          entrance.setValue(1);
          return;
        }
        Animated.timing(entrance, {
          toValue: 1,
          duration: motionTokens.duration.normal,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      })
      .catch(() => {
        if (isMounted) entrance.setValue(1);
      });

    return () => {
      isMounted = false;
    };
  }, [animated, entrance]);

  const scale = entrance.interpolate({
    inputRange: [0, 1],
    outputRange: [0.92, 1],
  });

  return (
    <Animated.View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        { width: size, height: size, alignItems: 'center', justifyContent: 'center' },
        animated && { opacity: entrance, transform: [{ scale }] },
        style,
      ]}
    >
      <Image
        source={MASCOT_IMAGE}
        resizeMode="contain"
        style={[{ width: size, height: size }, imageStyle]}
      />
    </Animated.View>
  );
};
