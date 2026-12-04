import React from 'react';
import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';
import { ComicHeading } from './Comic';
import { comic } from './comicTheme';

export function ComicFooter({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <ComicHeading outline="strong" style={[styles.text, style]}>{children}</ComicHeading>;
}
const styles = StyleSheet.create({
  text: { color: comic.white, fontFamily: comic.body, fontSize: 18, lineHeight: 29, marginTop: 24, marginBottom: 12, textAlign: 'center' },
});
