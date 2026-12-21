/**
 * Shared motion tokens and spring presets adapted for React Native Animated
 * (useNativeDriver: true). Follows motion-foundations principles:
 * - Only animate GPU-composited transform and opacity
 * - Prefer snappy springs for interactive controls so taps feel immediate and alive
 */
export const motionTokens = {
  duration: {
    instant: 80,
    fast: 160,
    normal: 280,
    slow: 450,
  },
  distance: {
    xs: 4,
    sm: 8,
    md: 16,
  },
  scale: {
    subtle: 0.98,
    press: 0.95,
    strongPress: 0.91,
    pop: 1.03,
  },
  opacity: {
    pressed: 0.88,
    reducedPressed: 0.72,
  },
} as const;

export const springs = {
  /** Default UI: buttons, chips, nav items — crisp press & lively rebound */
  snappy: {
    stiffness: 420,
    damping: 26,
    mass: 0.8,
  },
  /** Lively release for tactile buttons & floating actions */
  livelyRelease: {
    stiffness: 360,
    damping: 18,
    mass: 0.75,
  },
  /** Cards, sheets, panels landing softly */
  gentle: {
    stiffness: 160,
    damping: 18,
    mass: 1,
  },
  /** Playful moments: empty states, mascot, badges */
  bouncy: {
    stiffness: 400,
    damping: 12,
    mass: 0.8,
  },
  /** Micro toggles and instant state snaps */
  instant: {
    stiffness: 600,
    damping: 35,
    mass: 0.7,
  },
} as const;
