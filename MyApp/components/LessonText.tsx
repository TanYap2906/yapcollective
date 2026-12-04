import React from 'react';
import { StyleSheet, Text, type TextProps } from 'react-native';
import { lessonKeywordSegments } from '../data/lessonKeywords';

export function LessonText({ text, ...props }: TextProps & { text?: string }) {
  return <Text {...props}>{lessonKeywordSegments(text ?? '').map((segment, index) => segment.emphasized
    ? <Text key={index} testID="lesson-keyword" style={styles.keyword}>{segment.text}</Text>
    : segment.text)}</Text>;
}
const styles = StyleSheet.create({
  // Inherit the surrounding lesson font; underline without switching typefaces.
  keyword: { textDecorationLine: 'underline', textDecorationStyle: 'solid' },
});
