# Planchette

**A free talking board for people who cannot speak or move.** Small head movements and blinks become whole sentences, spoken aloud. It runs in the browser on any laptop webcam. Video never leaves the device.

The 1890 talking board spelled out messages with an unseen hand moving a little pointer called a planchette. Here the hand is real, and the pointer is the speaker's head.

## Why

- Eye gaze communication devices cost Rs 25,000 to Rs 2,00,000+ in India ($2k to $15k+ in the US). Most families never get one.
- Typing letter by letter with eye gaze runs at 8 to 10 words a minute. A conversation moves at about 150.
- Suggesting whole replies from the conversation made an eye gaze user with ALS 61% faster (Google SpeakFaster, Nature Communications), and one turn of conversation context more than doubles prediction accuracy (NAACL 2022).

Planchette brings that idea to hardware people already own.

## What it does

| | |
|---|---|
| **Point** | Head pose from MediaPipe Face Landmarker, smoothed with a One Euro filter and a small dead band, mapped through a 30 second, 5 point calibration |
| **Choose** | Dwell, a deliberate long blink, four corner glance mode, or single switch scanning (space bar). Mouse, keyboard and touch work everywhere too |
| **Listen** | Transcribes the conversation partner (English or Hindi), or they can type |
| **Suggest** | Four replies in the speaker's own voice. Offline phrase bank first, so the board is never empty; then Gemini replies written from the speaker's profile, if cloud replies are on |
| **Speak** | Speech synthesis in English or Hindi, with an echo guard so Planchette never hears itself |
| **Spell** | A letter board with word prediction that puts the speaker's own names and words first |
| **Help** | "Look up and hold" (or eyes closed) sounds a loud alarm, speaks a call for help, and fills the screen. Works with no network |

### Built for the hard cases

- **Drooping eyelids** (common in ALS): the blink threshold is learned from each person's open eye, so a droopy lid never reads as closed.
- **Falling asleep:** the default emergency gesture is "look up and hold". A sleeping head drops, so closed eyes at night never raise a false alarm.
- **A resting head:** a tile only re-arms after the pointer leaves it, so the board never speaks on its own.
- **Leaving the frame:** the pointer pauses and says so; selection waits until the face has been back and steady.
- **No internet:** offline replies, offline alarm, self hosted model and fonts.
- **Crashes:** an error boundary shows a large restart button instead of a blank screen.

## Privacy

Face tracking runs inside the browser. No video, images or face landmarks are ever uploaded. Only the words of the conversation and the speaker's short profile are sent, and only when "Smart replies" is on. The Gemini key lives only in the serverless function. No accounts, no analytics.

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
```

Smart replies need a free Gemini API key. Copy `.env.example` to `.env` and set `GEMINI_API_KEY`. Without a key the board works fully offline.

Use Chrome or Edge for speech recognition and Hindi voices.

### Tests

```bash
npm test             # unit tests (Vitest)
npm run build        # type check and production build
```

### Deploy

Vercel: import the repo, set `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`, default `gemini-2.5-flash`). The static build and `api/suggest.ts` deploy together.

## How it is put together

```
camera ─► FaceLandmarker (GPU, CPU fallback) ─► head pose + blink scores
        ─► One Euro filter + dead band ─► calibrated cursor
        ─► hit test + sticky hover ─► gesture (dwell / long blink / glance / switch)
        ─► tile selected ─► speak, history, new suggestions
        └► emergency detector ─► alarm (no network needed)

partner speech ─► transcript ─► offline ranking (instant) ─► Gemini replies (if on)
```

| Folder | |
|---|---|
| `src/input` | camera, face tracking, pointer, calibration, gestures, the input engine |
| `src/board` | the board, tiles, planchette cursor, overlays, conversation state |
| `src/suggest` | phrase bank (English and Hindi), ranking, word prediction, model client |
| `src/voice` | speech out and speech in, with the echo guard |
| `src/safety` | emergency gesture and alarm, no network dependency |
| `src/settings`, `src/profile` | caregiver settings and the speaker's details, stored on the device |
| `api/` | the one serverless function |
| `shared/` | the request contract used by both sides |
| `.kiro/` | product, tech and design steering, and the input engine spec |

## Credits

MediaPipe Face Landmarker (Google), Cinzel, Atkinson Hyperlegible (Braille Institute) and Noto Sans Devanagari fonts.

Planchette is a communication aid, not a medical device.

MIT licence.
