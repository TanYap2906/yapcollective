import { comic, comicStyles } from '@/components/comicTheme';
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

export function LearningProgressBar({ progress, label, style, color = comic.red }: {
  progress: number;
  label: string;
  style?: StyleProp<ViewStyle>;
  color?: string;
}) {
  const value = Math.max(0, Math.min(100, Number.isFinite(progress) ? progress : 0));
  const [animated] = useState(() => new Animated.Value(value));
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => { if (active) setReduceMotion(enabled); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    const animation = Animated.timing(animated, {
      toValue: value,
      duration: reduceMotion ? 0 : 480,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [animated, value, reduceMotion]);

  return <View accessibilityRole="progressbar" accessibilityLabel={label}
    accessibilityValue={{ min: 0, max: 100, now: Math.round(value) }} style={[styles.track, style]}>
    <Animated.View style={[styles.fill, { backgroundColor: color, width: animated.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }) }]} />
  </View>;
}

const styles = StyleSheet.create(comicStyles({
  track: { height: 12, borderRadius: 6, overflow: 'hidden', backgroundColor: '#cb8ba6' },
  fill: { height: '100%', borderRadius: 6 },
}, 'LearningProgressBar'));
