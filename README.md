# The Medium

A free, browser based talking board for people who cannot speak or move. Small head movements and blinks become whole spoken sentences, with no special hardware beyond a webcam.

![The talking board, replies page](docs/screenshots/board/1366x768-replies.png)
![Landing page](docs/screenshots/landing/1366x768-first-viewport.png)

**Live:** `LIVE_URL` (placeholder, not deployed yet).
**Video:** `VIDEO_URL` (placeholder, not recorded yet).

Try it with no camera and no account: the landing page has a "Try it in 60 seconds, no camera needed" link under Start. It runs the real board with the mouse as the pointer and a fixed, labelled script of three exchanges, clearly marked on screen as recorded, not live.

## The problem

- Eye gaze typing is usually under 10 words a minute. (Cai et al., [Nature Communications, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11530652))
- AI phrase predictions made typing 29 to 60% faster for two people with ALS. (Cai et al., [Nature Communications, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11530652))
- Netravaad, an eye gaze device made in India, costs Rs 1,65,000. ([Amrita Vishwa Vidyapeetham](https://www.amrita.edu/news/amrita-vishwa-vidyapeetham-groundbreaking-technology-gives-the-ability-to-communicate-through-eye-gestures/)) The Medium is free and needs only a webcam.

## What makes it different

It listens to the other person and offers four whole replies to the actual question, so an answer can take one selection instead of spelling it out letter by letter.

We measured this against the code, not against people: `npm run measure` runs 10 everyday questions (`docs/measure/exchanges.json`, written before the script existed) through the real offline phrase bank and ranking (`src/suggest/ranking.ts`), with no network and no Gemini. The offline replies matched an acceptable answer for **3 of the 10 questions**. The other 7 fell back to spelling, at a measured average of 15.5 selections. This is not a headline number: it is a honest, narrow result about the offline phrase bank alone. Gemini's smart replies were not measured. See `docs/measure.md` for the full table and its limits.

## What it does

- **Point.** Head pose comes from MediaPipe Face Landmarker, smoothed with a One Euro filter, mapped through a short calibration.
- **Calibrate.** A 30 second, 5 point calibration learns the speaker's own head range and blink length.
- **Choose, four ways.** Dwell, a deliberate long blink, four corner glance mode, or single switch scanning with the space bar. Mouse and keyboard work everywhere too.
- **Get reply suggestions.** Four whole sentence replies appear from the conversation, offline first so the board is never empty, then from Gemini if cloud suggestions are on.
- **Spell.** A letter board with word prediction for anything the suggestions miss.
- **Quick needs.** One step tiles for pain, water, toilet, move me, too hot, too cold, yes, no, stop.
- **Raise an emergency alert.** A dedicated gesture sounds a loud alarm and shows a full screen alert, with the call for help spoken aloud. Works with no network.
- **Hindi, and now Bengali.** Phrases, quick needs, the emergency alert, speech recognition and synthesis, and word prediction all follow the speaker's language, read from one pack per language (`src/lang/`). Bengali's translations are machine drafted and marked as needing a native speaker before anyone relies on them.
- **Work offline.** The offline phrase bank, the alarm, the self hosted model and the fonts all work with no network connection.

## How Kiro was used

| Feature | Where it lives | What it did in this project |
|---|---|---|
| Steering | [`.kiro/steering`](.kiro/steering): `product.md`, `tech.md`, `privacy.md`, `accessibility.md` (always included), `theme.md` (`fileMatch` on `src/**/*.{css,tsx}`), `input-tuning.md` (`fileMatch` on `src/input/**`), `structure.md` (always), `release-checklist.md` (manual) | Set the product's rules once, in the right scope, so later tasks followed the same constraints without repeating them. See [journal](docs/kiro-journal.md). |
| Spec: input-engine | [`.kiro/specs/input-engine`](.kiro/specs/input-engine) | Camera, face tracking, pointer smoothing, calibration and the four selection gestures, written requirements first. |
| Spec: board-ui | [`.kiro/specs/board-ui`](.kiro/specs/board-ui) | The full visual redesign: 34 tasks across the colour and type system, every board screen, settings, the emergency overlay, the landing page and the end to end suite. |
| Spec: language-packs | [`.kiro/specs/language-packs`](.kiro/specs/language-packs) | Turned the scattered English and Hindi text in six files into one `LanguagePack` per language, 12 tasks, with 4 fast-check correctness properties run 200+ times each. See [journal](docs/kiro-journal.md). |
| Hook, `PostFileSave` | [`test-on-save.json`](.kiro/hooks/test-on-save.json) | Runs a file's matching Vitest test on every save and explains a failure instead of leaving it red. |
| Hook, `PostFileSave` | [`accessibility-guard.json`](.kiro/hooks/accessibility-guard.json) | Checks `theme.css` and every `src/board` save against the accessibility and theme steering: real contrast ratios, the 120 px target rule, reduced motion, the trademark name. |
| Hook, `PostFileCreate` / `PostFileDelete` | [`keep-structure-in-sync-create.json`](.kiro/hooks/keep-structure-in-sync-create.json), [`keep-structure-in-sync-delete.json`](.kiro/hooks/keep-structure-in-sync-delete.json) | Updates `structure.md`'s file tree and boundary rules whenever a file is created or deleted under `src/`. |
| Hook, `PreToolUse` | [`block-dashes-trademark-keys.json`](.kiro/hooks/block-dashes-trademark-keys.json) | Blocks a write containing an em dash, an en dash, the trademark name, or a likely API key, and says why. Tested against six sample inputs; see [journal](docs/kiro-journal.md). |
| Hook, `UserPromptSubmit` (manual) | [`release-check.json`](.kiro/hooks/release-check.json) | Walks `release-checklist.md` step by step: build, tests, screenshots, secret scan, dash and trademark scan, README numbers against the code. Run for real; see [journal](docs/kiro-journal.md). |
| Hook, `UserPromptSubmit` (manual) | [`add-language-pack.json`](.kiro/hooks/add-language-pack.json) | Scaffolds a new language pack. Used once for real to add Bengali (`src/lang/bn.ts`), marked machine drafted, needs a native speaker. See [journal](docs/kiro-journal.md). |
| Agent: `three-chairs-reviewer` | [`.kiro/agents/three-chairs-reviewer.md`](.kiro/agents/three-chairs-reviewer.md) | Reviews the app from the speaker's, the partner's and the caregiver's seat in one pass. Run against the board, onboarding, settings, the emergency alert and the tour; its own review is saved unedited at [`review-three-chairs.md`](.kiro/specs/board-ui/review-three-chairs.md): 29 findings (2 high, 12 medium, 15 low). Both high findings were fixed; every other one has a Response section saying fixed, deferred, or disagreed, with a reason. |
| MCP | [`.kiro/settings/mcp.json`](.kiro/settings/mcp.json) | [Context7](https://github.com/upstash/context7) server, used to pull current library documentation (React, Vite, Tailwind, Playwright) while implementing against them. |

Full, dated detail with real evidence for each row: [`docs/kiro-journal.md`](docs/kiro-journal.md).

## How it was built

The steering, all three specs, the hooks, the three-chairs reviewer agent and the board-ui redesign were built in Kiro. Part of the earlier application code (the engine wiring, voice, suggestions and the first UI) and the rename to The Medium were done with another AI coding assistant while Kiro credits ran out partway through the project, then reviewed and reworked through the Kiro specs.

## Privacy

Video and face landmark data never leave the device: camera frames and the MediaPipe output stay in the browser tab. Only text is ever sent off the device, specifically the conversation transcript and the speaker's profile, and only to generate suggestions. A visible switch in the main board turns cloud suggestions off; with it off, everything stays local and the phrase bank takes over. There is no analytics and no tracking.

## Run it locally

```bash
npm install
npm run dev          # http://localhost:5173
```

Smart replies need a free Gemini API key. Copy `.env.example` to `.env` and set `GEMINI_API_KEY`. Without a key the board works fully offline on the phrase bank. Use Chrome or Edge for speech recognition and Hindi or Bengali voices.

### Tests

```bash
npx vitest run       # unit and component tests
npx playwright test  # end to end tests
npm run measure      # the selections measurement in docs/measure.md
```

As of this README: **1120 unit tests** and **185 Playwright checks** (run at five window sizes, 1024x720 to 1920x1080) all pass, and `npm run build` (`tsc -b && vite build`) is clean.

## Licence

MIT. See [`LICENSE`](LICENSE).
