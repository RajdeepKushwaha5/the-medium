# Tasks: board-ui

Ordered. Each task is small, testable on its own, and names the requirements it satisfies (R-numbers from requirements.md, section numbers from design.md). Do them in order; a task may rely on earlier ones only.

Rules for every task:
- Run `npm run build` and `npm test` before calling a task done. The existing "Test on save" and "Accessibility guard" hooks run on saves; fix what they report.
- Follow theme.md naming (talking board, planchette) and add no third party requests. No `any`. Explicit return types on exported functions.
- Do not change gesture, pointer, or calibration maths in `src/input` except where a task says so.
- Component tests use Vitest with jsdom and Testing Library (task 1). Co-locate tests next to the file.

Groups: A foundation (1 to 7), B boundary fixes (8 to 12), C board (13 to 20), D onboarding (21 to 23), E settings and emergency (24 to 26), F landing and errors (27, 28), G keyboard and gallery (29, 30), H end to end (31 to 34).

---

## A. Foundation

### Task 1: Test infrastructure
**Status: Done. Notes: `@testing-library/dom` added as well (peer of Testing Library 16). Playwright `webServer` uses `--bypass-lock` so tests can run while another Vite dev server for this project is open. Helpers live in `tests/e2e/helpers.ts`; a Setup file `src/test/setup.ts` unmounts components after each test. `fake-indexeddb` is installed and imported by the profile tests themselves (task 10).**
Satisfies: R25.2 (groundwork).
- Add dev dependencies: `@testing-library/react`, `@testing-library/user-event`, `fake-indexeddb`, `@axe-core/playwright`. No runtime dependency is added.
- `vitest.config.ts`: `environment: 'jsdom'` for `*.test.tsx` and `src/**` component tests, a setup file that imports `fake-indexeddb/auto` only for profile tests.
- `playwright.config.ts`: add `webServer` (`npm run dev`, port 5173, reuse existing server), five projects (1366x768, 1920x1080, 1024x768, 1366x657, 1024x720), `reducedMotion` as a test level option.
- Add `tests/e2e/helpers.ts` with `gotoState(page, id)`, `listTargets(page)`, `assertNoOverflow(page)`, `collectRequests(page)`.
Tests:
- Vitest: one smoke component test renders a `<button>` and finds it by role.
- Playwright: smoke test opens `/` and sees the page title.

### Task 2: Colour tokens and contrast test
**Status: Done. Notes: contrast rows are checked by `src/app/theme.test.ts` (75 tests) and `src/app/noOpacityText.test.ts`; legacy token uses in `CameraPermission` and `CalibrationFlow` now use the new names.**
Satisfies: R1.1 to R1.5.
- Rewrite the `@theme` block in `src/app/theme.css` with the tokens in design.md section 1.1. Remove the legacy aliases and migrate their uses (`CameraPermission`, `CalibrationFlow`) to the new names.
- Replace every `text-*` colour with an opacity suffix in `src/` with `text-parchment-muted` or another token.
- Add `src/app/contrast.ts` (pure): `hexToRgb`, `blend`, `contrastRatio`.
Tests:
- `contrast.test.ts`: known pairs (black on white is 21, same colour is 1, a blended colour case).
- `theme.test.ts`: reads `theme.css`, resolves each token, checks every pair in design.md section 1.3 against its minimum (50 rows, including the worst case wood blends); fails if a legacy token still exists.
- `noOpacityText.test.ts`: scans `src/**/*.tsx` for `text-[a-z-]+/\d+` and fails on a match.

### Task 3: Fonts and wood surface
**Status: Done. Notes: the asset check is `src/app/assets.test.ts` (not `scripts/`, which Vitest does not scan). The 16 px Playwright text check is written but `test.fixme` until task 27 rewrites the landing page, which still has 14 px text. Measured grain cost is in design.md section 12, question 9 (kept). The grain data URI moved into `--wood-grain` so `.wood` and `.wood-breathe` share it.**
Satisfies: R2.1, R2.2, R2.4, R3.1, R3.3 (rivets and border classes), R21.1.
- Fonts: switch to the `latin` and `devanagari` subset stylesheets, add Noto Sans Devanagari 700, add the two preload links to `index.html`.
- Add the type tokens (design.md section 2.2) as CSS variables per width class (S, M, L) and utility classes (`.t-display-xl`, `.t-reply`, ...).
- Add `.wood` (five layers, section 3.1), `.engraved`, `.brass-rule`, rivet and engraved border helper classes.
- Measure first paint cost of the grain layer on a throttled CPU (Playwright CDP 4x); if over 4 ms per paint, drop layer 3 and note it in design.md section 12.
Tests:
- `fonts.test.ts`: every `@import` and non-`data:` `url()` in `theme.css` is relative or a package path; the data URI is under 1 KB.
- `scripts/checkAssets.test.ts` (runs after `vite build` in CI, skipped locally if `dist/` is absent): no raster image in `dist/` outside `dist/mediapipe`, none over 20 KB.
- Playwright (`landing`): record requests, fail on any non-origin request; every text node is at least 16 px.

### Task 4: Motion and reduced motion
**Status: Done. Notes: the 3-per-second rule is applied as "no repeating animation under 1000 ms" and the opacity rule to repeating animations only (R19.4 and design.md section 7 clarified). Speaking bars changed from 900 ms to 1000 ms to satisfy that rule. The caret blinks by scaleY, not opacity.**
Satisfies: R19.1 to R19.4.
- Define the keyframes and classes for table rows 1 to 22 in `theme.css` with the durations and easings in design.md section 7. Remove the old `candle`, `rise`, `selected`, `alarm` definitions.
- Add the single reduced motion block with the static replacements.
Tests:
- `motion.test.ts`: parses `theme.css`; every `@keyframes` name is used; every class using `animation` or `transition` is reset in the reduced block; no infinite animation has a period under 1000 ms (3 per second rule); no repeating animation swings opacity by more than 0.08.
- Playwright later (task 32) checks the running page.

### Task 5: Density and window too small
**Status: Done. Notes: `useDensity` is wired into `App.tsx` in task 22. Narrow windows (under 1280 wide) need 1024x720, so 1279x648 is `tooSmall`.**
Satisfies: R4.3, R4.4, R4.5 (full screen helper), R18.2.
- `src/app/density.ts`: `densityFor(width, height): 'roomy' | 'compact' | 'large' | 'tooSmall'`, `useDensity()` (resize listener, writes CSS variables `--pad`, `--gap`, `--strip-h`, `--history-h`, `--rail-col`, `--bar-h` on the root).
- `src/app/fullscreen.ts`: `requestFullscreen()` (best effort, swallows refusal), `toggleFullscreen()`, `useFullscreen()`.
- `src/app/WindowTooSmall.tsx` per design.md section 5.13.
Tests:
- `density.test.ts`: boundaries 647/648, 739/740, 1599x1000/1600x1000, 1599x1079, 1023x720, 1024x719, 1279x648, 1280x647.
- `fullscreen.test.ts`: refusal (rejecting promise) does not throw.
- `WindowTooSmall.test.tsx`: message, button name, button at least 120 px (class check).

### Task 6: Icons
**Status: Done. Notes: 24 icons, no extra "stop" or "external link" icon yet; add them in the task that needs them.**
Satisfies: R10.1, R10.2, R8.6, R13.1.
- `src/board/icons.tsx`: 24 inline SVG line icons (24 px grid, 2 px stroke, `currentColor`), all `aria-hidden`: pain, water, toilet, move, hot, cold, yes, no, wait, replies, needs, spell, again, help, mic, mic-off, type, cloud, cloud-off, fullscreen, settings, check, pause, warning.
Tests:
- `icons.test.tsx`: every icon renders an `svg` with `aria-hidden="true"` and no `<title>`; names list matches design.

### Task 7: Tile component
**Status: Done. Notes: `Board.tsx` only got the renamed tone props so the app still builds (`plain` and `quiet` became `plaque`, current page is `lit`). Its old 64 px and 72 px overrides stay until tasks 15 to 17 rewrite it. `Tile` also sets `min-h-[120px] min-w-[120px]` classes next to the CSS.**
Satisfies: R3.2, R3.3, R3.4, R4.1, R20.3, R20.4, R20.5, R12.2 (`pointerOnly`).
- Rewrite `src/board/Tile.tsx`: tones `plaque`, `brass`, `lit`, `danger`; states default, hovered, scanned, focused, chosen, current, disabled (design.md section 4); props `current`, `disabled`, `pointerOnly`, `icon`; dwell bar tone colours; 120 px minimum with no overrides; engine selection still funnels through `engine.select`.
- CSS classes in `theme.css` for the tones and states (`.plaque`, `.brass`, `.lit`, `.danger`, `.is-hovered`, ...).
Tests:
- `Tile.test.tsx`: renders each tone and state and asserts class names; `pointerOnly` has no `data-tile-id`; `current` renders the check badge and `aria-current="page"`; `disabled` sets `aria-disabled` and ignores clicks; chosen state lasts 600 ms (fake timers); click and Enter call `onSelect` once.
- Contrast rows 38 and 39 (ring underlay) are covered by task 2.

---

## B. Boundary fixes

### Task 8: Calibration source API (boundary fix 1)
**Status: Done. Notes: `getRawFrame` and `getFaceWidthFraction` stay public on the engine (TypeScript `private` would block `calibrationSource.ts`), and the boundary tests forbid calling them outside `src/input`. `attachPreview` also starts and stops the brightness sampler, so sampling runs only while a preview is attached. `CalibrationFlow` now takes a `source` prop. A new `CalibrationFlow.source.test.tsx` drives the screen through all five dots and the summary to show nothing changed for the user. The boundary test also reads files outside `src/` tests, so fakes cannot hide a violation.**
Satisfies: R22.1 to R22.4, R21.2.
- Add `src/input/brightness.ts` (`measureBrightness`, `BrightnessSampler`) and `src/input/calibrationSource.ts` (`CalibrationSource`, `createCalibrationSource(engine)`) per design.md section 10.1.
- Make `getVideoElement` private on the engine. Keep `getRawFrame` internal use only (the debug fix removes the last outside user in task 9).
- Update `CalibrationFlow` to take `CalibrationSource`, remove `measureBrightness`, the canvas, `videoEl`, and the `srcObject` copy; call `attachPreview` in an effect and the detach function on cleanup.
- Update `App.tsx` to build the source with `createCalibrationSource(engine)`.
Tests:
- `brightness.test.ts`: black, mid grey, white, and a half and half buffer; sampler starts on first subscriber, stops on last, samples at most 4 per second (fake timers).
- `calibrationSource.test.ts`: `getPositioning` hint text for lost face, small face, dark frame, good frame; `attachPreview` sets and clears `srcObject` on a fake element; two attaches then one detach keep the stream.
- `boundaries.input.test.ts`: reads every file outside `src/input` and fails on `drawImage`, `getImageData`, `captureStream`, `getUserMedia`, `srcObject`, `getVideoElement`; keeps the `@mediapipe/tasks-vision` import check.
- Existing calibration and engine tests still pass.

### Task 9: Debug snapshot (boundary fix 2)
**Status: Done. Notes: the overlay lives in `src/board/DebugOverlay.tsx` and gets everything from `input/useDebug.ts`. `getRawFrame` could not be made private (see task 8).**
Satisfies: R23.1 to R23.4.
- Add `src/input/debugSnapshot.ts` (`DebugSnapshot`, `buildDebugSnapshot`, low fps tracker) and `src/input/useDebug.ts` (`useDebugSnapshot(enabled)`, 5 updates per second, no subscription when disabled).
- Move the overlay to `src/board/DebugOverlay.tsx` reading only the snapshot; it renders nothing when `settings.debug` is false. Delete the old `DebugOverlay` from `Overlays.tsx`.
- Make `getRawFrame` private if nothing else uses it, and keep `EngineFrame.raw` inside `src/input`.
Tests:
- `debugSnapshot.test.ts`: rounding and `-` placeholders, `face` states, `fpsLow` false at 23 fps for 1.9 s and true at 2.1 s, resets when fps recovers.
- `useDebug.test.tsx`: no `engine.onFrame` subscription while disabled; subscribes when enabled; updates at most every 200 ms; unsubscribes on disable.
- `DebugOverlay.test.tsx`: absent from the DOM when disabled; rows present when enabled; LOW text with low fps.
- `boundaries.raw.test.ts`: fails if a file outside `src/input` contains `.raw` of an engine frame or `RawInputFrame`.

### Task 10: Profile schema, validators, migration (boundary fix 3, part 1)
**Status: Done. Notes: saved lists allow 100 items of 2000 characters (the old field limit) instead of the 24 x 120 in the first design, so migration never trims typed text. The version 1 upgrade and the IndexedDB load path are tested on `fake-indexeddb` in `profile.indexeddb.test.ts`.**
Satisfies: R24.1, R24.4, R24.5.
- Add `src/profile/settingsSchema.ts` with the validators moved from `settings/store.ts` (`parseSettings`, `parseSpeaker`, `listOf`, clamps) and `parseProfile`.
- Extend `src/profile/profile.ts`: `SpeakerProfile` v2 (design.md section 10.3), database version 2, `loadProfile` upgrades v1 records.
- Add `src/profile/migrate.ts`: `migrate(stored, legacy)` pure function with the five rules.
Tests (`migrate.test.ts`, `settingsSchema.test.ts`, with `fake-indexeddb` for the load path):
- Null stored gives defaults; v1 record keeps calibration, language, name, phrases.
- Legacy keys: all valid; settings valid and speaker corrupt JSON; usage with non-number values; every key missing.
- Language from legacy settings ends up in `profile.language`.
- Union of v1 phrases and legacy phrases, legacy first, no duplicates.
- Running `migrate` twice on its own output returns an equal profile.
- Legacy keys are not deleted by `migrate`; `legacyKeysCleared` flips only in the follow-up step (tested in task 11).
- Out of range numbers clamp; unknown enum values fall back per field.

### Task 11: Profile store, writer, hydration (boundary fix 3, part 2)
**Status: Done. Notes: the deletion rule is stricter than the first design. Legacy keys are deleted in the same start that migrated them, but only after the new profile is written and read back identical, and the profile is not marked migrated until then (design.md section 10.3). The store takes its backends as arguments, so the failure paths are tested without a real browser. A mutation check (skipping the comparison) made two failure tests fail, so they do guard it.**
Satisfies: R24.3, R24.5, R24.6, R24.7.
- Add `src/profile/profileStore.ts`: `get`, `update`, `subscribe`, `hydrate`, debounced writer (250 ms, `visibilitychange` and `pagehide` flush, one in-flight write, queued write), localStorage fallback under `planchette:profile:v2`, legacy key cleanup on the start after migration.
- `saveCalibration` and `loadCalibration` go through the store.
- `main.tsx` awaits `Promise.race([hydrate(), timeout(1500)])` before rendering; late hydration applies without overwriting edits made since.
Tests (`profileStore.test.ts`, fake timers, `fake-indexeddb`):
- Three edits within 250 ms produce one write with all three.
- A calibration save during a pending settings write keeps both.
- `pagehide` flushes immediately.
- IndexedDB throwing falls back to localStorage and the store still works.
- Hydration timeout: edit made before hydration resolves is kept, untouched fields take the stored value.
- Cleanup removes the three legacy keys only when `migratedFromLocalStorage` is true and the load succeeded.

### Task 12: Settings and usage move onto the profile (boundary fix 3, part 3)
**Status: Done. Notes: `useConversation` and `Board` now take `SpeakerData` (arrays), not the old text fields. `SettingsPanel` uses `useListDraft`. `structure.md` now lists all three boundary items as Holding. The new boundary tests are `src/test/boundaries.input.test.ts`, `boundaries.raw.test.ts` and `boundaries.storage.test.ts`.**
Satisfies: R24.1, R24.2, R24.8.
- Rewrite `src/settings/store.ts` as hooks over `profileStore`: `useSettings`, `updateSettings`, `useSpeaker`, `updateSpeaker`. Delete `SpeakerDetails` and `speakerStore`.
- `useConversation` reads and writes usage through the profile; delete its `localStorage` code.
- Import the `Language` type from `src/profile` in `src/voice` and `src/suggest`.
- Update `SettingsPanel` text fields to keep local drafts and commit parsed lists (design.md section 10.3).
- Update the structure.md "Broken" list: remove items 1, 2, 3 and the `Language` coupling.
Tests:
- `store.test.ts`: `updateSettings` updates the profile and notifies subscribers; `language` comes from the profile; invalid patches are clamped.
- `useConversation.test.tsx` (usage part): choosing a bank reply increments usage in the profile, an `ai-` reply does not.
- `boundaries.storage.test.ts`: fails on `localStorage` or `indexedDB` outside `src/profile`.
- Draft test: typing "Asha (daughter)," keeps the trailing comma while editing and commits `["Asha (daughter)"]`.

---

## C. The board

### Task 13: Planchette cursor
**Status: Done. Notes: the cursor is also shown for the mouse path (design.md section 14, row 4), so the test hides it only for no source and for switch scanning. It scales by 1.3 on large screens through the viewBox, so the rings scale with it. Pause bars are brass-200.**
Satisfies: R14.1 to R14.6.
- Restyle `PlanchetteCursor.tsx` per design.md section 6 (sizes by density, ring with underlay, frozen pause glyph, emergency ring), still moved by a transform without React state.
Tests:
- `PlanchetteCursor.test.tsx` with a fake engine: ring offset at progress 0, 0.25, 1; ring not drawn at 0; emergency ring independent; frozen sets opacity 0.45 and shows the pause glyph; hidden for mouse source and switch mode.
- Large density uses the 120x140 body.

### Task 14: Reply helpers and conversation status
**Status: Done. Notes: `speak()` now resolves `spoken`, `cancelled`, `unsupported` or `failed`, so `speakFailed` is set from those (it never rejected). Held replies wait for the progress ring through `engine.onFrame`.**
Satisfies: R9.4, R9.6, R9.2 (defer rule), R13.3 (failure state data).
- `src/board/replyFont.ts`: `replyFontStep(text)`.
- `src/board/replySource.ts`: `replySourceChip({ cloudOn, online, lastRequestOk })` returning `{ id, text }`.
- `useConversation`: expose `lastRequestOk`, `pendingSwap` (new replies wait while the progress ring is above 0, using the engine snapshot), `speaking` (from `onSpeakingChange`), `speakFailed`, `stop()`.
Tests:
- `replyFont.test.ts`: 0, 60, 61, 90 characters.
- `replySource.test.ts`: all eight combinations of the three inputs.
- `useConversation.test.tsx`: offline replies at once; late answer to an older question ignored; swap deferred while progress above 0 and applied when it returns to 0; `speakFailed` set when `speak` rejects; `stop` cancels speech.

### Task 15: Board shell, rail, strip, history
**Status: Done. Notes: `Board` shows `WindowTooSmall` below the minimum size. `Tile` gained `pressed` and `style`. The old 64 px and 72 px overrides are gone. Layout is CSS in `theme.css` driven by the density variables, and the board is `position: fixed`, so the page cannot scroll.**
Satisfies: R8.1 to R8.8, R13.4, R13.5, R4.2, R4.6, R20.3.
- Rewrite `Board.tsx` as composition. New `Strip.tsx` (partner words, interim, chip, mic error), `Rail.tsx` (ten tiles, order in R8.6, `aria-current`, Smart replies name), `HistoryStrip.tsx` (three lines, two in compact).
- Layout uses the density variables from task 5; no scrolling container anywhere in the board.
- Full screen tile uses `toggleFullscreen`. Mic and Smart replies tiles toggle the profile settings.
Tests:
- `Strip.test.tsx`: heard, interim italic, empty text, 400 character text clamped visually and complete in the status region, mic unsupported message.
- `Rail.test.tsx`: names and order, current page, `aria-pressed` on Mic and Smart replies, Smart replies accessible name for on and off.
- `HistoryStrip.test.tsx`: 0, 1, 3, 30 turns; labels "You" and "They"; list name.
- `Board.test.tsx`: page switching, rail present on replies and needs, absent on spell.

### Task 16: Replies and quick needs pages
**Status: Done. Notes: quick needs show a short word, not the sentence (design.md section 14, row 5). Smart replies swap with a 200 ms fade by mounting new tiles.**
Satisfies: R9.1 to R9.5, R10.1 to R10.3.
- `Replies.tsx`: 2x2 plaque tiles, source note, thinking ribbon, crossfade, status announcement "New replies".
- `Needs.tsx`: 3x3 brass tiles with icons, English and Hindi.
Tests:
- `Replies.test.tsx`: four tiles, source notes, ribbon while thinking, offline chip text in the strip, Hindi `lang` on tiles, font step class for a 90 character reply.
- `Needs.test.tsx`: nine tiles with the `PHRASES` text for en and hi; icons `aria-hidden`.
- Playwright (`board-replies`, `board-needs`, gallery states from task 30 are not ready yet): placeholder skipped until task 31.

### Task 17: Letter board
**Status: Done. Notes: the letter board message is kept by `Board`, so Back does not lose it.**
Satisfies: R11.1 to R11.6.
- `spellLayout.ts`: `spellLayout(columns, rows)` returns slots (`id`, `kind`, `col`, `row`, `span`) for 10x4 and 7x5 exactly as in design.md section 5.6.
- `Spell.tsx`: message bar with solid or blinking caret, predictions row, keys, symbols page, Speak lit or disabled, Back.
Tests:
- `spellLayout.test.ts`: no overlapping slots, every grid cell filled, 26 letters once each, slot counts 40 and 35, Back/Delete/More/Space/Speak present in both.
- `Spell.test.tsx`: typing builds the message; prediction completes the word; Speak disabled when empty, speaks and clears when not; More opens symbols and Back returns; empty prediction slots are not targets; long word keeps the full accessible name.
- Playwright (task 31 adds it to the matrix): all keys at least 120x120, no overflow at the five sizes.

### Task 18: Glance and scanning layouts
**Status: Done. Notes: I read `gestures.ts` first. The glance gesture selects whatever tile is under the pointer except in the central area, so the caregiver tiles must have no `data-tile-id` (they are `pointerOnly`). It is a single hold, so there is no highlighted state (design.md section 14, rows 1 to 3). No change to `gestures.ts` was needed.**
Satisfies: R12.1 to R12.4.
- First read `src/input/gestures.ts` and confirm the glance gesture selects by quadrant ids (`glance-tl`, `glance-tr`, `glance-bl`, `glance-br`) and ignores other tiles. If it does not, add the smallest filter plus a unit test there and note it in the PR.
- `Glance.tsx`: strip with five `pointerOnly` caregiver tiles, 2x2 quadrants with the gap rule, rest circle, lit quadrant caption.
- Scanning: the scanned state styling from task 7 is applied from `snap.scanTileId`; no cursor.
Tests:
- `Glance.test.tsx`: four `glance-*` tiles registered, caregiver tiles have no `data-tile-id`, rest circle present, lit quadrant shows the caption, More pages through items, Help reachable.
- `gestures.test.ts` addition only if the filter was needed.

### Task 19: Speaking state and type dialog
**Status: Done. Notes: Stop uses the new `stop` icon. `useFocusTrap` is in `src/app` so Settings can use it in task 25.**
Satisfies: R13.1 to R13.3, R8.5.
- Strip speaking state (label, sentence, three bars), page dim, rail "Stop" replacing "Say again", failure notice for 8 s.
- `TypeDialog.tsx`: modal with a text field (64 px), Enter submits through `partnerSaid`, Escape cancels, focus trap, focus returns to the Type tile.
Tests:
- `Strip.speaking.test.tsx`: speaking label and sentence, Stop cancels, failure notice appears and disappears after 8 s (fake timers).
- `TypeDialog.test.tsx`: Enter submits trimmed text, empty submit ignored, Escape closes, focus trap and return.
- Playwright later (task 31) checks Stop at least 120 px.

### Task 20: Face lost banner
**Status: Done. Notes: it is its own file, `FaceLostBanner.tsx`. The board dims through the `is-dimmed` class. `Overlays.tsx` keeps the emergency overlay and the loading screen until tasks 22 and 26.**
Satisfies: R15.1 to R15.3, R18.5.
- `FaceLostBanner.tsx` (own file): wood-950 panel, ember border, pause icon, two sentences, camera stopped extra line, page dim at 60 percent, never covering tiles from mouse or keyboard.
Tests:
- `FaceLostBanner.test.tsx`: appears when `faceWarning` and source is camera; not for mouse; exact text; camera stopped line when status is `error` while on the board; dim class set and removed when the warning clears.
- The input-engine tests for selection blocking while lost are unchanged and must pass.

---

## D. Onboarding

### Task 21: Camera permission states
**Status: Done. Notes: the camera screen takes `request`, `userAgent` and `autoRequest` props so tests need no browser. After a model error, Try again opens the camera screen with `autoRequest`, because the permission is already given.**
Satisfies: R6.1 to R6.6.
- `browserSteps.ts`: `stepsForBrowser(userAgent)`.
- Rewrite `CameraPermission.tsx` for intro, asking, denied, no-camera, in-use, unknown, with the shared frame (design.md section 5.9), buttons 120 px, `Use the mouse instead` and `Back` always present (moved into the component).
Tests:
- `browserSteps.test.ts`: Chrome, Edge, Firefox, Safari, unknown agents.
- `CameraPermission.test.tsx` with a fake `requestCamera`: each of the six states, the three error headings differ, `asking` disables buttons and has a status role, retry calls `requestCamera` again without reload, no-camera puts "Use the mouse instead" first.

### Task 22: Loading, model error, app screen flow
**Status: Done. Notes: the profile hydration gate was already in `main.tsx` (task 11). The density gate covers every screen except the landing page. The landing page is stubbed in `App.flow.test.tsx` (section F).**
**Status: Done. Notes: the profile hydration gate was already in main.tsx (task 11). The density gate covers every screen except the landing page. The landing page is stubbed in App.flow.test.tsx (section F).**
Satisfies: R6.7, R6.8, R4.4, R4.5, R5.3 (hand off).
- `LoadingScreen.tsx` (own file) with the ring and reduced motion static ring; model error screen (Try again, mouse).
- `App.tsx`: screens flow landing, camera, loading, calibrate, board; density gate (`WindowTooSmall`); profile hydration gate; Start requests full screen.
Tests:
- `LoadingScreen.test.tsx`: status text, ring has the reduced motion class.
- `App.flow.test.tsx` with a fake engine: landing to camera; camera granted to loading to calibrate when no saved calibration; to board when saved; model error shows both buttons; mouse path reaches the board; too small viewport shows `WindowTooSmall`.

### Task 23: Calibration screens
**Status: Done. Notes: copy follows design.md 5.10 (Calibrated, Accept and start, Dot 2 of 5), so assertions in `CalibrationFlow.source.test.tsx` that checked the old words were updated. `calibration.ts` is untouched.**
**Status: Done. Notes: copy follows design.md 5.10 (Calibrated, Accept and start, Dot 2 of 5), so two assertions in CalibrationFlow.source.test.tsx that checked the old words were updated. isPoseStable and the rest of calibration.ts are untouched.**
Satisfies: R7.1 to R7.8.
- Rewrite `CalibrationFlow.tsx` visuals: positioning step, dot step (96 px dot, ring, pips, instruction, hint after 10 s, face lost), summary (verdict, diagram, numbers, Accept, Redo), Back to positioning. Calibration logic in `src/input/calibration.ts` is untouched.
Tests (`CalibrationFlow.test.tsx`, fake `CalibrationSource`, fake timers):
- Positioning: hint text, quality label, Start and Skip.
- Dots: progress ring offsets at 0, 0.5, 1; pips check marks after each recorded dot; five dots complete the flow.
- Face lost pauses ring and shows the message; resumes.
- Hint appears after 10 s without a reached dot and not before.
- Summary usable: Accept calls `saveCalibration` then `onComplete`; not usable: Accept disabled, alert text, Redo first; Redo clears and returns to dot 1.

---

## E. Settings and emergency

### Task 24: Settings controls
**Status: Done. Notes: `ChoiceCard` is used through `ChoiceGroup`, which owns the radio semantics and arrow keys. Sizes come from CSS classes (`.ctl-card`, `.ctl-step`, `.ctl-step-btn`, `.ctl-picker`), checked by class in `controls.test.tsx`.**
Satisfies: R16.3, R16.4, R4.1.
- `src/settings/controls.tsx`: `ChoiceCard`, `SwitchRow`, `StepSlider`, `StepPicker`, `SectionHeader`, each at least 120 px in its smaller dimension and operable by mouse, keyboard and switch.
Tests (`controls.test.tsx`):
- `SwitchRow`: `role="switch"`, `aria-checked`, click, Space, Enter toggle; text On or Off.
- `StepSlider`: `-` and `+` step by the given amount and clamp; typing in the native range updates; value text updates.
- `ChoiceCard`: radio semantics, arrow keys move selection, selected shows the word "Selected".
- `StepPicker`: wraps at the ends; empty list shows the message.
- Each control root has the `min-h-[120px]` class (or CSS variable equal to 120).

### Task 25: Settings dialog
**Status: Done. Notes: the body scroll (`overflow-y: auto`, `overflow-x: hidden`) and the 64 px text fields are CSS classes (`.settings-body`, `.ctl-field`). Speaker fields are covered in `SettingsPanel.speaker.test.tsx`. The Playwright part stays in task 31.**
Satisfies: R16.1, R16.2, R16.5 to R16.8, R4.2.
- Rewrite `SettingsPanel.tsx` as a full screen dialog (design.md section 5.11) with sticky header, six sections plus Leave, text fields at 64 px, storage blocked notice, focus trap, Escape, focus return.
Tests:
- `SettingsPanel.test.tsx`: sections in order; each setting writes through `updateSettings`; language cards switch voice list; debug switch toggles `settings.debug`; text fields commit drafts; storage blocked notice when the profile reports fallback failure; focus lands in the dialog, Escape closes and focus returns to the opener.
- Playwright (task 31): no horizontal overflow and targets at least 120 px at the five sizes for each section state.

### Task 26: Emergency overlay
**Status: Done. Notes: the stop button size is `.alert-stop` (600 x 160) and the pulse is `.alarm-bg` (2000 ms), static alarm-a under reduced motion. Escape does not clear the alert. `Overlays.tsx` is deleted and `boundaries.raw.test.ts` checks it stays gone.**
Satisfies: R17.1 to R17.5.
- `EmergencyOverlay.tsx` (own file, delete from `Overlays.tsx`): layout in design.md section 5.12, 160 px stop button, icon, alarm pulse class, focus trap, alertdialog roles, speech every 6 s in the chosen language.
- Delete `Overlays.tsx`.
Tests:
- `EmergencyOverlay.test.tsx`: renders English and Hindi text; speech called at 0 and 6 s (fake timers) and stops on clear; stop button focused on open and click calls `engine.clearEmergency`; Tab stays inside; head cursor cannot dismiss (stop button has no `data-tile-id`).
- Contrast rows 42 to 44 are in task 2.

---

## F. Landing and errors

### Task 27: Landing page
**Status: Done. Notes: `Landing` now takes one `onStart`; the mouse path is only on the camera screen (R5.3), so `App.flow.test.tsx` (stub and the mouse path test), `tests/e2e/helpers.ts` and both screenshot specs click Start, then Use the mouse instead. Assertions are unchanged. The three figures in `landingFacts.ts` are shown as written; the four unsourced figures of the old page and the "Built for real life" section are gone (design.md 5.8 lists no such section). The gap title no longer implies a figure. The source link arrow is drawn inline in `Landing.tsx`: adding it to `icons.tsx` would change the design icon count that `icons.test.tsx` asserts. The 16 px Playwright check is no longer fixme. Screenshots: `tests/screenshots/landing.shots.ts`.**
Satisfies: R5.1 to R5.6.
- Rewrite `Landing.tsx` per design.md section 5.8: one screen hero, one Start button (sub label), role lines, privacy line, dial, below the fold sections without a second start button. Render figures only from `src/app/landingFacts.ts`, each with its source link (R5.5, design.md section 12 question 4). Do not add figures until the product owner supplies the verified figures and URLs; the file starts empty.
- Dial reduced motion: spelled word, resting planchette.
Tests:
- `Landing.test.tsx`: exactly one button named Start; button class gives at least 320x120; one `h1`; landmarks; each figure from `landingFacts.ts` renders with a source link (`href`, `rel` noopener noreferrer, 120 px box), an entry without a URL does not render, an empty file renders no figure; dial has a text alternative; reduced motion (mocked `matchMedia`) shows the full word and no timers.
- Playwright (task 31): first viewport contains h1 and Start at the three sizes; `scrollWidth <= innerWidth`.

### Task 28: Error screens
**Status: Done. Notes: the restart button uses the new `.plate-btn.is-tall` (320 x 160), because unlayered theme rules beat a Tailwind `min-h`. `ErrorBoundary` takes an optional `onRestart` (default: reload) since jsdom cannot spy on `location.reload`. The strip already showed recognition errors in ember on the wood-950 chip with the `mic-off` icon; `Strip.errors.test.tsx` pins that and checks Type stays enabled.**
Satisfies: R18.1, R18.3, R18.4.
- Restyle `ErrorBoundary.tsx` (160 px restart button).
- Strip shows speech recognition errors (ember on wood-950 with an icon) and keeps Type available.
Tests:
- `ErrorBoundary.test.tsx`: renders the three texts and the button after a child throws; button at least 120 px; reload called on click.
- `Strip.errors.test.tsx`: unsupported and error messages shown, Type tile still present.

---

## G. Keyboard and gallery

### Task 29: Keyboard navigation and Space handling
Satisfies: R20.1, R20.2, R20.4, R20.5.
- `useGridNav.ts`: arrow keys move focus to the nearest focusable tile in that direction by geometry, within the current page and rail; Enter activates; no wrap surprises (no movement when nothing is in that direction).
- Make Space select exactly once: engine switch handler ignores the keydown when the focused element is a tile button; the button's own activation handles it. (This touches `inputEngine.ts` key handling; add the test first.)
- "Chosen: <text>" announcement in the status region for every selection source.
Tests:
- `useGridNav.test.tsx`: a mocked 2x2 plus rail rectangle layout; each arrow direction picks the expected tile; edges stay.
- `inputEngine.space.test.ts`: Space with focus on a tile fires one selection; Space with no focus fires the hovered or scanned tile; Space in a text field fires nothing (existing R7.2).
- Playwright keyboard script is in task 32.

### Task 30: Dev gallery
Satisfies: R25.1.
- `src/app/Gallery.tsx` with a fake engine, fake `CalibrationSource`, fake conversation and fixed profile; renders every state id in design.md section 8 from `?state=`, optional `w` and `h` for a fixed frame. Loaded with `import.meta.env.DEV` and dynamic import only.
- Route: `main.tsx` shows the gallery when `location.pathname === '/gallery'` in dev.
Tests:
- `gallery.test.ts`: the state id list equals the list in design.md section 8 (read from a shared constant); every id renders without throwing (render each in jsdom).
- `build.test.ts` (after build): `dist/` has no file containing the text `Gallery`.

---

## H. End to end

### Task 31: Playwright layout, overflow and target size
Satisfies: R4.1, R4.2, R4.6, R5.1, R16.7, R10.3, R11.6 (layout parts).
- `tests/e2e/layout.spec.ts`: for every gallery state and each of the five viewport projects:
  - `scrollWidth <= innerWidth` always; `scrollHeight <= innerHeight` for every state except `landing-scrolled` and settings (internal scroll only, assert the dialog body has `overflow-y: auto` and the document does not scroll).
  - Every `button`, `[role=button]`, `[data-tile-id]`, `a`, `[role=switch]`, choice card and slider step button has `min(width, height) >= 120` (inputs of type text, textarea and the allowlist in R16.6 excepted, measured on the interactive ancestor for radios and checkboxes).
  - Board geometry: reply tiles, need tiles and rail tiles match design.md section 5.2 within 2 px at the five sizes.
  - Spell grid: 10x4 at 1366 and 1920 widths, 7x5 at 1024 widths; cell sizes at least 120 x 120.
  - Landing: exactly one Start button inside the first viewport at the three sizes.
  - `window-too-small` at 1000x700 shows the message and no board.
- Screenshot capture for each state and size into `test-results/screens/` (no baseline compare).

### Task 32: Playwright motion, network, accessibility, keyboard
Satisfies: R2.2, R19.2, R19.3, R19.4, R20.1 to R20.6, R21.1, R21.3.
- `tests/e2e/motion.spec.ts`: with `reducedMotion: 'reduce'`, every gallery state has `document.getAnimations().length === 0`; the alarm background colour is identical across 3 s; the progress ring still changes when a fake engine advances progress. Without reduced motion, no running animation is infinite with duration under 333 ms.
- `tests/e2e/privacy.spec.ts`: every request origin equals the app origin across landing, camera, board (mouse path), settings; `POST /api/suggest` bodies contain only the schema text fields.
- `tests/e2e/a11y.spec.ts`: axe on every gallery state (zero serious or critical), every `[data-tile-id]` has an accessible name, `lang` set for Hindi states, focus visible check by computed outline on focused tiles.
- `tests/e2e/keyboard.spec.ts`: Tab reaches every rail tile; arrows move to the nearest tile; Enter selects; Space selects once; settings opens, traps focus, Escape returns focus; emergency stop reachable by keyboard.

### Task 33: Playwright integration (migration and flows)
Satisfies: R24.4, R24.5, R5.3, R6.2, R17.1, R9.4.
- `tests/e2e/migration.spec.ts`: seed `planchette:settings:v1`, `planchette:speaker:v1`, `planchette:usage:v1` before load; open settings and see the seeded values; reload and see them again; confirm the legacy keys still exist after the first load and are gone after the second; seed a v1 IndexedDB profile with calibration and confirm it survives.
- `tests/e2e/flow.spec.ts` (mouse path): landing Start, camera screen "Use the mouse instead", board; type a partner sentence, see four replies, choose one, see it in the history; toggle Smart replies off and see the offline chip text; open Call for help and see the emergency overlay, stop it.
- If `tests/e2e/fixtures/face.y4m` exists, add `camera.spec.ts` using Chromium fake device flags: camera screen reaches the positioning step; face lost banner appears when the fake video ends. Otherwise leave a skipped test with the reason.

### Task 34: Manual review and documentation
Satisfies: R20.6 (manual part), R25.2.
- Screen reader pass (NVDA or Narrator) over landing, camera denied, board, settings, emergency. Record findings and fixes in the PR description.
- Review gallery screenshots at the three sizes with the requester.
- Update `README.md` (design system summary, gallery route, test commands) and `structure.md` (new files, boundary status all holding, "Not present yet" list).
- Run `npm run build`, `npm test`, `npm run e2e` and report the results.
Tests:
- All suites green. The three boundary tests (tasks 8, 9, 12) pass with no allowlist entries.
