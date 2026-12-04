import { File } from 'expo-file-system';
import { apiUrl } from './api';
import { Platform } from 'react-native';
import { firebaseAuth } from './firebase';

export function getSpeechEndpoint(): string { return apiUrl('/api/transcribe'); }

export async function transcribeSpeech(recordingUri: string): Promise<string> {
  const endpoint = getSpeechEndpoint();
  const auth = firebaseAuth();
  await auth.authStateReady();
  if (!auth.currentUser) throw new Error('Please sign in before using speech to text.');
  const token = await auth.currentUser.getIdToken();
  const form = new FormData();
  try {
    if (Platform.OS === 'web') {
      const recording = await fetch(recordingUri);
      if (!recording.ok) throw new Error('Recording unavailable');
      const blob = await recording.blob();
      if (!blob.size) throw new Error('Empty recording');
      form.append('file', blob, 'recording.webm');
    } else {
      const file = new File(recordingUri);
      if (!file.exists || !file.size) throw new Error('Empty recording');
      // SDK 58's multipart encoder reads File.bytes(); URI descriptor objects are unsupported.
      form.append('file', file);
    }
  } catch {
    throw new Error('Could not read the microphone recording, or it was empty. Please record again.');
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form, signal: AbortSignal.timeout(150000),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Network request failed';
    throw new Error(`Could not upload the recording. Check your connection and try again; the server may be waking up. Details: ${detail}`);
  }
  const result = await response.json().catch(() => null) as { text?: string; error?: string } | null;
  if (!response.ok) throw new Error(result?.error ?? 'Speech server unavailable. Restart Expo and try again.');
  if (!result?.text?.trim()) throw new Error('No speech was detected. Please try speaking again.');
  return result.text.trim();
}
