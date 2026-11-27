# Project structure

```
planchette/
├── api/
│   └── suggest.ts            # Serverless function: receives transcript + profile, calls Gemini, returns suggestions. Gemini API key lives here only.
│
├── src/
│   ├── app/
│   │   ├── App.tsx           # Root component and route definitions.
│   │   ├── routes.ts         # Route constants.
│   │   └── theme.css         # Tailwind CSS variables for board theme tokens.
│   │
│   ├── onboarding/
│   │   └── Onboarding.tsx    # First-run flow: camera permission, calibration entry point, profile creation.
│   │
│   ├── settings/
│   │   └── Settings.tsx      # Caregiver settings: selection mode, language, voice, profile editing.
│   │
│   ├── input/
│   │   ├── camera.ts         # Camera stream acquisition; initialises FaceLandmarker on the main thread with GPU delegate.
│   │   ├── faceTracking.ts   # Runs the rAF loop; extracts head yaw and pitch from the transformation matrix; swaps or averages eyeBlinkLeft and eyeBlinkRight to correct for mirrored preview; emits normalised pose and blink events.
│   │   ├── pointer.ts        # Smoothing, dead-zone, and range scaling; maps head pose to cursor position.
│   │   ├── gestures.ts       # Dwell timer, long-blink detector, two-step glance mode, emergency gesture.
│   │   └── calibration.ts    # 5-point calibration flow; persists head range and blink threshold to profile.
│   │
│   ├── board/
│   │   ├── tiles.tsx         # Generic selectable tile (supports dwell, blink, keyboard, single switch).
│   │   ├── suggestionTiles.tsx # Four whole-reply suggestion tiles; calls src/suggest; shows loading and offline states.
│   │   ├── history.tsx       # Scrolling conversation history strip shown at the top of the board.
│   │   ├── letterBoard.tsx   # Full alphabet with word-prediction strip.
│   │   └── quickNeeds.tsx    # One-step quick-needs page (pain, water, toilet, etc.).
│   │
│   ├── voice/
│   │   ├── listen.ts         # SpeechRecognition wrapper; emits transcribed partner utterances.
│   │   ├── speak.ts          # SpeechSynthesis wrapper; speaks a string in English or Hindi.
│   │   └── echoGuard.ts      # Pauses recognition while synthesis is speaking; resumes after the utterance ends.
│   │
│   ├── suggest/
│   │   ├── modelClient.ts    # Calls api/suggest; handles timeout and error; returns suggestion strings.
│   │   ├── phraseBank.ts     # IndexedDB phrase bank; seed data, CRUD, fallback ranking.
│   │   └── ranking.ts        # Scores phrases by recency, frequency, and conversation context.
│   │
│   ├── safety/
│   │   └── emergency.ts      # Emergency gesture handler; plays alarm audio; shows full-screen alert; no network dependency.
│   │
│   └── profile/
│       └── profile.ts        # Speaker profile schema and IndexedDB persistence (name, phrases, language, calibration data).
│
├── public/                   # Static assets: board texture, alarm audio, MediaPipe WASM files.
└── tests/
    └── e2e/                  # Playwright tests with fake-camera face video.
```

## Module responsibilities
- **`src/input`**: owns all sensor data. Camera acquisition, face tracking, cursor mapping, gesture recognition, and calibration. Nothing outside this folder touches MediaPipe or the camera stream directly.
- **`src/board`**: UI components for suggestions, history, spelling, and quick needs. Receives cursor position and selection events; never raw sensor data.
- **`src/voice`**: thin wrapper over Web Speech API. All components call `listen`, `speak`, and `echoGuard`; none touch the browser APIs directly.
- **`src/suggest`**: full suggestion pipeline. Network call, offline fallback, ranking. Components receive ranked strings only.
- **`src/safety`**: standalone. No runtime dependency on `src/suggest` or the network.
- **`src/profile`**: single source of truth for all persisted user data. Every other module reads profile data from here.
- **`src/settings`** and **`src/onboarding`**: caregiver-facing flows only; they write to `src/profile`, they do not own data.
- **`api/`**: isolated from `src/`; must not import any front-end code.
- **Unit tests**: co-located as `*.test.ts` next to the source file they cover.
