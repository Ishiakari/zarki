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

const MASCOT_IMAGE = require('../../assets/images/mascot.png');

interface ZarkiMascotProps {
  /** Square display size in dp. */
  size?: number;
  /** Enables a gentle floating bounce (honors OS reduce-motion settings). */
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
}

/** Renders the Zarki wallet mascot logo, optionally with a gentle idle float. */
export const ZarkiMascot: React.FC<ZarkiMascotProps> = ({
  size = 48,
  animated = false,
  style,
  imageStyle,
}) => {
  const translateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animated) {
      translateY.setValue(0);
      return;
    }

    let isMounted = true;
    let loop: Animated.CompositeAnimation | null = null;

    AccessibilityInfo.isReduceMotionEnabled()
      .then(reduceMotion => {
        if (!isMounted || reduceMotion) return;

        loop = Animated.loop(
          Animated.sequence([
            Animated.timing(translateY, {
              toValue: -5,
              duration: 1300,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: true,
            }),
            Animated.timing(translateY, {
              toValue: 0,
              duration: 1300,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: true,
            }),
          ])
        );
        loop.start();
      })
      .catch(() => {
        // Ignore accessibility query failures on unsupported runtimes.
      });

    return () => {
      isMounted = false;
      loop?.stop();
    };
  }, [animated, translateY]);

  return (
    <Animated.View
      accessible={false}
      style={[
        { width: size, height: size, alignItems: 'center', justifyContent: 'center' },
        animated && { transform: [{ translateY }] },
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
