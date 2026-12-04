# Project structure

This file lists only files that exist today. The "Keep structure in sync" hook updates it when files under `src/` are created or deleted.

```
planchette/
├── api/
│   ├── suggest.ts              # Vercel function. Validates the request, calls Gemini, returns four short replies. Holds the API key and a per-IP rate limit.
│   └── suggest.test.ts
│
├── shared/
│   └── suggestSchema.ts        # Request/response contract for api/suggest, shared by browser and server. Text only, no DOM, no Node APIs.
│
├── src/
│   ├── main.tsx                # Mounts <App/> inside the ErrorBoundary.
│   ├── app/
│   │   ├── App.tsx             # Screen flow: landing, camera, loading, calibrate, board. Density gate, full screen on start, retry after a model error. Wires engine, settings panel, overlays.
│   │   ├── Landing.tsx         # First screen: one Start button, roles, privacy line, talking dial. Figures only from landingFacts.ts, each with a source link. How it works, Private by design.
│   │   ├── landingFacts.ts     # The landing figures with their source label and URL. shownFacts drops any entry without a source.
│   │   ├── ErrorBoundary.tsx   # Crash screen (R18.1): the three texts, a warning icon and a 160 px Restart the board button.
│   │   ├── routes.ts           # Route constants. Currently unused (App switches screens with state).
│   │   ├── theme.css           # Tailwind v4 import, colour tokens, type scale, wood surface, tiles, motion and the one reduced motion block.
│   │   ├── contrast.ts         # WCAG contrast helpers: hexToRgb, blend, contrastRatio. Pure.
│   │   ├── density.ts          # densityFor(width, height), useDensity, CSS variables for pad, gap, strip, history and rail sizes.
│   │   ├── fullscreen.ts       # Best effort full screen request, toggle and hook. Never throws.
│   │   ├── WindowTooSmall.tsx  # Screen shown instead of the board when the window is under the supported minimum.
│   │   ├── useFocusTrap.ts     # Keeps focus in a dialog, returns it to the opener, Escape closes.
│   │   ├── App.flow.test.tsx   # The screen flow with a fake engine and a stub landing page.
│   │   └── *.test.ts(x)        # contrast, theme (token and 50 contrast rows), noOpacityText, fonts, assets (dist), motion, density, fullscreen, WindowTooSmall, Landing, ErrorBoundary.
│   │
│   ├── onboarding/
│   │   ├── CameraPermission.tsx # Pre-prompt and friendly camera errors with retry.
│   │   └── CalibrationFlow.tsx  # Positioning preview and hints, 5-dot calibration, summary with accept or redo.
│   │
│   ├── settings/
│   │   ├── SettingsPanel.tsx   # Full screen settings dialog (design.md 5.11): sticky header, six sections plus Leave, 64 px text fields, storage blocked notice, focus trap, Escape, focus return.
│   │   ├── controls.tsx        # Shared controls: ChoiceGroup, ChoiceCard, SwitchRow, StepSlider, StepPicker, SectionHeader. Each at least 120 px in its smaller dimension (text fields excepted, R16.6).
│   │   ├── store.ts            # Hooks over the profile for settings and speaker details (useSettings, useSpeaker, updateSettings, updateSpeaker). Saves nothing itself.
│   │   ├── useListDraft.ts     # Text field state for a saved list: keeps a trailing comma while typing, saves the parsed list after a pause or on blur.
│   │   ├── SettingsPanel.languages.test.tsx # A fake, invalid pack mocked into the registry is never offered as a language choice (language-packs R3.2).
│   │   └── *.test.tsx          # controls, store, useListDraft, SettingsPanel, SettingsPanel speaker fields.
│   │
│   ├── input/
│   │   ├── camera.ts               # getUserMedia and CameraError classification.
│   │   ├── faceLandmarkerEngine.ts # FaceLandmarker init (GPU, CPU fallback) and the rAF detection loop. Pauses when the tab is hidden.
│   │   ├── faceTracking.ts         # Result to RawInputFrame: yaw and pitch from the matrix, blink scores as labelled, face lost flag.
│   │   ├── pointer.ts              # One Euro filter, dead band, calibrated pose to cursor mapping, PointerEngine.
│   │   ├── gestures.ts             # SelectionGesture interface and the dwell, long blink, glance and switch gestures. Sticky hover.
│   │   ├── calibration.ts          # Pure calibration logic: dot poses, blink observer, thresholds, usability checks, positioning hints.
│   │   ├── inputEngine.ts          # The singleton engine store: camera or mouse source, hit testing, gestures, face lost handling, switch scanning, emergency detector.
│   │   ├── useEngine.ts            # React hook over the engine snapshot.
│   │   ├── brightness.ts           # Picture brightness for the calibration hint: measureBrightness and a sampler that runs only while subscribed.
│   │   ├── calibrationSource.ts    # What calibration may ask the engine for: pose, blinks, positioning hint, live preview. No camera pixels leave src/input.
│   │   ├── debugSnapshot.ts        # Display ready debug numbers from the engine frame, and the sustained low fps tracker.
│   │   ├── useDebug.ts             # useDebugSnapshot(enabled): subscribes only while the debug setting is on.
│   │   └── *.test.ts(x)            # brightness, calibration, calibrationSource, camera, debugSnapshot, faceLandmarkerEngine, faceTracking, gestures, inputEngine.preview, inputEngine.overlay, pointer, useDebug.
│   │
│   ├── board/
│   │   ├── Board.tsx           # The talking board: strip, page, history and rail by density. Glance and letter board variants. Owns page, typed dialog, spelled message, announcements.
│   │   ├── Strip.tsx           # "They said" strip: partner words, interim text, reply source chip, thinking text, speaking sentence, mic error. Holds the caregiver tiles in glance mode.
│   │   ├── Rail.tsx            # The ten tile rail: page tiles, Say again or Stop, Call for help, and the five caregiver tiles (CaregiverTiles).
│   │   ├── HistoryStrip.tsx    # Last three turns (two in compact), "You" and "They", one line each.
│   │   ├── Replies.tsx         # Four reply tiles in a 2 by 2 grid, source notes, thinking ribbon.
│   │   ├── Needs.tsx           # Nine quick need tiles with icon and word. The sentence is spoken.
│   │   ├── Spell.tsx           # Letter board: message bar, predictions, keys, symbols page. Full window.
│   │   ├── spellLayout.ts      # Pure key grid: 10 x 4 wide, 7 x 5 narrow, plus the symbol keys.
│   │   ├── spellText.ts        # Pure message edits for the letter keys.
│   │   ├── Glance.tsx          # Glance mode: four large targets, paging, resting area.
│   │   ├── TypeDialog.tsx      # Caregiver dialog to type what the partner said.
│   │   ├── Tile.tsx            # Selectable tile: tones plaque, brass, lit, danger; states hovered, scanned, chosen, current, disabled; 120 px minimum; mouse, keyboard and engine selection.
│   │   ├── icons.tsx           # 25 decorative line icons (Icon component, aria-hidden).
│   │   ├── PlanchetteCursor.tsx # Glowing cursor moved by a transform every frame, with selection and emergency rings.
│   │   ├── PlanchetteGlyph.tsx # The planchette's drawing (body, lens, selection ring) as a pure component, with no position, size or engine of its own. Used by PlanchetteCursor and the landing page's talking dial, so both show the same look.
│   │   ├── PlanchetteGlyph.test.tsx # Decorative markup, ring visibility and offset from progress, paused bars, unique gradient ids per instance.
│   │   ├── FaceLostBanner.tsx  # Banner when the face is lost or the camera stopped.
│   │   ├── DebugOverlay.tsx    # Tuning readout. Renders only while the debug setting is on, from the snapshot src/input exports.
│   │   ├── EmergencyOverlay.tsx # Full screen alert (design.md 5.12): 160 px stop button, alarm pulse, focus trap, alertdialog roles, call for help spoken at once and every 6 s. No data-tile-id on the stop button, so the head cursor cannot dismiss it.
│   │   ├── replyFont.ts        # Font step for long replies.
│   │   ├── replySource.ts      # Which chip explains the replies: smart, switch off, no network, unavailable.
│   │   ├── useConversation.ts  # Conversation state: partner speech, offline then AI suggestions, held swaps, speaking and failure, history, phrase usage.
│   │   ├── useOnline.ts        # navigator.onLine as a hook.
│   │   └── *.test.ts(x)        # Board, Strip, Strip.errors, Rail, HistoryStrip, Replies, Needs, Spell, spellLayout, spellText, Glance, TypeDialog, Tile, icons, PlanchetteCursor, FaceLostBanner, DebugOverlay, EmergencyOverlay, replyFont, replySource, useConversation (and usage).
│   │
│   │
│   ├── voice/
│   │   ├── listen.ts           # SpeechRecognition wrapper with auto restart. Includes the echo guard: pauses while speaking.
│   │   ├── speak.ts            # speechSynthesis wrapper (English, Hindi), voice picking, speaking state for the echo guard. Resolves how a sentence ended.
│   │   └── speak.test.ts
│   │
│   ├── suggest/
│   │   ├── modelClient.ts      # The only browser network call: POST to api/suggest with timeout, returns null on any failure.
│   │   ├── phrases.ts          # Offline phrase bank. PHRASE_IDS and PhraseId are the one source of the id list; phraseText is the one non-circular reader of phrase.en / phrase.hi that the language packs build from. Static data, not stored in IndexedDB.
│   │   ├── ranking.ts          # Offline reply ranking from what the partner said. Always four replies.
│   │   ├── predict.ts          # Word prediction for the letter board. Always four words. Takes an optional language (default 'en') and reads that pack's common words from src/lang.
│   │   ├── predict.test.ts     # predictWords with no language, with 'en', with 'hi', always four words, personal words first.
│   │   └── *.test.ts           # modelClient, ranking.
│   │
│   ├── safety/
│   │   ├── emergency.ts        # Emergency gesture detector (look up or eyes closed). Pure logic, no imports.
│   │   ├── alarm.ts            # Two tone alarm and select chime with Web Audio. No audio file, no network.
│   │   └── emergency.test.ts
│   │
│   ├── profile/
│   │   ├── profile.ts          # SpeakerProfile (version 2) and CalibrationData types, loadCalibration and saveCalibration. The single source of persisted data.
│   │   ├── profileStore.ts     # In memory store with one debounced writer, hydration, and the verified migration. Deletes old localStorage keys only after write and read back.
│   │   ├── backends.ts         # IndexedDB backend and the one localStorage fallback entry. The only code that touches them.
│   │   ├── migrate.ts          # Pure migration from the old localStorage keys and the version 1 record. Never deletes.
│   │   ├── settingsSchema.ts   # Settings, Language and SpeakerData types, defaults, and per field validators.
│   │   ├── useProfile.ts       # useProfile(selector) and useProfileStorageMode hooks.
│   │   └── *.test.ts           # migrate, settingsSchema, profileStore, profile, profile.indexeddb.
│   │
│   ├── lang/
│   │   ├── types.ts            # The LanguagePack shape (language-packs spec): phrases, need labels, emergency text, voice tags, prediction words, direction, font note. Imports PhraseId and QuickNeedId from suggest/phrases.ts.
│   │   ├── types.test.ts        # A full LanguagePack satisfies the type; a @ts-expect-error line pins that removing a required field is a compile error.
│   │   ├── en.ts                # The English pack, built from the existing PHRASES, NEED_LABELS and voice tag data so its values cannot drift from the source (language-packs task 2).
│   │   ├── en.test.ts           # Pins every English pack field against the pre-spec source: phrases, need labels, emergency sentence, voice tags, common words.
│   │   ├── hi.ts                # The Hindi pack. Phrases, need labels and voice tags from the existing Hindi data; commonWords and the emergency title and instruction are new, real Hindi text marked machine drafted, needs a native speaker (fixes review-three-chairs E-01).
│   │   ├── hi.test.ts           # Pins every pre-spec Hindi field against the source, and checks the two new fields (commonWords, emergency title and instruction) are real, non-empty Devanagari text.
│   │   ├── bn.ts                # The Bengali pack, added with the Add a language pack hook. Every phrase, need label and emergency text is written directly (phraseText only supports en and hi), marked machine drafted, needs a native speaker. fontNote is null: no Bengali font is installed yet.
│   │   ├── bn.test.ts           # Passes validatePack, every phrase and need label in Bengali script, non-empty emergency text, real voice tags, no font claimed, same phrase id set as every other pack.
│   │   ├── registry.ts          # LANGUAGE_PACKS, packFor and installedLanguageCodes. Adding a language is registering its pack here (language-packs task 4).
│   │   ├── validate.ts          # validatePack and validateRegistryConsistency: every required phrase and need id present, emergency text non-empty, phrase id sets match across packs (language-packs task 5).
│   │   ├── validate.test.ts     # validatePack's checks against a built fixture pack (missing phrase id, missing need id, empty or whitespace emergency text) and validateRegistryConsistency across two fixture packs.
│   │   ├── registry.test.ts     # installedLanguageCodes, packFor's fallback, and that the real English and Hindi packs pass validatePack and validateRegistryConsistency: the build time check from R1.2.
│   │   └── registry.property.test.ts # fast-check properties (200+ runs each, language-packs R7): every required key present, emergency text never empty, a language switch loses no profile field (against the real profileStore), phrase id sets match across every installed pack.
│   │
│   ├── tour/
│   │   ├── script.ts           # The 60 second tour's fixed script: three partner questions and four recorded replies each. Pure data, no imports.
│   │   ├── useTourConversation.ts # Conversation state for the tour, shaped like the real Conversation. In memory only: never writes to the profile or usage counts.
│   │   ├── useTourConversation.test.tsx # Asks each question in order, speaks it, shows the four recorded replies, advances on say(), done after the last one, stop() clears speaking.
│   │   ├── Tour.tsx            # The tour screen: real board UI and the real input engine on the mouse path, the scripted exchanges, an end card, and a muted, labelled preview of the emergency alert.
│   │   └── Tour.test.tsx       # The mouse path starts with no camera, each exchange in order, the end card, the muted and labelled emergency preview, exit, cleanup on unmount, and the storage boundary.
│   │
│   └── test/
│       ├── setup.ts            # Vitest setup: unmounts Testing Library components after each test.
│       ├── sourceFiles.ts      # Reads the source tree for the boundary tests.
│       ├── fakeEngine.ts       # A stand in for the input engine in component tests.
│       ├── boundaries.input.test.ts   # No camera pixels, stream or MediaPipe outside src/input.
│       ├── boundaries.raw.test.ts     # No raw sensor data outside src/input.
│       ├── boundaries.storage.test.ts # No localStorage or IndexedDB outside src/profile, one SpeakerProfile.
│       ├── boundaries.language.test.ts # No hardcoded per-language `{ en: ..., hi: ... }` record outside src/lang (suggest/phrases.ts excepted, see structure.md), and the rewired files read through packFor.
│       └── smoke.test.tsx      # Checks that component tests render, click and clean up.
│
├── public/
│   ├── favicon.svg
│   └── mediapipe/
│       ├── models/face_landmarker.task   # Self hosted model.
│       └── wasm/                         # Self hosted MediaPipe WASM files.
│
├── scripts/
│   ├── measure-selections.ts       # Counts best case selections to answer a question by spelling versus by the offline suggested replies, for docs/measure/exchanges.json. Writes docs/measure.md.
│   ├── measure-selections.test.ts  # countSpelling, countReplies, measure and report, against small fixed exchanges.
│   └── run-measure.ts              # The `npm run measure` entry point: calls measure-selections.ts's main().
│
├── docs/
│   ├── measure.md                  # Generated by `npm run measure`. Not hand edited.
│   └── measure/
│       └── exchanges.json          # Ten questions with acceptable answers, written before the measurement script existed.
│
├── tests/
│   ├── e2e/
│   │   ├── helpers.ts          # gotoState, listTargets, assertNoOverflow, collectRequests for the layout and privacy checks.
│   │   ├── smoke.spec.ts       # Opens the app and checks the page title.
│   │   ├── landing.spec.ts     # Landing page: same origin requests only, fonts load, every text node at least 16 px.
│   │   ├── board.spec.ts       # The board at five sizes by the mouse path (Start, then Use the mouse instead): no overflow, 120 px targets, no clipped tiles, designed tile sizes.
│   │   ├── emergency.spec.ts   # Emergency overlay offline: alarm and call for help spoken at once and every 6 s, 160 px stop button, stop by click, Enter or Space, not by the head pointer or Escape, static under reduced motion.
│   │   └── tour.spec.ts        # The 60 second tour: Start stays first, the mouse pointer and dwell ring work, click chooses a reply, all three exchanges to the end card, the muted emergency preview, no storage writes, reduced motion, Exit tour.
│   ├── harness/
│   │   ├── calibration.html    # Dev page that mounts the real CalibrationFlow.
│   │   └── calibration.tsx     # Scripted calibration source for the onboarding screenshots.
│   └── screenshots/
│       ├── board.shots.ts      # Board screenshots to docs/screenshots/board/ (npm run screenshots).
│       ├── onboarding.shots.ts # Camera, loading, model error and calibration screenshots to docs/screenshots/onboarding/.
│       ├── landing.shots.ts    # Landing first viewport, full page and reduced motion to docs/screenshots/landing/.
│       ├── settings.shots.ts   # Every settings section to docs/screenshots/settings/.
│       ├── emergency.shots.ts  # Emergency overlay in English, Hindi and reduced motion to docs/screenshots/emergency/.
│       └── tour.shots.ts       # First question, end card and the emergency preview to docs/screenshots/tour/.
│
└── (root) index.html, package.json, package-lock.json, tsconfig.json, tsconfig.app.json, tsconfig.node.json,
    vite.config.ts, vitest.config.ts, playwright.config.ts, playwright.screenshots.config.ts, .env.example, .gitignore, README.md, LICENSE
```

Not present yet: `vercel.json`, any `tests/e2e` spec for settings or calibration, and an end to end test of the onboarding flow (it has component tests and screenshots).

Vitest picks up `src/**/*.test.ts(x)`, `api/**/*.test.ts` and `shared/**/*.test.ts` (see `vitest.config.ts`). Unit tests are co-located next to the file they cover.

## Module responsibilities and boundary rules

- **`src/input`** owns all sensor data: camera, MediaPipe, face tracking, cursor mapping, gestures, calibration logic. Nothing outside this folder touches MediaPipe or the camera stream.
- **`src/board`** is UI. It receives cursor position and selection events through the engine, never raw sensor data.
- **`src/voice`** wraps the Web Speech API. Other code calls `listen` and `speak`, not the browser APIs.
- **`src/suggest`** is the suggestion pipeline: network call, offline fallback, ranking, prediction. Components receive ranked strings.
- **`src/safety`** is standalone: no imports, no network, no dependency on `src/suggest`.
- **`src/profile`** is the single source of truth for persisted user data. Only it touches IndexedDB and localStorage.
- **`src/settings`** and **`src/onboarding`** are caregiver facing. They write to `src/profile` and do not own data.
- **`src/lang`** is the single source of per-language text: the phrase bank's wording, quick need labels, the emergency alert's sentence and title, speech recognition and synthesis tags, and word prediction's common word list. Nothing outside `src/lang` defines a hardcoded per-language string (language-packs spec). `suggest/phrases.ts`'s `phraseText` is the one exception: `src/lang/en.ts` and `src/lang/hi.ts` build their `phrases` field by calling it, so it stays a direct field read rather than routing through the registry, which would be circular.
- **`api/`** is isolated from `src/`. It imports only from `shared/`.
- **`shared/`** holds the browser and server contract. No DOM, no Node APIs.

## Boundary status (checked against the code)

Holding:
- `src/safety` has no imports and no network calls.
- `api/suggest.ts` imports only `shared/`, never `src/`.
- The only `fetch` in `src/` is in `suggest/modelClient.ts`, and only text is sent.
- No file outside `src/input` imports `@mediapipe/tasks-vision`.

- Camera pixels and the camera stream stay inside `src/input`. The calibration screen gets brightness and a live preview through `input/calibrationSource.ts` (`attachPreview`, `getPositioning`), and the engine's video element is private. Enforced by `src/test/boundaries.input.test.ts`.
- Raw sensor data stays inside `src/input`. The debug overlay in `board/DebugOverlay.tsx` reads the display ready snapshot from `input/useDebug.ts` and mounts only while the debug setting is on. Enforced by `src/test/boundaries.raw.test.ts`.
- `src/profile` is the single source of persisted data: settings, speaker details, phrase use counts and calibration are one version 2 record, with a verified migration from the old localStorage keys. `SpeakerProfile` is defined once, and nothing outside `src/profile` uses localStorage or IndexedDB. Enforced by `src/test/boundaries.storage.test.ts`.
- Language text lives only in `src/lang`: `suggest/phrases.ts`, `board/Needs.tsx`, `board/EmergencyOverlay.tsx`, `voice/listen.ts`, `voice/speak.ts` and `suggest/predict.ts` all read their language specific text through `packFor()` (or, for `phraseText`, the one non-circular exception noted above) instead of keeping their own `en`/`hi` object. Enforced by `src/test/boundaries.language.test.ts`.

Broken: none.

Minor couplings to watch:
- `voice/listen.ts`, `input/useEngine.ts` and `input/useDebug.ts` contain React hooks, so those modules are not framework free.
- `InputEngine.getRawFrame` and `getFaceWidthFraction` are public so other files in `src/input` can use them. The boundary tests stop anything outside `src/input` from calling them.
- `board/useConversation.ts` imports `shared/suggestSchema.ts` by relative path.
