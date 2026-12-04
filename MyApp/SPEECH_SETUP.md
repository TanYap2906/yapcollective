Speech-to-text uses Groq Whisper through `/api/transcribe`, an Expo Router server route.

Local use:

1. Put `GROQ_API_KEY=...` in the ignored `.env` file. Never prefix this key with `EXPO_PUBLIC_`.
2. Restart Expo with `npm start -- --clear` so the server loads the key and API route configuration.
3. Open the app, press Speak, say an argument, then press Stop. The transcript is appended to the selected argument.

In Expo Go, keep the phone and computer on the same Wi-Fi. The native client derives the API URL from Expo's current host (including its port); it uploads the Expo File itself, which SDK 58 requires. If needed, override the backend origin with `EXPO_PUBLIC_SPEECH_SERVER_URL`. This is a public server address, never an API key.

Web uploads WebM, Android uploads AAC/M4A, and iOS uploads WAV. Uploads are limited to 25 MB. The app never receives the Groq credential. The OpenAI judge is unchanged.

Run mocked route checks with `node scripts/check-groq-speech.cjs`.

Production requires hosting the Expo server routes, setting `GROQ_API_KEY` in the host's server environment, and configuring the Expo Router plugin's `origin` to that HTTPS server for native builds. A static-only host cannot execute this endpoint. Before public deployment, add server-side user authentication and persistent per-user limits; the app's current local profile store is not server authentication. No production deployment has been performed.
