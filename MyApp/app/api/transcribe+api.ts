import { verifiedUser, UserDataError } from '../../server/accountRepository';

const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const TYPES = /\.(flac|mp3|mp4|mpeg|mpga|m4a|ogg|wav|webm)$/i;

export async function POST(request: Request) {
  try { await verifiedUser(request); }
  catch (error) {
    return Response.json({ error: error instanceof UserDataError ? error.message : 'Sign-in could not be verified.' },
      { status: error instanceof UserDataError ? error.status : 503, headers: { 'Cache-Control': 'no-store' } });
  }
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key) return Response.json({ error: 'Speech server is missing GROQ_API_KEY. Add it to .env and restart Expo.' }, { status: 503 });
  if (Number(request.headers.get('content-length')) > MAX_AUDIO_BYTES + 65536) {
    return Response.json({ error: 'Recording is too large. Please record a shorter answer (under 25 MB).' }, { status: 413 });
  }
  let form: FormData;
  try {
    // React Native declares a narrower FormData; this route runs in the web server runtime.
    form = await request.formData() as unknown as FormData;
  } catch {
    return Response.json({ error: 'The recording upload could not be read.' }, { status: 400 });
  }
  const file = form.get('file');
  if (!file || typeof file === 'string' || !file.size) {
    return Response.json({ error: 'The uploaded recording is empty. Please record again.' }, { status: 400 });
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return Response.json({ error: 'Recording is too large. Please keep it under 25 MB.' }, { status: 413 });
  }
  if (!TYPES.test(file.name)) {
    return Response.json({ error: 'Unsupported recording format. Please make a new recording.' }, { status: 400 });
  }
  const upload = new FormData();
  upload.append('file', file);
  upload.append('model', 'whisper-large-v3-turbo');
  upload.append('language', 'en');
  upload.append('response_format', 'json');
  upload.append('temperature', '0');
  try {
    const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: upload,
      signal: AbortSignal.timeout(60000),
    });
    if (!response.ok) {
      const error = response.status === 429
        ? 'Groq’s speech allowance is temporarily exhausted. Please try again later.'
        : response.status === 401 || response.status === 403
          ? 'Groq denied access. Check the server’s GROQ_API_KEY and model permissions.'
          : response.status === 400 || response.status === 422
            ? 'Groq could not decode this recording. Please make a new recording.'
            : 'Groq is temporarily unavailable. Please try again.';
      // Do not forward provider response bodies: they can contain sensitive details.
      return Response.json({ error }, { status: response.status === 429 ? 429 : 502 });
    }
    const result = await response.json() as { text?: string };
    if (!result.text?.trim()) return Response.json({ error: 'No speech was detected. Please record again.' }, { status: 422 });
    return Response.json({ text: result.text.trim() }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const failure = error as { name?: string; cause?: { code?: string } };
    console.warn('Speech provider connection failed:', failure.cause?.code ?? failure.name ?? 'Unknown');
    return Response.json({ error: 'The speech service timed out or could not be reached. Please try again.' }, { status: 504 });
  }
}

