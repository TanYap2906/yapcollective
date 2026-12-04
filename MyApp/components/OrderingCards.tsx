import { AnswerIndicator, answerColors } from './AnswerFeedback';
import type { AnswerStatus } from '@/data/quizFeedback';
import { comic, comicStyles } from '@/components/comicTheme';
import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, PanResponder, StyleSheet, Text, View } from 'react-native';
import type { Option } from '@/data/units';
import { LessonText } from './LessonText';

const GAP = 12;
const DEFAULT_HEIGHT = 80;
type Heights = Record<number, number>;

export function moveItem(order: number[], id: number, target: number) {
  if (!order.includes(id)) return [...order];
  const next = order.filter((item) => item !== id);
  next.splice(Math.max(0, Math.min(next.length, target)), 0, id);
  return next;
}

function positions(order: number[], heights: Heights) {
  let top = 0;
  const result: Record<number, number> = {};
  for (const id of order) {
    result[id] = top;
    top += (heights[id] ?? DEFAULT_HEIGHT) + GAP;
  }
  return { tops: result, height: Math.max(0, top - GAP) };
}

export function draggedOrder(order: number[], heights: Heights, id: number, dy: number) {
  const { tops, height } = positions(order, heights);
  if (!order.includes(id)) return { order: [...order], top: 0 };
  const rowHeight = heights[id] ?? DEFAULT_HEIGHT;
  const top = Math.max(0, Math.min(height - rowHeight, tops[id] + dy));
  const remaining = order.filter((item) => item !== id);
  const compact = positions(remaining, heights);
  const slots = [...remaining.map((item) => compact.tops[item]), remaining.length ? compact.height + GAP : 0];
  let target = 0;
  while (target < slots.length - 1 && top > (slots[target] + slots[target + 1]) / 2) target++;
  return { order: moveItem(order, id, target), top };
}

export function OrderingCards({ order, options, disabled, results, onChange, onDraggingChange }: {
  order: number[];
  options: Option[];
  disabled: boolean;
  results?: Record<number, AnswerStatus>;
  onChange: (order: number[]) => void;
  onDraggingChange: (dragging: boolean) => void;
}) {
  const [heights, setHeights] = useState<Heights>({});
  const [drag, setDrag] = useState<{ id: number; dy: number } | null>(null);
  const layout = positions(order, heights);
  const preview = drag ? draggedOrder(order, heights, drag.id, drag.dy) : null;
  const previewLayout = preview ? positions(preview.order, heights) : layout;

  const start = useCallback((id: number) => {
    setDrag({ id, dy: 0 });
    onDraggingChange(true);
  }, [onDraggingChange]);
  const move = useCallback((id: number, dy: number) => setDrag({ id, dy }), []);
  const end = useCallback((id: number, dy: number, cancelled: boolean) => {
    setDrag(null);
    onDraggingChange(false);
    if (cancelled || disabled) return;
    const next = draggedOrder(order, heights, id, dy).order;
    if (next.some((item, index) => item !== order[index])) onChange(next);
    AccessibilityInfo.announceForAccessibility(`Moved to position ${next.indexOf(id) + 1} of ${next.length}.`);
  }, [disabled, heights, onChange, onDraggingChange, order]);
  const measure = useCallback((id: number, height: number) => {
    setHeights((prior) => prior[id] === height ? prior : { ...prior, [id]: height });
  }, []);

  return <View style={[styles.list, { height: layout.height }]}>
    {drag && <View pointerEvents="none" style={[styles.placeholder, { top: previewLayout.tops[drag.id], height: heights[drag.id] ?? DEFAULT_HEIGHT }]} />}
    {order.map((id) => <OrderingCard key={id} id={id}
      text={options.find((option) => option['option number'] === id)?.['option text'] ?? ''}
      rank={(preview?.order ?? order).indexOf(id) + 1} total={order.length}
      top={drag?.id === id ? preview!.top : previewLayout.tops[id]}
      dragging={drag?.id === id} disabled={disabled} result={results?.[id]}
      onStart={start} onMove={move} onEnd={end} onMeasure={measure}
      onAdjust={(offset) => {
        const from = order.indexOf(id);
        const target = Math.max(0, Math.min(order.length - 1, from + offset));
        if (!disabled && target !== from) {
          onChange(moveItem(order, id, target));
          AccessibilityInfo.announceForAccessibility(`Moved to position ${target + 1} of ${order.length}.`);
        }
      }} />)}
  </View>;
}

function OrderingCard({ id, text, rank, total, top, dragging, disabled, result, onStart, onMove, onEnd, onMeasure, onAdjust }: {
  result?: AnswerStatus; id: number; text: string; rank: number; total: number; top: number; dragging: boolean; disabled: boolean;
  onStart: (id: number) => void; onMove: (id: number, dy: number) => void;
  onEnd: (id: number, dy: number, cancelled: boolean) => void;
  onMeasure: (id: number, height: number) => void; onAdjust: (offset: number) => void;
}) {
  const [translation] = useState(() => new Animated.Value(top));
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (active) setReduceMotion(value); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    if (dragging || reduceMotion) { translation.setValue(top); return; }
    const animation = Animated.timing(translation, { toValue: top, duration: 160, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [dragging, reduceMotion, top, translation]);
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !disabled,
    onMoveShouldSetPanResponder: () => !disabled,
    onPanResponderGrant: () => onStart(id),
    onPanResponderMove: (_, gesture) => onMove(id, gesture.dy),
    onPanResponderRelease: (_, gesture) => onEnd(id, gesture.dy, false),
    onPanResponderTerminate: (_, gesture) => onEnd(id, gesture.dy, true),
    onPanResponderTerminationRequest: () => false,
  }), [disabled, id, onStart, onMove, onEnd]);

  return <Animated.View onLayout={(event) => onMeasure(id, event.nativeEvent.layout.height)}
    style={[styles.card, { transform: [{ translateY: translation }], zIndex: dragging ? 2 : 1 }, dragging && styles.lifted, result && answerColors[result]]}>
    <View style={styles.number}><Text style={styles.numberText}>{rank}</Text></View>
    <View style={{ flex: 1 }}><LessonText style={styles.text} text={text} />{result && <AnswerIndicator status={result} label={result === 'correct' ? 'Correct position' : 'Wrong position - move this step'} />}</View>
    <View {...responder.panHandlers} style={styles.handle} accessible accessibilityRole="adjustable"
      accessibilityLabel={`${text}. Position ${rank} of ${total}`}
      accessibilityHint="Drag up or down to reorder. Use accessibility actions to move one position."
      accessibilityState={{ disabled }} accessibilityValue={{ min: 1, max: total, now: rank }}
      accessibilityActions={disabled ? [] : [{ name: 'increment', label: 'Move down' }, { name: 'decrement', label: 'Move up' }]}
      onAccessibilityAction={(event) => { if (!disabled) onAdjust(event.nativeEvent.actionName === 'increment' ? 1 : -1); }}>
      <Ionicons name="reorder-three-outline" size={30} color="#272221" />
    </View>
  </Animated.View>;
}

const styles = StyleSheet.create(comicStyles({
  list: { position: 'relative', marginBottom: 16 },
  card: { position: 'absolute', top: 0, left: 0, right: 0, minHeight: DEFAULT_HEIGHT, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, backgroundColor: '#eab8b9', borderRadius: 18, borderWidth: 2, borderColor: 'transparent' },
  lifted: { backgroundColor: '#f5dfe3', borderColor: '#cb8ba6', elevation: 8, boxShadow: '0 6px 16px rgba(0, 0, 0, 0.2)' },
  placeholder: { position: 'absolute', left: 0, right: 0, borderWidth: 2, borderStyle: 'dashed', borderColor: '#cb8ba6', borderRadius: 18, backgroundColor: '#523149' },
  number: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#64385c' },
  numberText: { color: '#f9eeee', fontFamily: comic.body, fontSize: 15 },
  text: { minWidth: 0, color: '#3a2b3e', fontFamily: comic.body, fontSize: 17, lineHeight: 26 },
  handle: { minHeight: 48, width: 44, justifyContent: 'center', alignItems: 'center', touchAction: 'none' },
  disabled: { opacity: 0.7 },
}, 'OrderingCards'));
