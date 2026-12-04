import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { comic, inkShadow } from './comicTheme';
import { ComicHeading, ComicReveal, Halftone } from './Comic';
import { LessonReading } from './LessonReading';
import { LessonText } from './LessonText';

export function LessonStory({ panels, index, onSelect, question, example, heading }: {
  panels: string[]; index: number; onSelect: (index: number) => void; question: boolean; example: boolean; heading: string;
}) {
  const panel = panels[index];
  if (!panel) return null;
  return <View style={styles.story}>
    {panels.length > 1 && <View style={styles.panelNavigation}>
      <Text style={styles.counter}>Panel {index + 1} of {panels.length}</Text>
      <View style={styles.tabs}>{panels.map((_, i) => <Pressable key={i} accessibilityRole="button"
        accessibilityLabel={`Read panel ${i + 1} of ${panels.length}`} accessibilityState={{ selected: i === index }} onPress={() => onSelect(i)}
        style={[styles.tab, i === index && styles.activeTab]}><Text style={[styles.tabText, i === index && styles.activeTabText]}>{i + 1}</Text></Pressable>)}</View>
    </View>}
    <ComicReveal key={index}>
      <View style={[styles.frame, question && styles.question]}>
        <View style={styles.captionStrip}>
          <ComicHeading style={styles.caption}>{heading}</ComicHeading>
        </View>
        <View style={styles.reading}>
          {question ? <LessonText selectable style={styles.openingQuestion} text={panel} /> : <LessonReading text={panel} />}
        </View>
        <View style={styles.corner}><Halftone color={comic.red} opacity={0.4} style={{ width: 100, height: 90 }} /></View>
      </View>
      {question && <View style={styles.tail} />}
    </ComicReveal>
    {panels.length > 1 && <View style={styles.panelFooter}>
      <Pressable accessibilityRole="button" disabled={index === 0} onPress={() => onSelect(index - 1)} style={[styles.previous, index === 0 && { opacity: 0.35 }]}>
        <Ionicons name="arrow-back" size={17} color={comic.white} /><Text style={styles.previousText}>Previous panel</Text>
      </Pressable>
      <Text style={styles.counter}>{index + 1}/{panels.length}</Text>
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  story: { marginBottom: 20 }, panelNavigation: { marginBottom: 14, gap: 10 },
  counter: { fontFamily: comic.strong, color: comic.ink, fontSize: 15, backgroundColor: comic.white, paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start' },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tab: { width: 36, height: 36, borderWidth: 2, borderColor: comic.ink, backgroundColor: comic.paper, justifyContent: 'center', alignItems: 'center' },
  activeTab: { backgroundColor: comic.yellow, transform: [{ rotate: '-4deg' }], boxShadow: '2px 2px 0px #171710' },
  tabText: { fontFamily: comic.strong, color: comic.ink, fontSize: 17 }, activeTabText: { color: comic.ink },
  frame: { borderWidth: 6, borderColor: comic.ink, backgroundColor: comic.white, ...inkShadow },
  question: { borderRadius: 0 },
  captionStrip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 9, marginTop: 0, marginBottom: 0, alignSelf: 'stretch', backgroundColor: comic.ink },
  caption: { flex: 1, fontFamily: comic.caption, color: comic.yellow, fontSize: 33, lineHeight: 38, textTransform: 'uppercase', letterSpacing: 0.6 },
  reading: { padding: 24, minHeight: 110, paddingBottom: 32 },
  openingQuestion: { fontFamily: comic.strong, fontSize: 24, lineHeight: 34, color: comic.ink },
  corner: { position: 'absolute', right: 0, bottom: 0, width: 70, height: 17, overflow: 'hidden' },
  tail: { width: 23, height: 23, backgroundColor: comic.white, borderBottomWidth: 4, borderRightWidth: 4, borderColor: comic.ink, marginLeft: 40, marginTop: -13, transform: [{ rotate: '40deg' }], zIndex: 2 },
  panelFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, gap: 10 },
  previous: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, backgroundColor: comic.ink, paddingHorizontal: 12 }, previousText: { fontFamily: comic.body, fontSize: 15, color: comic.white },
});
