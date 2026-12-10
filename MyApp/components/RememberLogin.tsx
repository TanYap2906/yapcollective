import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { readLoginPreference } from '../services/firebase';
import { comic } from './comicTheme';

export function useRememberLogin() {
  const [remember, setRemember] = useState(true);
  const changed = useRef(false);
  useEffect(() => {
    let active = true;
    void readLoginPreference().then(value => { if (active && !changed.current) setRemember(value); });
    return () => { active = false; };
  }, []);
  return [remember, (value: boolean) => { changed.current = true; setRemember(value); }] as const;
}
export function RememberLogin({ checked, onChange, disabled = false }: {
  checked: boolean; onChange: (value: boolean) => void; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="checkbox" accessibilityLabel="Keep me signed in" accessibilityState={{ checked, disabled }} aria-checked={checked}
    disabled={disabled} onPress={() => onChange(!checked)} style={[styles.row, disabled && styles.disabled]}>
    <View style={[styles.checkbox, checked && styles.checked]}>{checked && <Ionicons name="checkmark" size={20} color={comic.ink} />}</View>
    <Text style={styles.label}>Keep me signed in</Text>
  </Pressable>;
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, marginBottom: 8 },
  checkbox: { width: 26, height: 26, borderWidth: 3, borderColor: comic.ink, backgroundColor: comic.white, alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: comic.yellow },
  label: { flex: 1, fontFamily: comic.body, color: comic.ink, fontSize: 17, lineHeight: 24 },
  disabled: { opacity: 0.6 },
});
