# Tasks: input-engine

---

## Task 1: Scaffold the Vite + React 19 + TypeScript strict + Tailwind v4 app

No requirements dependency (prerequisite for all other tasks).

- Initialise a Vite project with the React TypeScript template.
- Configure `tsconfig.json` with `strict: true`, `noImplicitReturns: true`, and path aliases (`@/` to `src/`).
- Install and configure Tailwind v4.
- Create `src/app/theme.css` with CSS variable stubs for `--color-wood`, `--color-brass`, `--color-ember`, `--color-glow`.
- Create `src/app/App.tsx` with a placeholder root component.
- Install Vitest and configure it for co-located `*.test.ts` files.
- Install Playwright and add a minimal `tests/e2e/` directory.
- Verify the dev server starts and the production build succeeds.

---

## Task 2: Camera acquisition and permission errors (R1)

Covers: R1.1, R1.2, R1.3, R1.4, R1.5.

- Implement `src/input/camera.ts`: request `getUserMedia`, return the stream or a typed error.
- Define a `CameraError` union type with variants `PermissionDenied`, `NoCameraFound`, `CameraInUse`, `Unknown`.
- Implement a React component in `src/onboarding/` that shows the pre-prompt explanation, then renders the correct friendly error screen for each variant with browser specific re-allow steps and a retry button.
- Vitest: unit test the error variant mapping from `DOMException` names to `CameraError` types.

---

## Task 3: FaceLandmarker initialisation with GPU and CPU fallback (R2)

Covers: R2.1, R2.2, R2.3, R2.4.

- Copy the MediaPipe WASM files and `face_landmarker.task` into `public/` and load them from there (no CDN).
- Extend `src/input/camera.ts` to initialise FaceLandmarker with `delegate: "GPU"` after the stream is acquired.
- Pause detection when the tab is hidden (R8.5).
- On GPU failure, retry with `delegate: "CPU"` and log a console warning.
- On double failure, emit a `FaceLandmarkerError` and show a friendly error screen.
- Start the `requestAnimationFrame` loop, calling `detectForVideo` only when `video.currentTime` has advanced since the last frame.
- Vitest: unit test the fallback logic using a stub that rejects on GPU and resolves on CPU.

---

## Task 4: Head pose and blink extraction (R3.1, R4.1, R4.2, R4.3)

Covers: R3.1, R4.1, R4.2, R4.3.

- Implement `src/input/faceTracking.ts`.
- Extract yaw and pitch from the 3x3 rotation part of `facialTransformationMatrixes[0].data` using the formulas in design.md (confirm element order with Context7 first). Negate yaw for the mirrored preview.
- Read `eyeBlinkLeft` and `eyeBlinkRight` from `faceBlendshapes[0].categories`.
- Use the left and right scores as labelled (no swap; only the preview is mirrored).
- Emit `RawInputFrame` on every frame; set `faceLost: true` when no face is returned.
- Vitest: build rotation matrices from known yaw and pitch and check the extracted angles and signs; test that left/right scores keep their labels.

---

## Task 5: One Euro filter and pointer mapping (R3.2, R3.3, R3.4, R3.5)

Covers: R3.2, R3.3, R3.4, R3.5.

- Implement `src/input/pointer.ts`.
- Implement a `OneEuroFilter` class with parameters `minCutoff`, `beta`, `dCutoff` as named constants.
- Apply the filter to yaw and pitch independently.
- Apply the dead zone as a change threshold (R3.3): hold still for changes under 5 percent of the range; clamp to the screen.
- Build the engine as a subscribe store outside React; move the cursor with a CSS transform on a ref (see design.md).
- Map filtered pose to normalised cursor position using calibrated range; use default range when calibration is absent.
- Freeze cursor and set `frozen: true` when `faceLost` is true.
- Vitest: test the One Euro filter with a constant input (should converge), a step input (should not over-smooth), and a jittered input (should suppress small noise). Test dead zone hold. Test face-lost freeze.

---

## Task 6: Five-point calibration (R5)

Covers: R5.1, R5.2, R5.3, R5.4, R5.5, R5.6, R5.7.

- Implement `src/input/calibration.ts`.
- Implement the 5-point calibration sequence UI in `src/onboarding/`.
- Add the positioning step with face guide and hints (R5.0).
- Record pose only when stable for 1 s, and average it (R5.2).
- Passively record natural blinks and the open eye baseline; set the closed threshold and long-blink hold per R5.5, with safe defaults.
- Compute head range bounding box from the 5 recorded poses.
- Save `CalibrationData` to the profile via `src/profile/profile.ts`.
- Load saved calibration on startup.
- Vitest: unit test the threshold and hold computation (including a droopy eyelid baseline and the fewer-than-3-blinks default) and the range bounding-box computation.

---

## Task 7: Gesture interface and dwell mode (R6.1, R6.2)

Covers: R6.1, R6.2.

- Define the `SelectionGesture` interface and `GestureInputState` / `SelectionEvent` types in `src/input/gestures.ts`.
- Implement tile hit testing with `data-tile-id` and sticky hysteresis (R6.7).
- Implement `DwellGesture`: emits a selection event after the cursor rests on the same tile for the configured time (default 1000 ms), exposing progress for a ring.
- Implement the shared cooldown and selection feedback (R6.6).
- Register dwell as the default gesture.
- Vitest: unit test the dwell timer, including that it resets when the cursor leaves the tile and that it emits no event when `pointer.frozen` is true.

---

## Task 8: Long-blink selection mode (R6.3)

Covers: R6.3.

- Implement `LongBlinkGesture` using the calibrated threshold and hold; it selects the tile hovered when the eyes started closing.
- Register it in the gesture map in `gestures.ts`.
- Vitest: unit test the blink classifier (open, closed, long-blink) with values around the threshold; test that a natural blink never selects, that the start-of-blink tile is used, and that no event fires when frozen.

---

## Task 9: Four-target glance mode (R6.4, R6.5)

Covers: R6.4, R6.5.

- Implement `GlanceGesture`: quadrant highlight on dwell, confirm on return to centre.
- Register it in the gesture map.
- Handle mode switching at runtime without page reload.
- Vitest: unit test the two-step state machine (highlight, confirm, cancel on face-lost).

---

## Task 10: Space-bar switch fallback (R7)

Covers: R7.1, R7.2.

- Implement switch scanning: highlight tiles in order at an adjustable pace; space selects the highlighted tile. With head tracking active, space selects the hovered tile.
- Guard against firing when focus is on a text input.
- Vitest: unit test that space emits a selection event and that it is suppressed when a text input is focused.

---

## Task 11: Face-lost detection, freeze and warning (R8)

Covers: R8.1, R8.2, R8.3, R8.4.

- Face-lost flag already emitted by `faceTracking.ts` (Task 4). Wire it through `pointer.ts` (Task 5).
- In the board shell, subscribe to `PointerState.frozen` and render a visible warning overlay after 300 ms.
- Confirm all gesture implementations (Tasks 7, 8, 9) suppress events when frozen.
- Vitest: test that selection is blocked as soon as `faceLost` is true, the warning appears after 300 ms, and selection resumes only after 300 ms of stable face with timers reset.

---

## Task 12: Debug overlay (R9)

Covers: R9.1, R9.2, R9.3.

- Implement the debug overlay component, reading fps, yaw, pitch, blink scores, gesture mode, and face-lost status.
- Toggle via a keyboard shortcut (e.g. `Ctrl+Shift+D`) and a settings flag.
- Highlight fps in the overlay when it drops below 24 and is sustained for more than 2 seconds.
- Unmount the overlay from the DOM when hidden.
- Vitest: test the sustained-low-fps detection logic.

---

## Task 13: Input lab page to verify everything end to end

Covers: R1 to R9 in a real browser.

- Add a `/lab` route with the camera flow, calibration, a 2 by 3 grid of large tiles, the planchette cursor, a mode switcher (dwell, long blink, glance, switch scanning) and the debug overlay.
- Show the last selected tile in large text so a person can test with a real webcam.
- Run `npm run build` and `npm test`, then open `/lab` to confirm it works before the board spec starts.

