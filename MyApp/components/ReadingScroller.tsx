import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { comic } from './comicTheme';
import { scrollIndicator } from '../data/scrollIndicator';

export function ReadingScroller({ children, maxHeight, label }: {
  children: React.ReactNode; maxHeight: number; label: string;
}) {
  const [viewport, setViewport] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [offset, setOffset] = useState(0);
  const indicator = scrollIndicator(viewport, contentHeight, offset);
  return <View>
    <View style={styles.viewport}>
      <ScrollView accessibilityLabel={label} nestedScrollEnabled bounces={false}
        style={{ maxHeight }} contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false} scrollEventThrottle={16}
        onLayout={event => setViewport(event.nativeEvent.layout.height)}
        onContentSizeChange={(_width, height) => setContentHeight(height)}
        onScroll={event => setOffset(event.nativeEvent.contentOffset.y)}>
        {children}
      </ScrollView>
      <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[styles.track, !indicator.scrollable && styles.inactiveTrack]}>
        <View testID="reading-scroll-thumb" style={[styles.thumb, { height: indicator.thumbHeight, top: indicator.thumbTop }]} />
      </View>
    </View>
    {indicator.scrollable && <View style={styles.hint}>
      <Ionicons name={indicator.atEnd ? 'arrow-up' : 'arrow-down'} size={15} color={comic.ink} accessible={false} />
      <Text style={styles.hintText}>{indicator.atEnd ? 'Scroll up to read again' : 'Scroll for more'}</Text>
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  viewport: { position: 'relative', overflow: 'hidden' },
  content: { paddingRight: 26 },
  track: { position: 'absolute', right: 1, top: 0, bottom: 0, width: 12, backgroundColor: comic.paper, borderWidth: 2, borderColor: comic.ink },
  inactiveTrack: { opacity: 0.35 },
  thumb: { position: 'absolute', left: -2, width: 12, backgroundColor: comic.yellow, borderColor: comic.ink, borderWidth: 2 },
  hint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingTop: 8 },
  hintText: { fontFamily: comic.body, fontSize: 13, lineHeight: 19, color: comic.ink },
});
