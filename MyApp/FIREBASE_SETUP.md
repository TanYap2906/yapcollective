# Firebase content setup

The app now loads lessons, GK (articles, reading links and quizzes), and practice motions through the Expo API. Existing content and progress IDs are preserved. Without Firebase configuration the API serves the bundled JSON. The app keeps a validated offline copy and checks for updates on launch and when returning to the foreground (30-second minimum interval).

## 1. Create the Firebase project

1. Open https://console.firebase.google.com/ and create a project.
2. In Build → Firestore Database, create a Cloud Firestore **Standard** database with ID `(default)`. Select a region close to your audience, for example Singapore if available. Start in production mode.
3. Copy the contents of `firestore.rules` into Firestore → Rules and publish them. These deny direct client access; content is read and published through the server using Firebase Admin.
4. In Project settings → Service accounts, generate a private key for your server. Save the downloaded file **outside this repository**. Never put it in assets or upload it to GitHub.

## 2. Configure the local Expo server

Add these to `.env`:

```dotenv
FIREBASE_PROJECT_ID=your-project-id
GOOGLE_APPLICATION_CREDENTIALS=C:/path/outside/project/firebase-admin.json
CONTENT_ADMIN_TOKEN=your-long-random-publisher-token
```

Generate a token with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

All three settings are server-only; do not use the `EXPO_PUBLIC_` prefix. The Groq configuration is unchanged.

Restart the server:

```powershell
npm start -- --clear
```

## 3. Upload existing content once

In a second terminal, from the project folder:

```powershell
node --env-file=.env scripts/publish-content.cjs --initial
```

If Expo is using a different port, set `CONTENT_API_URL=http://localhost:PORT` in `.env` before running the script. Initial uploads initialize the three collections separately; the full catalog becomes available after all three finish. No Firebase data is uploaded automatically by opening the app.

| Firestore collection | Document ID | Stored content |
| --- | --- | --- |
| `units` | Unit ID | Unit metadata and ordered lesson IDs |
| `lessons` | Lesson ID | Lesson metadata and all pages/quizzes, plus unit ID |
| `gkTopics` | Topic ID | Title, article blocks, reading links, quiz questions/answers, quiz reward |
| `practiceMotions` | Motion ID | Motion title, info slide, featured flag |
| `contentMeta` | `lessons`, `gk`, `motions` | Publication revision and timestamp |

These are separate collections in one Firestore database, rather than separate Firebase projects/databases.

## 4. Edit and publish

Edit the JSON source files, then publish only the changed section:

```powershell
node --env-file=.env scripts/publish-content.cjs lessons
node --env-file=.env scripts/publish-content.cjs gk
node --env-file=.env scripts/publish-content.cjs motions
```

An optional JSON filename after the kind uploads that file instead. Each update replaces that entire collection: omitted records are removed, and nested lesson documents are synchronized. Keep existing unit, lesson, page, topic and motion IDs stable so progress, drafts and rewards remain connected. Give a new GK quiz a new `quiz.id` if it should earn a new reward. Set `featured: true` on at most one GK topic and one motion to choose the home cards. The existing placeholder GK/motion text is preserved; edit it in JSON to supply real material.

## API

| Method | URL | Result |
| --- | --- | --- |
| GET | `/api/data.json` | Original `data/data.json` lesson shape |
| GET | `/api/content` | Combined catalog with `schemaVersion: 1` |
| GET | `/api/content/lessons` | Units with their nested lessons |
| GET | `/api/content/gk` | GK topics including quizzes |
| GET | `/api/content/motions` | Practice motions |
| PUT | `/api/content/{kind}` | Validate and atomically publish one full section |

Reads support `ETag` / `If-None-Match` and return 304 for unchanged content. PUT requires `Authorization: Bearer CONTENT_ADMIN_TOKEN` and `If-Match` with the current ETag. Initial publication uses `If-Match: *`. Revision conflicts return 412. Invalid payloads return 400. Missing publisher credentials return 401. Bundled fallback is used only when Firebase is unconfigured; cloud failures return 503 instead of silently publishing or reverting cloud content.

Native Expo Go uses the development server's host and port. For installed builds set `EXPO_PUBLIC_API_URL` to your hosted HTTPS backend. Web requests stay on the same origin. A static-only website host cannot execute these routes: deploy the generated Expo server and configure the same server-only environment variables there. Managed hosts can instead use a single `FIREBASE_SERVICE_ACCOUNT_JSON` secret, or application-default credentials with `FIREBASE_PROJECT_ID`.

## Scope and limits

Firebase Authentication now handles email/password accounts. Authenticated Expo API routes store private profiles, progress and practice submissions in Firestore under users/{Firebase UID}; sanitized leaderboard entries live in leaderboard/{Firebase UID}. All direct Firestore client access remains denied by the existing rules. XP, prerequisite checks and AI judging run on the server. Sign-in session tokens still persist locally through the Firebase SDK; application passwords are never saved in cloud profile documents.

Existing local accounts migrate on their first successful sign-in, including XP, photos, lesson records and practice submissions. This requires the temporary server setting ALLOW_LEGACY_ACCOUNT_MIGRATION=true. Because old local XP cannot be independently verified, enable that window only while migrating your trusted existing testers, then disable it. Imports are atomic and idempotent per old account ID. Cloud data wins on conflicts, completed-page sets merge, and XP uses the higher saved total. Local data and plaintext passwords are removed only after cloud acknowledgement. Failed imports retain local data for retry.

Before sign-in can work, enable Email/Password in Firebase Authentication and register a Firebase Web app to obtain EXPO_PUBLIC_FIREBASE_API_KEY and EXPO_PUBLIC_FIREBASE_PROJECT_ID (optional EXPO_PUBLIC_FIREBASE_APP_ID). These public identifiers must belong to the same project as the server service account. Restart Expo after configuration. The profile API requires Firebase ID tokens; the content publisher token does not grant account access. Small profile photos are stored as bounded JPEG thumbnails with the private profile; no Cloud Storage bucket is required.

The OpenAI judge now runs only on the server. Configure OPENAI_API_KEY and OPENAI_MODEL there; the previous EXPO_PUBLIC_OPENAI_API_KEY is accepted server-side only as a transition fallback. Remove the public key variable after moving its value. Production account access requires the hosted HTTPS Expo backend, as with content and speech.

Public content is cached for 30 seconds per server process and on-device. Each publication is atomic within one section, limited to 450 document writes and a conservative 900 KB per item. This prevents partial publication and document-size failures for the current catalog; very large future catalogs should use paginated reads and versioned releases. Publishing credentials must stay in your admin tool/server, never the app. No cloud resources or production deployment were created by this change.
