<div align="center">

<a href="https://youtu.be/s46qHE9-ziM"><img src="docs/readme/video.jpg" alt="The Medium: watch the 3 minute demo on YouTube" width="860"></a>

# The Medium

**It listens, and answers for you.**

A free talking board in the browser for people who understand every word but cannot speak or move.<br>
Small head movements and blinks choose whole sentences, and The Medium speaks them aloud.

[**Try it live**](https://the-medium.vercel.app) · [**Watch the demo**](https://youtu.be/s46qHE9-ziM) · [How it works](#how-it-works) · [Built with Kiro](#built-with-kiro) · [Run it](#run-it-locally)

<sub>Kiroween 2026 · Frankenstein category · React, MediaPipe and Gemini, stitched into one board</sub>

</div>

---

## The problem

After a stroke, with ALS or with cerebral palsy, many people understand everything said around them and cannot answer. The tools they have today are slow and expensive:

| | |
|---|---|
| **Under 10 words a minute** | Typing with your eyes is usually under 10 words a minute. ([Cai et al., Nature Communications, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11530652)) |
| **29 to 60% faster** | AI phrase predictions made typing 29 to 60% faster for two people with ALS. ([Cai et al., Nature Communications, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11530652)) |
| **Rs 1,65,000** | Netravaad, an eye gaze device made in India, costs Rs 1,65,000. ([Amrita Vishwa Vidyapeetham](https://www.amrita.edu/news/amrita-vishwa-vidyapeetham-groundbreaking-technology-gives-the-ability-to-communicate-through-eye-gestures/)) |

A conversation does not wait while someone spells. **The Medium is free, runs in any Chrome or Edge browser, and needs only a laptop webcam.**

## The idea

In the 1890s, a talking board let a "spirit" spell out messages by moving a little pointer called a planchette. The Medium keeps the board and the planchette, and gives every haunted part a real job:

| On the board | What it really does |
|---|---|
| The planchette glides over the board | It follows the speaker's head, tracked by the webcam |
| A ring fills around its glass lens | Shows how long to hold still to choose (dwell) |
| The board "hears" the other person | Speech recognition listens to the question being asked |
| Four answers appear | Gemini writes four whole replies to that exact question |
| The board speaks | The chosen reply is spoken aloud in the speaker's language |
| A long look up | Sounds an alarm and calls for help, even with no internet |

<div align="center">
<img src="docs/readme/dial.gif" alt="The planchette on the landing page dial spells HELLO by itself" width="380">
<br><sub>The landing page dial: the planchette spells HELLO by itself, then rests.</sub>
</div>

## See it answer a question

<div align="center">
<img src="docs/readme/conversation.gif" alt="A partner asks a question, the board shows instant phrases, then four Gemini replies arrive and the planchette chooses one" width="860">
<br><sub>Someone asks "Would you like some tea, or shall I open the window?". The board shows instant phrases at once, then Gemini's four replies arrive, marked <i>suggested</i>. The planchette rests on one, the ring fills, and it is spoken.</sub>
</div>

<br>

<table>
<tr>
<td width="50%"><img src="docs/readme/replies.jpg" alt="Four Gemini replies to the tea question, the planchette resting on the first with its dwell bar filling"><br><b>Four whole replies.</b> Written by Gemini for the question that was just asked, each marked <i>suggested</i>. The dwell bar fills under the chosen tile.</td>
<td width="50%"><img src="docs/readme/speaking.jpg" alt="The board speaking the chosen reply, with the conversation history below"><br><b>Spoken aloud.</b> The reply is spoken and added to the conversation history. A Stop tile appears while it speaks.</td>
</tr>
<tr>
<td width="50%"><img src="docs/readme/hindi.jpg" alt="The board in Hindi, with four Gemini replies to a Hindi question"><br><b>In the speaker's language.</b> The same board in Hindi: the question is heard in Hindi and Gemini answers in Hindi.</td>
<td width="50%"><img src="docs/readme/needs.jpg" alt="The quick needs page: pain, water, toilet, move me, too hot, too cold, yes, no, wait"><br><b>Quick needs.</b> Pain, water, toilet, move me, too hot, too cold, yes, no and wait, always one step away.</td>
</tr>
<tr>
<td width="50%"><img src="docs/readme/spell.jpg" alt="The letter board with 'thank' typed and next word predictions i, you, the, a"><br><b>Spell anything.</b> A letter board with word prediction. After "thank", one look at <i>you</i> finishes the sentence.</td>
<td width="50%"><img src="docs/readme/emergency.jpg" alt="The full screen HELP NEEDED alert with a button to stop the alarm"><br><b>Call for help.</b> A loud two tone alarm, a full screen alert and the call for help spoken aloud, until a caregiver presses one button.</td>
</tr>
<tr>
<td width="50%"><img src="docs/readme/calibration.jpg" alt="Calibration: dot 2 of 5, turn your head toward the glowing dot"><br><b>Five glowing dots.</b> Calibration learns how far this person can comfortably turn their head and how long their deliberate blink is.</td>
<td width="50%"><img src="docs/readme/settings.jpg" alt="Caregiver settings: how to choose, dwell time and more"><br><b>Made for the caregiver too.</b> Choose the selection mode, dwell time, voice, speech rate, language and emergency gesture. Saved on this device.</td>
</tr>
</table>

## What it does

**For the speaker**
- **Point with your head.** MediaPipe Face Landmarker tracks the face inside the browser. Head yaw and pitch move the planchette, smoothed by a One Euro filter so it is steady when you are still and quick when you move.
- **Choose four ways.** Dwell (rest on a tile; 0.5 to 3 seconds, adjustable), a deliberate long blink, glance mode (four huge corners for very small movements) or single switch scanning with the space bar. Mouse, touch and keyboard work everywhere too.
- **Answer in one choice.** The board listens to the other person, and four whole replies to their exact question appear. Instant replies from an offline phrase bank show first, so the board is never empty, then Gemini's replies replace them.
- **Spell anything else.** A full letter board with word prediction, a symbols page and a Speak key.
- **Ask for what you need.** Nine quick needs on one page.
- **Call for help.** Look up and hold for 2 seconds (or close your eyes for 3 seconds, if the caregiver prefers), or choose Call for help. A loud alarm sounds and a full screen alert asks whoever is near to come.

**For the partner**
- Sees what they said in the "They said" strip, sees the answer appear and hears it spoken. They just talk normally.

**For the caregiver**
- A short setup: camera check, positioning advice, then five dot calibration.
- Settings for selection mode, dwell time, scan speed, voice, speech rate, language, smart replies on or off, listening on or off, the emergency gesture and the chime.
- **Try it in 60 seconds, no camera needed**: a guided tour on the landing page runs the real board with the mouse.

**Everywhere**
- **English, Hindi and Bengali.** Phrases, quick needs, the emergency alert, speech recognition, speech and word prediction all follow the chosen language, from one language pack per language.
- **Works offline.** The face model and fonts are self hosted; the phrase bank, the letter board and the alarm need no network.
- **Built for this body.** Every target is at least 120 px, every colour pair meets WCAG 2.2 AA contrast, motion is calm and fully respects reduced motion settings.

## How it works

```mermaid
flowchart LR
  cam[Webcam] --> fl[MediaPipe Face Landmarker<br/>in the browser]
  fl --> pose[Head pose and blinks]
  pose --> filt[One Euro filter<br/>and calibration]
  filt --> eng[Input engine<br/>dwell · long blink · glance · switch]
  eng --> board[Talking board]
  mic[Microphone] --> sr[Speech recognition]
  sr --> conv[Conversation]
  conv --> offline[Offline phrase bank<br/>instant replies]
  conv -->|text only| api["api/suggest<br/>Gemini 2.5 Flash"]
  offline --> board
  api --> board
  board --> tts[Speech synthesis]
  eng -->|look up and hold| sos[Emergency alarm<br/>works offline]
```

1. **Tracking.** The webcam frame goes to MediaPipe Face Landmarker (WebAssembly, GPU when available, self hosted model). The engine reads head yaw and pitch from the face transform and the blink scores for each eye.
2. **Pointing.** Calibration maps the speaker's own comfortable head range to the whole screen. A One Euro filter removes jitter without adding lag, and a small dead zone keeps the planchette still when the head is still.
3. **Choosing.** The input engine hit tests the planchette's lens against the tiles on screen and runs the selected gesture: a dwell timer, a long blink detector, glance mode or switch scanning. After a dialog closes, the tile underneath cannot fire again until the pointer leaves it.
4. **Listening and answering.** Speech recognition turns the partner's words into text (it pauses while the board itself is speaking). The offline ranker scores the phrase bank against the question instantly. In parallel, `/api/suggest` sends the conversation text and the speaker's profile to Gemini 2.5 Flash, which returns four short replies in the speaker's voice and language as structured JSON.
5. **Speaking.** The chosen reply is spoken with the browser's speech synthesis in the selected language and voice, and added to the history so the next replies have context.
6. **Safety.** The emergency detector runs on every frame, independent of the network and of the suggestion pipeline. The alarm is generated with the Web Audio API, so there is no file that could fail to load.

### Privacy

Video never leaves the device. Camera frames and face landmarks stay inside the browser tab. Only the text of the conversation, and the speaker's profile words, are sent, and only to write replies. One switch on the board turns smart replies off, and then everything stays on the device. No accounts, no analytics, no tracking.

### Architecture

```
src/
  input/       camera, face tracking, pointer filter, calibration, gestures, input engine
  board/       the talking board: replies, needs, spell, rail, emergency overlay, planchette cursor
  suggest/     offline phrase bank, ranking, word prediction, the client for /api/suggest
  voice/       speech recognition (with echo guard) and speech synthesis
  safety/      emergency detector and the Web Audio alarm
  lang/        one language pack per language (en, hi, bn), registry and validation
  profile/     the speaker profile: IndexedDB with a localStorage fallback, migration
  onboarding/  camera permission, positioning, five dot calibration
  settings/    the caregiver settings
  tour/        "Try it in 60 seconds", no camera needed
  app/         landing page, theme, layout density, routes
api/
  suggest.ts   serverless function: conversation text in, four Gemini replies out
```

The module boundaries are enforced by tests: only `src/input` touches the camera or MediaPipe, only `src/profile` touches storage, `src/safety` has no network dependency, and per-language text comes from the language packs.

### Tech stack

React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · MediaPipe Tasks Vision (Face Landmarker) · Web Speech API · Web Audio API · Gemini 2.5 Flash · IndexedDB · Vitest · fast-check · Playwright · axe-core

## Built with Kiro

The Medium was built spec first in Kiro. Every part of the `.kiro` folder is real and was used during the build; the dated log is in [`docs/kiro-journal.md`](docs/kiro-journal.md).

### Specs: requirements, then design, then tasks

| Spec | What it covers |
|---|---|
| [`input-engine`](.kiro/specs/input-engine) | Camera, face tracking, pointer smoothing, five point calibration and the four selection gestures. |
| [`board-ui`](.kiro/specs/board-ui) | The complete visual redesign in 34 tasks: colour and type system with a contrast table, every board screen, onboarding, settings, the emergency overlay, the landing page and the end to end suite. |
| [`language-packs`](.kiro/specs/language-packs) | One `LanguagePack` per language in 12 tasks, with four correctness properties checked by fast-check property tests, 200+ runs each. |

### Hooks: the codebase checks itself

| Hook | Trigger | What it does |
|---|---|---|
| [Test on save](.kiro/hooks/test-on-save.json) | `PostFileSave` | Runs a file's matching Vitest test on every save and explains a failure instead of leaving it red. |
| [Accessibility guard](.kiro/hooks/accessibility-guard.json) | `PostFileSave` | Checks theme and board changes against the accessibility rules: real WCAG contrast ratios, 120 px targets, reduced motion. |
| [Keep structure in sync](.kiro/hooks/keep-structure-in-sync-create.json) | `PostFileCreate`, [`PostFileDelete`](.kiro/hooks/keep-structure-in-sync-delete.json) | Updates the structure steering and its boundary rules whenever a file is added or removed. |
| [Write guard](.kiro/hooks/block-dashes-trademark-keys.json) | `PreToolUse` | Blocks any write containing an API key, a banned trademark or an em dash, and says why. |
| [Release check](.kiro/hooks/release-check.json) | `UserPromptSubmit` | Runs the release checklist step by step: build, tests, screenshots, secret scan, and the README's numbers against the code. |
| [Add a language pack](.kiro/hooks/add-language-pack.json) | `UserPromptSubmit` | Scaffolds a complete new language pack with its tests. It added Bengali. |

### Steering, agent and MCP

- **Eight steering docs** in [`.kiro/steering`](.kiro/steering), each in the right scope: product, tech, privacy, accessibility and structure always; theme only for CSS and TSX files; input tuning only for `src/input`; the release checklist on demand.
- **A reviewer agent**, [`three-chairs-reviewer`](.kiro/agents/three-chairs-reviewer.md), reviews the app from three seats at once: the speaker, the partner and the caregiver. Its full review is saved in [`review-three-chairs.md`](.kiro/specs/board-ui/review-three-chairs.md) with a response to every finding.
- **MCP**: the [Context7](https://github.com/upstash/context7) server in [`.kiro/settings/mcp.json`](.kiro/settings/mcp.json) brought current documentation for React, Vite, Tailwind and Playwright into the build.

### How it was built

The steering, all three specs, the hooks, the reviewer agent and the board-ui redesign were built in Kiro. Part of the early application code and the rename to The Medium were done with another AI coding assistant, then reviewed and reworked through the Kiro specs.

## Quality

| | |
|---|---|
| **1,120 unit and component tests** | Vitest, across 85 files, including property based tests with fast-check |
| **185 browser checks** | Playwright, at five window sizes from 1024x720 to 1920x1080: layout, target sizes, overflow, motion, network origins |
| **Accessibility** | Contrast of every colour pair checked in tests; 120 px minimum targets; reduced motion; full keyboard and switch access |
| **Boundaries** | Tests fail if the camera, storage or network is used outside its module |

## Run it locally

The live app is at **[the-medium.vercel.app](https://the-medium.vercel.app)** (Chrome or Edge, with a webcam; or choose "Use the mouse instead"). To run your own copy:

```bash
git clone https://github.com/RajdeepKushwaha5/the-medium.git
cd the-medium
npm install
cp .env.example .env      # then add your free Gemini API key
npm run dev               # http://localhost:5173
```

Get a free Gemini key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey) and set `GEMINI_API_KEY` in `.env`. The key stays on the server side of `/api/suggest` and never reaches the browser. Without a key the board runs fully on its offline phrase bank. Use Chrome or Edge for speech recognition and for Hindi and Bengali voices.

```bash
npx vitest run        # unit, component and property tests
npx playwright test   # browser checks at five window sizes
npm run build         # type check and production build
```

To deploy, push to Vercel: `api/suggest.ts` runs as a serverless function. Add `GEMINI_API_KEY` in the project's environment variables.

## Licence

MIT. See [`LICENSE`](LICENSE).
