import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ComicBackdrop, ComicHeading } from '@/components/Comic';
import { comic, inkShadow } from '@/components/comicTheme';
import { parentNote } from '@/data/parentNote';

export default function ParentsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}><ComicBackdrop />
    <ScrollView contentContainerStyle={styles.content}>
      <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} style={styles.back}>
        <Ionicons name="arrow-back" size={20} color={comic.ink} /><Text style={styles.backLabel}>Back</Text>
      </Pressable>
      <View style={styles.letter}>
        <View style={styles.header}><ComicHeading outline="strong" style={styles.title}>{parentNote.title}</ComicHeading></View>
        <View style={styles.body}>
          <Text selectable style={styles.greeting}>{parentNote.greeting}</Text>
          {parentNote.paragraphs.map((paragraph, index) => <Text selectable key={index} style={styles.paragraph}>{paragraph}</Text>)}
          <Text selectable style={styles.signature}>{parentNote.signature}</Text>
        </View>
      </View>
    </ScrollView>
  </View>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: comic.red },
  content: { width: '100%', maxWidth: 740, alignSelf: 'center', padding: 22, paddingBottom: 40, gap: 24 },
  back: { alignSelf: 'flex-start', minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, backgroundColor: comic.yellow, borderWidth: 3, borderColor: comic.ink, ...inkShadow },
  backLabel: { fontFamily: comic.strong, color: comic.ink, fontSize: 17 },
  letter: { backgroundColor: comic.white, borderWidth: 6, borderColor: comic.ink, ...inkShadow },
  header: { backgroundColor: comic.ink, paddingHorizontal: 18, paddingVertical: 14 },
  title: { color: comic.yellow, fontFamily: comic.caption, fontSize: 36, lineHeight: 43, textTransform: 'uppercase' },
  body: { padding: 22, gap: 22 },
  greeting: { fontFamily: comic.strong, color: comic.ink, fontSize: 23, lineHeight: 31 },
  paragraph: { fontFamily: comic.body, color: comic.ink, fontSize: 20, lineHeight: 30 },
  signature: { fontFamily: comic.strong, color: comic.red, fontSize: 22, lineHeight: 30, marginTop: 8 },
});
