import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { Image as VectorImage } from 'expo-image';
import { halftoneArtwork, yellowBurstArtwork } from './comicArtwork';
import { Ionicons } from '@expo/vector-icons';
import { comic, inkShadow } from './comicTheme';

export function Halftone({ color = comic.ink, opacity = 0.65, style, pattern = 'cluster' }: { color?: string; opacity?: number; style?: StyleProp<ViewStyle>; pattern?: 'cluster' | 'corner' | 'trail' }) {
  return <View pointerEvents="none" style={[styles.dots, style]}><VectorImage accessible={false} source={halftoneArtwork(color, pattern)} contentFit="contain" style={[styles.fullImage, { opacity }]} /></View>;
}
export function ComicBackdrop() {
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="comic-screen-background" style={[StyleSheet.absoluteFill, { backgroundColor: comic.background, overflow: 'hidden' }]}>
    <VectorImage accessible={false} source={require('../assets/comic/mockup-background.png')} contentFit="cover" style={styles.fullImage} />
  </View>;
}
export function ComicBurst({ children }: { children: React.ReactNode }) {
  return <View style={styles.burst}><VectorImage source={yellowBurstArtwork} accessible={false} style={styles.fullImage} contentFit="contain" /><View style={styles.burstCenter}><Text numberOfLines={1} adjustsFontSizeToFit style={styles.burstText}>{children}</Text></View></View>;
}
export function ComicHeading({ children, style, outline = 'normal', ...props }: TextProps & { outline?: 'normal' | 'strong' | 'heavy' }) {
  const cleanShadow: TextStyle = { textShadowColor: 'transparent', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 0 };
  if (Platform.OS === 'web') {
    const webProps = { dataSet: { comicHeading: 'true', comicOutline: outline } };
    return <Text {...webProps} {...props} style={[style, cleanShadow]}>{children}</Text>;
  }
  // Native Text has no stroke property. A symmetric black contour stays behind
  // one foreground label, with identical wrapping and no offset coloured shadow.
  const flat = StyleSheet.flatten(style) ?? {};
  const box: Record<string, unknown> = {};
  const lettering: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flat)) {
    if (/^(margin|border|flex|alignSelf|position|top$|bottom$|left$|right$|width$|height$|minWidth$|maxWidth$|minHeight$|maxHeight$|backgroundColor$|transform$|zIndex$|boxShadow$|elevation$|opacity$)/.test(key)) box[key] = value;
    else lettering[key] = value;
  }
  const radius = outline === 'heavy' ? 3.5 : outline === 'strong' ? 2.5 : 0.75;
  return <View style={box as ViewStyle}>
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      {Array.from({ length: 12 }, (_, i) => {
        const angle = i * Math.PI / 6;
        return <Text key={i} accessible={false} allowFontScaling={props.allowFontScaling} maxFontSizeMultiplier={props.maxFontSizeMultiplier}
          numberOfLines={props.numberOfLines} ellipsizeMode={props.ellipsizeMode}
          style={[lettering as TextStyle, cleanShadow, StyleSheet.absoluteFill, { color: comic.ink, transform: [{ translateX: Math.cos(angle) * radius }, { translateY: Math.sin(angle) * radius }] }]}>{children}</Text>;
      })}
    </View>
    <Text {...props} style={[lettering as TextStyle, cleanShadow]}>{children}</Text>
  </View>;
}
export function ComicButton({ children, onPress, secondary = false, disabled = false, style }: {
  children: React.ReactNode; onPress: () => void; secondary?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, { backgroundColor: secondary ? comic.white : comic.yellow }, style, pressed && styles.pressed, disabled && { opacity: 0.5 }]}>
    <Text style={styles.buttonText}>{children}</Text><Ionicons name="arrow-forward" size={21} color={comic.ink} />
  </Pressable>;
}
export function ComicReveal({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let active = true;
    let animation: Animated.CompositeAnimation | undefined;
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (!active) return;
      if (reduced) { value.setValue(1); return; }
      animation = Animated.timing(value, { toValue: 1, duration: 240, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true });
      animation.start();
    });
    return () => { active = false; animation?.stop(); };
  }, [delay, value]);
  return <Animated.View style={[style, { transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>{children}</Animated.View>;
}
const styles = StyleSheet.create({
  fullImage: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  burstCenter: { position: 'absolute', top: '30%', bottom: '29%', left: '26%', right: '26%', alignItems: 'center', justifyContent: 'center' },
  dots: { position: 'absolute', width: 320, height: 300 },
  redField: { position: 'absolute', left: -35, top: -20, backgroundColor: '#bf3426', borderWidth: 5, borderColor: comic.ink, transform: [{ rotate: '13deg' }], overflow: 'hidden' },
  yellowField: { position: 'absolute', right: -45, bottom: -40, backgroundColor: comic.yellow, borderWidth: 5, borderColor: comic.ink, transform: [{ rotate: '15deg' }], overflow: 'hidden' },
  blackField: { position: 'absolute', left: -40, bottom: -45, backgroundColor: comic.ink, borderWidth: 5, borderColor: comic.red, transform: [{ rotate: '-14deg' }], overflow: 'hidden' },
  burst: { width: 144, height: 116, alignItems: 'center', justifyContent: 'center' },
  burstText: { fontFamily: comic.display, color: comic.ink, fontSize: 23, lineHeight: 29, fontWeight: '400', textAlign: 'center', transform: [{ rotate: '-4deg' }], includeFontPadding: false },
  button: { minHeight: 48, paddingHorizontal: 18, paddingVertical: 10, borderWidth: 3, borderColor: comic.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, ...inkShadow },
  buttonText: { fontFamily: comic.display, fontSize: 19, fontWeight: '400', color: comic.ink, textTransform: 'uppercase', letterSpacing: 0.4 },
  pressed: { transform: [{ translateX: 3 }, { translateY: 3 }], boxShadow: '1px 1px 0px #171710' },
});
