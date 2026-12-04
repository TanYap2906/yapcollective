import { comic, comicStyles } from '@/components/comicTheme';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LessonText } from './LessonText';

// Only presentation changes: every block comes directly from the lesson text.
export function readingBlocks(text: string) {
  return text.split(/\n\s*\n/).filter((block) => block.trim());
}

function Emphasis({ text, light }: { text: string; light: boolean }) {
  const prefix = text.match(/^([^\n]{1,75}?(?: - |: ))/);
  return <Text selectable style={[styles.body, light && styles.light]}>
    {prefix ? <><Text style={styles.emphasis}>{prefix[0]}</Text><LessonText text={text.slice(prefix[0].length)} /></> : <LessonText text={text} />}
  </Text>;
}

export function LessonReading({ text, light = false }: { text?: string; light?: boolean }) {
  if (!text) return null;
  return <View style={styles.blocks}>{readingBlocks(text).map((block, index) => {
    const speakers = block.split(/\s*→\s*/);
    if (speakers.length > 2 && speakers.every((speaker) => /\b(?:Prop|Opp)\b/.test(speaker))) {
      return <View key={index} style={styles.timeline}>
        <View style={styles.teamHeadings}>
          <Text style={styles.teamHeading}>Proposition</Text><Ionicons name="mic-outline" size={22} color="#272221" /><Text style={styles.teamHeading}>Opposition</Text>
        </View>
        {speakers.map((speaker, turn) => {
          const prop = /\bProp\b/.test(speaker);
          return <View key={turn} style={styles.turn}>
            <View style={styles.lane}>{prop && <View style={[styles.speaker, styles.prop]}><LessonText style={styles.speakerText} text={speaker} /></View>}</View>
            <View style={styles.spine}>
              <View style={styles.dot}><Text style={styles.turnNumber}>{turn + 1}</Text></View>
              {turn < speakers.length - 1 && <View style={styles.connector} />}
            </View>
            <View style={styles.lane}>{!prop && <View style={[styles.speaker, styles.opp]}><LessonText style={styles.speakerText} text={speaker} /></View>}</View>
          </View>;
        })}
      </View>;
    }
    const numbered = block.match(/^(\d+\.)(\s+)([\s\S]*)$/);
    if (numbered) return <View key={index} style={[styles.step, light && styles.stepLight]}>
      <View style={styles.number}><Text style={styles.numberText}>{numbered[1]}</Text></View>
      <View style={styles.stepBody}><Emphasis text={numbered[3]} light={light} /></View>
    </View>;
    const note = /^Note:/.test(block);
    return <View key={index} style={[styles.paragraph, note && styles.note]}>
      {note && <Ionicons name="bulb-outline" size={23} color={light ? '#272221' : '#272221'} />}
      <View style={styles.stepBody}><Emphasis text={block} light={light} /></View>
    </View>;
  })}</View>;
}

const styles = StyleSheet.create(comicStyles({
  blocks: { gap: 16 },
  paragraph: { flexDirection: 'row', gap: 10 },
  body: { fontFamily: comic.body, fontSize: 21, lineHeight: 30, color: '#3a2b3e' },
  light: { color: '#f9eeee' },
  emphasis: { fontFamily: comic.caption, color: comic.red, fontSize: 23, textTransform: 'uppercase', letterSpacing: 0.3, textDecorationLine: 'underline' },
  note: { borderLeftWidth: 3, borderLeftColor: '#cb8ba6', paddingLeft: 12 },
  step: { flexDirection: 'row', gap: 12, backgroundColor: '#f5dfe3', borderRadius: 16, padding: 14 },
  stepLight: { backgroundColor: '#523149' },
  stepBody: { flex: 1, minWidth: 0 },
  number: { alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: 11, backgroundColor: '#64385c' },
  numberText: { color: '#f9eeee', fontFamily: 'Alata_400Regular', fontSize: 15 },
  timeline: { backgroundColor: '#3a2b3e', borderRadius: 20, padding: 12 },
  teamHeadings: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18 },
  teamHeading: { flex: 1, textAlign: 'center', color: '#f9eeee', fontFamily: 'Alata_400Regular', fontSize: 14 },
  turn: { flexDirection: 'row', minHeight: 66, gap: 8 },
  lane: { flex: 1, justifyContent: 'flex-start', minWidth: 0 },
  speaker: { borderRadius: 13, paddingVertical: 12, paddingHorizontal: 8 },
  prop: { backgroundColor: '#eab8b9' },
  opp: { backgroundColor: '#cb8ba6' },
  speakerText: { textAlign: 'center', fontFamily: 'Alata_400Regular', color: '#3a2b3e', fontSize: 16 },
  spine: { alignItems: 'center', width: 28 },
  dot: { backgroundColor: '#f9eeee', borderRadius: 14, width: 28, height: 28, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  turnNumber: { fontFamily: 'Alata_400Regular', color: '#64385c', fontSize: 13 },
  connector: { width: 2, flex: 1, backgroundColor: '#cb8ba6', marginVertical: 4, minHeight: 20 },
}, 'LessonReading'));
