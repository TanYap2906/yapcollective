// Run: node --env-file=.env scripts/check-speech-api.cjs
// Sends 0.1 seconds of generated silence, never microphone audio or user recordings.
const key = process.env.EXPO_PUBLIC_GOOGLE_SPEECH_API_KEY?.trim();
if (!key) {
  console.error('Missing EXPO_PUBLIC_GOOGLE_SPEECH_API_KEY. Run with --env-file=.env.');
  process.exit(1);
}
(async () => {
  try {
    const response = await fetch('https://speech.googleapis.com/v1/speech:recognize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        config: { encoding: 'LINEAR16', sampleRateHertz: 16000, languageCode: 'en-US' },
        audio: { content: Buffer.alloc(3200).toString('base64') },
      }),
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json();
    console.log(JSON.stringify({
      httpStatus: response.status,
      status: result.error?.status ?? 'OK',
      reasons: result.error?.details?.map(detail => detail.reason).filter(Boolean) ?? [],
      message: result.error?.message?.split(key).join('[REDACTED]'),
      diagnosis: response.ok ? 'Google accepted the speech request. Silence normally returns no transcript.'
        : response.status === 401 || response.status === 403 ? 'Google service/credential access failed independently of the microphone.'
          : 'Google received the diagnostic request; review its error above.',
    }, null, 2));
    process.exitCode = response.ok ? 0 : 1;
  } catch (error) {
    console.error('Could not reach Google Speech-to-Text. Network error:', error.cause?.code ?? error.name);
    process.exitCode = 1;
  }
})();
