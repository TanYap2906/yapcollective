import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { ComicBurst, ComicButton, Halftone } from './Comic';
import { comic, inkShadow } from './comicTheme';

type XpPopupProps = { amount: number; message: string; onClose: () => void; visible: boolean };
export function XpPopup(props: XpPopupProps) {
  return props.visible ? <RewardCard {...props} /> : null;
}
function RewardCard({ amount, message, onClose }: XpPopupProps) {
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    let active = true;
    let animation: Animated.CompositeAnimation | undefined;
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (!active || reduced) return;
      scale.setValue(0.8);
      animation = Animated.spring(scale, { toValue: 1, friction: 6, tension: 100, useNativeDriver: true });
      animation.start();
    });
    return () => { active = false; animation?.stop(); };
  }, [scale]);
  return <Modal transparent visible animationType="none" onRequestClose={onClose}>
    <View style={styles.overlay}>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss reward" style={styles.backdrop} onPress={onClose} />
      <Animated.View accessibilityViewIsModal style={[styles.card, { transform: [{ scale }] }]}>
        <Halftone opacity={0.13} style={{ top: 0, right: -60 }} />
        <ComicBurst>+{amount}</ComicBurst>
        <Text style={styles.headline}>You earned:</Text>
        <Text style={styles.message}>{message}</Text>
        <View style={styles.reward}><Text style={styles.amount}>+{amount} XP</Text></View>
        <ComicButton onPress={onClose}>Continue</ComicButton>
      </Animated.View>
    </View>
  </Modal>;
}
const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(39,34,33,0.65)' },
  card: { width: '100%', maxWidth: 400, padding: 26, borderWidth: 4, borderColor: comic.ink, backgroundColor: comic.yellow, alignItems: 'center', gap: 18, ...inkShadow },
  headline: { fontFamily: comic.display, fontWeight: '400', color: comic.ink, fontSize: 36 },
  message: { fontFamily: comic.body, fontSize: 17, lineHeight: 26, color: comic.ink, textAlign: 'center' },
  reward: { backgroundColor: comic.white, borderWidth: 3, borderColor: comic.ink, paddingVertical: 12, paddingHorizontal: 30, transform: [{ rotate: '-4deg' }], marginBottom: 8 },
  amount: { fontFamily: comic.display, fontWeight: '400', fontSize: 42, color: comic.red },
});
