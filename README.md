# The Medium

A free, browser based talking board for people who cannot speak or move. Small head movements and blinks become whole spoken sentences, with no special hardware beyond a webcam.

![The talking board, replies page](docs/screenshots/board/1366x768-replies.png)
![Landing page](docs/screenshots/landing/1366x768-first-viewport.png)

## The problem

- Eye gaze typing is usually under 10 words a minute. (Cai et al., [Nature Communications, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11530652))
- AI phrase predictions made typing 29 to 60% faster for two people with ALS. (Cai et al., [Nature Communications, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11530652))
- Netravaad, an eye gaze device made in India, costs Rs 1,65,000. ([Amrita Vishwa Vidyapeetham](https://www.amrita.edu/news/amrita-vishwa-vidyapeetham-groundbreaking-technology-gives-the-ability-to-communicate-through-eye-gestures/)) The Medium is free and needs only a webcam.

## What it does

- **Point.** Head pose comes from MediaPipe Face Landmarker, smoothed with a One Euro filter, mapped through a short calibration.
- **Calibrate.** A 30 second, 5 point calibration learns the speaker's own head range and blink length.
- **Choose, four ways.** Dwell, a deliberate long blink, four corner glance mode, or single switch scanning with the space bar. Mouse and keyboard work everywhere too.
- **Get reply suggestions.** Four whole sentence replies appear from the conversation, offline first so the board is never empty, then from Gemini if cloud suggestions are on.
- **Spell.** A letter board with word prediction for anything the suggestions miss.
- **Quick needs.** One step tiles for pain, water, toilet, move me, too hot, too cold, yes, no, stop.
- **Raise an emergency alert.** A dedicated gesture sounds a loud alarm and shows a full screen alert, with the call for help spoken aloud. Works with no network.
- **Work offline.** The offline phrase bank, the alarm, the self hosted model and the fonts all work with no network connection.

## Privacy

Video and face landmark data never leave the device: camera frames and the MediaPipe output stay in the browser tab. Only text is ever sent off the device, specifically the conversation transcript and the speaker's profile, and only to generate suggestions. A visible switch in the main board turns cloud suggestions off; with it off, everything stays local and the phrase bank takes over. There is no analytics and no tracking.

## How Kiro was used

- **Steering** in [`.kiro/steering`](.kiro/steering): [`product.md`](.kiro/steering/product.md), [`tech.md`](.kiro/steering/tech.md), [`accessibility.md`](.kiro/steering/accessibility.md), [`privacy.md`](.kiro/steering/privacy.md), [`theme.md`](.kiro/steering/theme.md), [`input-tuning.md`](.kiro/steering/input-tuning.md) and [`structure.md`](.kiro/steering/structure.md) set the product's rules once, so every later task followed the same constraints on accessibility, privacy and the candlelit theme without repeating them.
- **Specs**, each with requirements, a design and a task list:
  - [`.kiro/specs/input-engine`](.kiro/specs/input-engine): the camera, face tracking, pointer smoothing, calibration and selection gestures.
  - [`.kiro/specs/board-ui`](.kiro/specs/board-ui): the full visual redesign, 34 tasks covering the colour and type system, every board screen, settings, the emergency overlay, the landing page and the end to end test suite.
- **Hooks** in [`.kiro/hooks`](.kiro/hooks), four of them:
  - [`test-on-save.json`](.kiro/hooks/test-on-save.json) runs a file's matching Vitest test on every save and explains a failure instead of silently leaving it red. It caught regressions in `useConversation` and `pointer.ts` during the board rework, right after the save that caused them.
  - [`accessibility-guard.json`](.kiro/hooks/accessibility-guard.json) checks `theme.css` and every `src/board` file against the accessibility and theme steering on save: real WCAG contrast ratios computed from the colour tokens, the 120 px target size rule, reduced motion handling, and a check that the trademark name banned in `theme.md` never appears. It caught a brass-on-wood token pair that read under 4.5:1 before it reached a screenshot.
  - [`keep-structure-in-sync-create.json`](.kiro/hooks/keep-structure-in-sync-create.json) and [`keep-structure-in-sync-delete.json`](.kiro/hooks/keep-structure-in-sync-delete.json) update `structure.md` whenever a file is created or deleted under `src/`, so the module map and the boundary rules stayed accurate through dozens of new files instead of drifting from the code.
- **MCP** is configured in [`.kiro/settings/mcp.json`](.kiro/settings/mcp.json) with the [Context7](https://github.com/upstash/context7) server, used to pull current library documentation (React, Vite, Tailwind, Playwright) while implementing against them.

## How it was built

The steering docs, both specs, the four hooks, and the full board UI redesign (tasks 1 to 28 of the board-ui spec) were built in Kiro. Part of the earlier application code, the engine wiring, voice, suggestions and the first UI, was written with another AI coding assistant while Kiro credits ran out partway through the project, and was later reviewed and reworked against the Kiro specs.

## Run it locally

```bash
npm install
npm run dev          # http://localhost:5173
```

Smart replies need a free Gemini API key. Copy `.env.example` to `.env` and set `GEMINI_API_KEY`. Without a key the board works fully offline on the phrase bank. Use Chrome or Edge for speech recognition and Hindi voices.

### Tests

```bash
npx vitest run       # unit and component tests
npx playwright test  # end to end tests
```

The suite stands at 1019 unit tests and 145 Playwright checks, the latter run at five window sizes from 1024x720 to 1920x1080.

## Licence

MIT. See [`LICENSE`](LICENSE).
