import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { comic } from './comicTheme';
import { LessonText } from './LessonText';

export function QuestionCard({ text, label = 'Question' }: { text?: string; label?: string }) {
  return <View testID="question-card" style={styles.card}>
    <View style={styles.header}>
      <Ionicons name="help-circle-outline" size={23} color={comic.yellow} accessible={false} />
      <Text accessibilityRole="header" style={styles.label}>{label}</Text>
    </View>
    <LessonText selectable text={text} style={styles.question} />
  </View>;
}
const styles = StyleSheet.create({
  card: { borderWidth: 4, borderColor: comic.ink, backgroundColor: comic.yellow, marginBottom: 22, boxShadow: '3px 4px 0px #171710' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: comic.ink, paddingHorizontal: 12, paddingVertical: 8 },
  label: { fontFamily: comic.caption, fontSize: 27, lineHeight: 32, color: comic.yellow, textTransform: 'uppercase', letterSpacing: 0.5 },
  question: { fontFamily: comic.body, color: comic.ink, fontSize: 22, lineHeight: 32, padding: 18 },
});
