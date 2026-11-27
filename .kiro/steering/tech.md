# Tech stack

## Core
- **Vite**: build tool and dev server.
- **React 19**: UI framework; hooks and functional components only.
- **TypeScript strict**: `strict: true` in tsconfig; no `any`, no implicit returns, explicit return types on all exported functions.
- **Tailwind v4**: utility-first styling; CSS variables for board theme tokens (dark wood, brass, ember glow).

## Vision
- **`@mediapipe/tasks-vision` FaceLandmarker**: runs on the main thread with the GPU delegate.
  - `runningMode: "VIDEO"` with a `requestAnimationFrame` loop.
  - Head yaw and pitch from `facialTransformationMatrixes` (4x4 matrix, `outputFacialTransformationMatrixes: true`).
  - Blink from blendshapes `eyeBlinkLeft` and `eyeBlinkRight` (`outputFaceBlendshapes: true`).
  - Only the on screen preview is mirrored (CSS). The tracker reads raw video and MediaPipe labels eyes from the subject's point of view, so `eyeBlinkLeft` and `eyeBlinkRight` are used as they are.
  - A Web Worker is a later optimisation, considered only if the debug overlay shows sustained fps below 24.
  - Video never leaves the device; no frames are uploaded.

## Speech
- **Web Speech API `SpeechRecognition`**: transcribes the conversation partner (English and Hindi). Recognition pauses while `SpeechSynthesis` is speaking to prevent echo.
- **Web Speech API `SpeechSynthesis`**: speaks the chosen reply aloud.

## Suggestions
- **Gemini (free tier)**: called through a single serverless function (`api/suggest.ts`); the API key is never in the browser bundle.
- **Offline phrase bank**: IndexedDB; always populated; sole source when Gemini is unavailable.
- Speaker profile stored in IndexedDB (name, family names, usual phrases).

## Testing
- **Vitest**: unit and component tests, co-located as `*.test.ts` next to the source file.
- **Playwright**: end-to-end tests in `tests/e2e/`; a recorded face video is injected as fake camera input so tests run headlessly without a real webcam.

## Deployment
- **Vercel**: static Vite build plus one serverless function at `api/suggest.ts`. No other hosts.
