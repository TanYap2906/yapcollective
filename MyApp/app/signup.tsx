import { ComicBackdrop, ComicHeading } from '@/components/Comic';
import { comic, comicStyles } from '@/components/comicTheme';
import React, { useState } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ScrollView,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { accountErrorMessage, registerUser } from '@/storage/database';
import { ComicFooter } from '@/components/ComicFooter';
import { PasswordInput } from '@/components/PasswordInput';
import { RememberLogin, useRememberLogin } from '@/components/RememberLogin';

export default function SignupScreen() {
  const router = useRouter();

  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [remember, setRemember] = useRememberLogin();

  const handleSignup = async (): Promise<void> => {
    if (!name || !email || !password || !confirmPassword) {
      Alert.alert('Error', 'Please fill out all fields.');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match.');
      return;
    }
    if (password.length < 6) { Alert.alert('Password too short', 'Please use at least 6 characters.'); return; }

    setLoading(true);

    try {
      await registerUser(name, email, password, remember);

      Alert.alert('Success', 'Account created. Welcome to Yap Collective.');
      router.replace('/home');

    } catch (error) {
      Alert.alert('Signup Error', accountErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}><ComicBackdrop />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <ComicHeading style={styles.heading}>Create Account</ComicHeading>

        <View style={styles.card}>
          <TextInput
            style={styles.input}
            placeholder="Full Name"
            placeholderTextColor="#272221"
            value={name}
            onChangeText={setName}
            editable={!loading}
          />
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#272221"
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            editable={!loading}
          />
          <PasswordInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#272221"
            textContentType="newPassword"
            value={password}
            onChangeText={setPassword}
            editable={!loading}
          />
          <PasswordInput
            style={styles.input}
            placeholder="Confirm Password"
            placeholderTextColor="#272221"
            textContentType="newPassword"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            editable={!loading}
          />

          <RememberLogin checked={remember} onChange={setRemember} disabled={loading} />
          <TouchableOpacity
            style={[styles.signupButton, loading && { opacity: 0.7 }]}
            onPress={handleSignup}
            disabled={loading}
          >
            <Text style={styles.signupButtonText}>
              {loading ? 'Creating Account...' : 'Create Account'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.loginRow}>
          <ComicFooter style={{ marginTop: 0, marginBottom: 0 }}>Already have an account?</ComicFooter>
          <TouchableOpacity accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => router.dismissTo('/login')} disabled={loading}>
            <ComicFooter style={{ marginTop: 0, marginBottom: 0, color: comic.yellow, textDecorationLine: 'underline' }}>Log in</ComicFooter>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create(comicStyles({
  container: { flex: 1, backgroundColor: '#3a2b3e' },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 40 },
  heading: { fontSize: 34, fontFamily: 'Alata_400Regular', color: '#f9eeee', textAlign: 'center', marginBottom: 10 },
  subheading: { fontSize: 16, fontFamily: 'Alata_400Regular', color: '#eab8b9', textAlign: 'center', marginBottom: 32 },
  card: { backgroundColor: '#cb8ba6', borderRadius: 28, padding: 22 },
  input: { backgroundColor: '#eab8b9', height: 56, borderRadius: 18, paddingHorizontal: 18, marginBottom: 14, color: '#3a2b3e', fontSize: 16, fontFamily: 'Alata_400Regular' },
  signupButton: { backgroundColor: '#3a2b3e', height: 56, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  signupButtonText: { color: '#f9eeee', fontSize: 18, fontFamily: 'Alata_400Regular' },
  loginRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 6, rowGap: 4, marginTop: 28 },
  loginText: { color: '#eab8b9', fontSize: 15, fontFamily: 'Alata_400Regular' },
  loginLink: { color: '#f9eeee', fontSize: 15, fontFamily: 'Alata_400Regular' },
}, 'signup'));
