import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { comic } from './comicTheme';

export function PasswordInput({ style, editable = true, accessibilityLabel, placeholder = 'Password', ...props }: TextInputProps) {
  const [visible, setVisible] = useState(false);
  const { marginBottom, ...fieldStyle } = StyleSheet.flatten(style) ?? {};
  const label = accessibilityLabel ?? placeholder;
  return <View style={{ position: 'relative', marginBottom }}>
    <TextInput {...props} style={[fieldStyle, { paddingRight: 58 }]} editable={editable}
      placeholder={placeholder} accessibilityLabel={label} autoCapitalize="none"
      autoCorrect={false} spellCheck={false} secureTextEntry={!visible} />
    <Pressable onPress={() => setVisible(value => !value)} disabled={!editable}
      accessibilityRole="button" accessibilityLabel={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
      accessibilityState={{ disabled: !editable }} style={({ pressed }) => [styles.toggle, pressed && { opacity: 0.6 }]}>
      <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={23} color={comic.ink} accessible={false} />
    </Pressable>
  </View>;
}
const styles = StyleSheet.create({
  toggle: { position: 'absolute', right: 4, top: 0, bottom: 0, width: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
