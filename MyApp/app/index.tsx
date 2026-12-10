import React, { useEffect, useState } from 'react';
import { ActivityIndicator, SafeAreaView, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { getSignedInUserId } from '@/storage/database';
import { ComicButton, Halftone, ComicBackdrop, ComicHeading } from '@/components/Comic';
import { comic, inkShadow } from '@/components/comicTheme';

export default function WelcomeScreen() {
  const router = useRouter();
  const [checkingUser, setCheckingUser] = useState(true);
  useEffect(() => {
    let active = true;
    getSignedInUserId().then((user) => {
      if (!active) return;
      if (user) router.replace('/home'); else setCheckingUser(false);
    }).catch(() => { if (active) setCheckingUser(false); });
    return () => { active = false; };
  }, [router]);
  if (checkingUser) return <View style={styles.loading}><ActivityIndicator color={comic.yellow} /></View>;
  return <SafeAreaView style={styles.screen}><ComicBackdrop /><ScrollView contentContainerStyle={styles.content}>
    <View style={styles.logoPanel}>
      <Halftone opacity={0.25} style={{ left: -100, top: -40 }} />
      <ComicHeading style={styles.logo}>YAP</ComicHeading>
    </View>
    <ComicHeading style={styles.title}>yap collective</ComicHeading>
    <ComicButton style={styles.button} onPress={() => router.push('/login')}>Log in / Sign up</ComicButton>
    <ComicButton style={[styles.button, { marginTop: 18 }]} onPress={() => router.push('/parents')}>Note to parents</ComicButton>
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({
  screen: { flex: 1 }, loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', alignSelf: 'center', width: '100%', maxWidth: 430, paddingHorizontal: 30, paddingVertical: 45 },
  logoPanel: { width: 170, height: 160, backgroundColor: comic.yellow, borderWidth: 5, borderColor: comic.ink, alignItems: 'center', justifyContent: 'center', marginBottom: 32, overflow: 'hidden', transform: [{ rotate: '-5deg' }], ...inkShadow },
  logo: { fontFamily: comic.display, fontWeight: '400', fontSize: 72, color: comic.ink, fontStyle: 'italic', textShadowColor: comic.white, textShadowOffset: { width: 3, height: 2 }, textShadowRadius: 0 },
  title: { fontFamily: comic.display, fontWeight: '400', textTransform: 'uppercase', fontSize: 39, lineHeight: 47, textAlign: 'center', color: comic.white, marginBottom: 44, textShadowColor: comic.ink, textShadowOffset: { width: 3, height: 3 }, textShadowRadius: 0 },
  button: { width: '100%' },
});
