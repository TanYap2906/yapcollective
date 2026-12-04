import { File } from 'expo-file-system';
import { apiUrl } from './api';
import { Platform } from 'react-native';

export function getSpeechEndpoint(): string { return apiUrl('/api/transcribe'); }

export async function transcribeSpeech(recordingUri: string): Promise<string> {
  const endpoint = getSpeechEndpoint();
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
      method: 'POST', body: form, signal: AbortSignal.timeout(65000),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Network request failed';
    throw new Error(`Could not upload the recording to ${endpoint}. Keep Expo running and connect your phone to the same Wi-Fi as your computer. Details: ${detail}`);
  }
  const result = await response.json().catch(() => null) as { text?: string; error?: string } | null;
  if (!response.ok) throw new Error(result?.error ?? 'Speech server unavailable. Restart Expo and try again.');
  if (!result?.text?.trim()) throw new Error('No speech was detected. Please try speaking again.');
  return result.text.trim();
}
