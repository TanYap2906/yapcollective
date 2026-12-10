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
import { accountErrorMessage, signInUser } from '@/storage/database';
import { ComicFooter } from '@/components/ComicFooter';
import { PasswordInput } from '@/components/PasswordInput';
import { RememberLogin, useRememberLogin } from '@/components/RememberLogin';

export default function LoginScreen() {
  const router = useRouter();

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [remember, setRemember] = useRememberLogin();
  const [upgradeRequired, setUpgradeRequired] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const handleLogin = async (): Promise<void> => {
    if (!email || !password) {
      Alert.alert('Error', 'Please enter both email and password.');
      return;
    }

    if (upgradeRequired && (newPassword.length < 6 || newPassword !== confirmNewPassword)) {
      Alert.alert('Choose a new password', 'Use at least 6 characters and enter the same new password twice.'); return;
    }
    setLoading(true);

    try {
      await signInUser(email, password, upgradeRequired ? newPassword : undefined, remember);
      router.replace('/home');
    } catch (error) {
      if ((error as { code?: string }).code === 'migration/new-password') setUpgradeRequired(true);
      Alert.alert('Sign-in', accountErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}><ComicBackdrop />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ComicHeading style={styles.heading}>Welcome Back</ComicHeading>

        <View style={styles.card}>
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
            value={password}
            onChangeText={setPassword}
            editable={!loading}
          />

          {upgradeRequired && <>
            <Text style={{ marginBottom: 12, fontFamily: comic.body, color: comic.ink, lineHeight: 22 }}>Keep your saved account and choose a stronger password.</Text>
            <PasswordInput style={styles.input} placeholder="New password (at least 6 characters)" textContentType="newPassword" value={newPassword} onChangeText={setNewPassword} editable={!loading} />
            <PasswordInput style={styles.input} placeholder="Confirm new password" textContentType="newPassword" value={confirmNewPassword} onChangeText={setConfirmNewPassword} editable={!loading} />
          </>}
          <RememberLogin checked={remember} onChange={setRemember} disabled={loading} />
          <TouchableOpacity
            style={[styles.loginButton, loading && { opacity: 0.7 }]}
            onPress={handleLogin}
            disabled={loading}
          >
            <Text style={styles.loginButtonText}>
              {loading ? 'Logging in...' : 'Login'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.signupRow}>
          <ComicFooter style={{ marginTop: 0, marginBottom: 0 }}>Do not have an account?</ComicFooter>
          <TouchableOpacity accessibilityRole="link" style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => router.push('/signup')} disabled={loading}>
            <ComicFooter style={{ marginTop: 0, marginBottom: 0, color: comic.yellow, textDecorationLine: 'underline' }}>Sign Up</ComicFooter>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create(comicStyles({
  container: { flex: 1, backgroundColor: '#3a2b3e' },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 28 },
  heading: { fontSize: 34, fontFamily: 'Alata_400Regular', color: '#f9eeee', textAlign: 'center', marginBottom: 10 },
  subheading: { fontSize: 16, fontFamily: 'Alata_400Regular', color: '#eab8b9', textAlign: 'center', marginBottom: 32 },
  card: { backgroundColor: '#cb8ba6', borderRadius: 28, padding: 22 },
  input: { backgroundColor: '#eab8b9', height: 56, borderRadius: 18, paddingHorizontal: 18, marginBottom: 14, color: '#3a2b3e', fontSize: 16, fontFamily: 'Alata_400Regular' },
  loginButton: { backgroundColor: '#3a2b3e', height: 56, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  loginButtonText: { color: '#f9eeee', fontSize: 18, fontFamily: 'Alata_400Regular' },
  signupRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 6, rowGap: 4, marginTop: 28 },
  signupText: { color: '#eab8b9', fontSize: 15, fontFamily: 'Alata_400Regular' },
  signupLink: { color: '#f9eeee', fontSize: 15, fontFamily: 'Alata_400Regular' },
}, 'login'));
