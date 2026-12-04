import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { AnswerStatus } from '@/data/quizFeedback';
import { comic } from './comicTheme';

export const answerColors = {
  correct: { borderColor: '#187343', backgroundColor: '#e5f5e5' },
  incorrect: { borderColor: '#b32624', backgroundColor: '#ffe7e2' },
  missed: { borderColor: '#187343', backgroundColor: '#e5f5e5' },
};
export function AnswerIndicator({ status, label }: { status: AnswerStatus; label?: string }) {
  const color = answerColors[status].borderColor;
  return <View style={styles.row}>
    <Ionicons name={status === 'incorrect' ? 'close-circle' : 'checkmark-circle'} size={22} color={color} />
    <Text style={[styles.label, { color }]}>{label ?? (status === 'incorrect' ? 'Incorrect' : status === 'missed' ? 'Correct answer — select this' : 'Correct')}</Text>
  </View>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 8 },
  label: { flex: 1, fontFamily: comic.strong, fontSize: 16, lineHeight: 22 },
});
