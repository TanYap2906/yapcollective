import Constants from 'expo-constants';
import { Platform } from 'react-native';

export function apiUrl(path: string): string {
  if (Platform.OS === 'web') return path;
  const configured = process.env.EXPO_PUBLIC_API_URL || process.env.EXPO_PUBLIC_SPEECH_SERVER_URL || Constants.expoConfig?.extra?.router?.origin;
  const origin = configured || (__DEV__ ? Constants.expoConfig?.hostUri : undefined);
  if (!origin) throw new Error('No API server configured. Open the Expo QR code or set EXPO_PUBLIC_API_URL for an installed build.');
  const address = origin.replace(/^exp:\/\//, 'http://').replace(/^exps:\/\//, 'https://');
  const scheme = /(?:\.exp\.direct|\.ngrok[^/]*)(?::\d+)?(?:\/|$)/.test(address) ? 'https://' : 'http://';
  const url = new URL(path, /^[a-z]+:\/\//i.test(address) ? address : `${scheme}${address}`);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('The API server address must start with http:// or https://.');
  return url.href;
}
