import { File } from 'expo-file-system';
import { Platform } from 'react-native';

type GoogleSpeechAlternative = {
  transcript?: string;
};

type GoogleSpeechResult = {
  alternatives?: GoogleSpeechAlternative[];
};

type GoogleSpeechResponse = {
  error?: {
    message?: string;
    status?: string;
    details?: { reason?: string }[];
  };
  results?: GoogleSpeechResult[];
};

const GOOGLE_SPEECH_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_SPEECH_API_KEY;

export function formatSpeechApiError(httpStatus: number, error?: GoogleSpeechResponse['error']) {
  const reason = error?.details?.find((detail) => detail.reason)?.reason;
  const code = [`HTTP ${httpStatus}`, error?.status, reason].filter(Boolean).join(', ');
  if (httpStatus === 401 || httpStatus === 403 || reason === 'API_KEY_INVALID') {
    return `Google Speech-to-Text denied access (${code}). The saved recording was read successfully; this is a Google service or credential issue. Check that Cloud Speech-to-Text is enabled, billing is active, and the speech API key is allowed to use speech.googleapis.com.`;
  }
  const message = error?.message ?? 'Google could not transcribe this recording.';
  const safeMessage = GOOGLE_SPEECH_API_KEY ? message.split(GOOGLE_SPEECH_API_KEY).join('[REDACTED]') : message;
  return `Google Speech-to-Text rejected the request (${code}). ${safeMessage}`;
}

function getRecognitionConfig() {
  if (Platform.OS === 'web') {
    return {
      encoding: 'WEBM_OPUS',
      sampleRateHertz: 48000,
    };
  }

  if (Platform.OS === 'android') {
    return {
      encoding: 'AMR',
      sampleRateHertz: 8000,
    };
  }

  return {
    encoding: 'LINEAR16',
    sampleRateHertz: 16000,
  };
}

export async function transcribeWithGoogleSpeech(recordingUri: string) {
  if (!GOOGLE_SPEECH_API_KEY) {
    throw new Error('Missing EXPO_PUBLIC_GOOGLE_SPEECH_API_KEY in your Expo environment.');
  }

  let audioContent: string;
  try {
    const recordingFile = new File(recordingUri);
    audioContent = await recordingFile.base64();
  } catch {
    throw new Error('Could not read the saved microphone recording. This failed before contacting Google Speech-to-Text.');
  }
  if (!audioContent.trim()) {
    throw new Error('The saved recording is empty. No audio was sent to Google Speech-to-Text. Please record again.');
  }

  const response = await fetch(
    `https://speech.googleapis.com/v1/speech:recognize?key=${GOOGLE_SPEECH_API_KEY}`,
    {
      body: JSON.stringify({
        audio: {
          content: audioContent,
        },
        config: {
          ...getRecognitionConfig(),
          languageCode: 'en-US',
          enableAutomaticPunctuation: true,
          model: 'latest_long',
        },
      }),
      headers: {
        'Content-Type': 'application/json',
      },
      method: 'POST',
    }
  );

  const result = (await response.json()) as GoogleSpeechResponse;

  if (!response.ok) {
    throw new Error(formatSpeechApiError(response.status, result.error));
  }

  const transcript = result.results
    ?.map((speechResult) => speechResult.alternatives?.[0]?.transcript)
    .filter(Boolean)
    .join(' ')
    .trim();

  if (!transcript) {
    throw new Error('Google did not return any transcript text.');
  }

  return transcript;
}
