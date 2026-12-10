import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getAuth, initializeAuth, type Auth, type Persistence } from 'firebase/auth';
import { Platform } from 'react-native';

let auth: Auth | undefined;
const LOGIN_PREFERENCE = 'keepSignedIn.v1';
export async function readLoginPreference(): Promise<boolean> {
  try { return (await AsyncStorage.getItem(LOGIN_PREFERENCE)) !== 'false'; }
  catch { return true; }
}
export async function configureLoginPersistence(keepSignedIn: boolean): Promise<void> {
  const instance = firebaseAuth();
  await instance.authStateReady();
  const native = FirebaseAuth as unknown as { getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence };
  const persistence = !keepSignedIn ? FirebaseAuth.inMemoryPersistence
    : Platform.OS === 'web' ? FirebaseAuth.browserLocalPersistence : native.getReactNativePersistence(AsyncStorage);
  await FirebaseAuth.setPersistence(instance, persistence);
  await AsyncStorage.setItem(LOGIN_PREFERENCE, String(keepSignedIn)).catch(() => undefined);
}
export function firebaseAuth(): Auth {
  if (auth) return auth;
  const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY;
  const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;
  if (!apiKey || !projectId) throw new Error('Firebase sign-in is not configured. Add EXPO_PUBLIC_FIREBASE_API_KEY and EXPO_PUBLIC_FIREBASE_PROJECT_ID to .env, then restart Expo.');
  const app = getApps().find(app => app.name === 'yap-users') ?? initializeApp({
    apiKey, projectId, authDomain: `${projectId}.firebaseapp.com`,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  }, 'yap-users');
  if (Platform.OS === 'web') auth = getAuth(app);
  else {
    // TypeScript resolves web declarations; Metro selects the RN export at runtime.
    const { getReactNativePersistence } = FirebaseAuth as unknown as {
      getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence;
    };
    try { auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) }); }
    catch (error) {
      if ((error as { code?: string }).code !== 'auth/already-initialized') throw error;
      auth = getAuth(app);
    }
  }
  return auth;
}
