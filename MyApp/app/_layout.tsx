import { comicStyles } from '@/components/comicTheme';
import { useFonts } from 'expo-font';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { comic } from '@/components/comicTheme';
import './global.css';
import React, { useEffect, useState } from 'react';
import { useContent } from '@/services/content';

export default function RootLayout() {
  useContent();
  const [fontsLoaded, fontError] = useFonts({
    Bangers: require('../assets/fonts/Bangers-Regular.ttf'),
    OffYerTrolley: require('../assets/fonts/OffYerTrolley-Regular.otf'),
    BubbleSans: require('../assets/fonts/BubbleSans.otf'),
    BalsamiqSans: require('../assets/fonts/BalsamiqSans-Regular.ttf'),
    BalsamiqSansBold: require('../assets/fonts/BalsamiqSans-Bold.ttf'),
  });
  const [fontTimeout, setFontTimeout] = useState(false);
  useEffect(() => {
    const timeout = setTimeout(() => setFontTimeout(true), 6000);
    return () => clearTimeout(timeout);
  }, []);

  if (!fontsLoaded && !fontError && !fontTimeout) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator color={comic.yellow} size="large" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: comic.background }}>
    <ThemeProvider value={{ ...DarkTheme, colors: { ...DarkTheme.colors, background: comic.background, card: comic.deepRed, text: comic.white, primary: comic.yellow } }}>
    <Stack
      screenOptions={({ route }) => ({
        headerShown: false,
        contentStyle: { backgroundColor: 'transparent' },
        animation: 'slide_from_right',
        animationTypeForReplace: route.name === 'unit' || route.name === 'unit-dashboard' ? 'pop' : 'push',
      })}
    />
    </ThemeProvider>
    </View>
  );
}

const styles = StyleSheet.create(comicStyles({
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#3a2b3e',
  },
}, '_layout'));
