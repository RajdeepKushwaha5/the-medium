# Requirements: input-engine

## R1. Camera permission

**R1.1** WHEN the user opens the app for the first time, THE SYSTEM SHALL request camera permission and display a clear, friendly explanation of why the camera is needed before the browser prompt appears.

**R1.2** WHEN camera permission is denied by the user, THE SYSTEM SHALL show an error screen with a plain-language message and short, browser specific steps to re-allow the camera (browsers do not let a page open their settings), plus a retry button.

**R1.3** WHEN no camera device is found on the system, THE SYSTEM SHALL show a distinct error message identifying that no camera is available, separate from the permission-denied message.

**R1.4** WHEN the camera stream cannot be opened because it is already in use by another application, THE SYSTEM SHALL show an error message that names the cause and suggests closing the other application.

**R1.5** WHEN a camera error is shown, THE SYSTEM SHALL allow the user to retry without reloading the page.

---

## R2. FaceLandmarker initialisation

**R2.1** WHEN the camera stream is available, THE SYSTEM SHALL initialise FaceLandmarker on the main thread with the GPU delegate, `runningMode: "VIDEO"`, `outputFaceBlendshapes: true`, and `outputFacialTransformationMatrixes: true`.

**R2.2** WHEN the GPU delegate fails to initialise, THE SYSTEM SHALL fall back to the CPU delegate automatically and log a console warning. No error shall be shown to the user unless both delegates fail.

**R2.3** WHEN both GPU and CPU delegates fail, THE SYSTEM SHALL display a friendly error screen and stop the input engine.

**R2.4** WHEN FaceLandmarker is initialised, THE SYSTEM SHALL start a `requestAnimationFrame` loop that calls `detectForVideo` on every frame where `video.currentTime` has advanced.

---

## R3. Head pose extraction and pointer mapping

**R3.1** WHEN a FaceLandmarker result contains a `facialTransformationMatrixes` entry, THE SYSTEM SHALL extract yaw and pitch from the 4x4 matrix and discard roll for pointer purposes. Yaw SHALL be sign corrected for the mirrored preview so turning the head to the speaker's right moves the cursor right on screen.

**R3.2** WHEN yaw and pitch values are extracted, THE SYSTEM SHALL pass each axis independently through a One Euro filter with starting values `minCutoff = 1.0`, `beta = 0.007`, and `dCutoff = 1.0`.

**R3.3** WHEN the filtered head pose changes by less than the dead zone (5 percent of the calibrated range) since the last cursor update, THE SYSTEM SHALL hold the cursor still, so tremor and breathing do not move it. Larger changes move the cursor normally, including back to the centre.

**R3.4** WHEN the filtered head pose is outside the dead zone, THE SYSTEM SHALL map the pose linearly to a normalised cursor position (0 to 1 on each axis) using the calibrated head range, clamped to the screen edges.

**R3.5** WHEN the calibrated head range has not yet been set, THE SYSTEM SHALL use a sensible default range so the board is usable immediately.

---

## R4. Blink score extraction

**R4.1** WHEN a FaceLandmarker result contains `faceBlendshapes`, THE SYSTEM SHALL read `eyeBlinkLeft` and `eyeBlinkRight` scores.

**R4.2** WHEN reading blink scores, THE SYSTEM SHALL use `eyeBlinkLeft` and `eyeBlinkRight` as they are. Only the on screen preview is mirrored (CSS); the tracker reads the raw video and MediaPipe already labels eyes from the subject's point of view.

**R4.4** WHEN deciding whether an eye is closed, THE SYSTEM SHALL compare the score against the speaker's calibrated threshold, not a fixed 0.5, because drooping eyelids (common in ALS) raise the open eye score.

**R4.3** WHEN blink scores are ready, THE SYSTEM SHALL emit a normalised blink value per eye in the range 0.0 (open) to 1.0 (closed) on every frame.

---

## R5. Calibration

**R5.0** WHEN calibration starts, THE SYSTEM SHALL show a small mirrored camera preview with a face guide and plain hints ("move a little closer", "more light please", "face the screen") until a face is detected at a usable size, so the caregiver can position the camera.

**R5.1** WHEN calibration is started, THE SYSTEM SHALL display a 5-point calibration sequence (centre, top-left, top-right, bottom-left, bottom-right) with a glowing dot at each target position.

**R5.2** WHEN the speaker points their head at a calibration dot and the pose stays stable (low variance) for 1 second, THE SYSTEM SHALL record the averaged head yaw and pitch at that point. The centre point is the neutral pose.

**R5.3** WHEN all 5 points are recorded, THE SYSTEM SHALL compute the speaker's comfortable head range as the bounding box of the recorded poses and save it to the profile.

**R5.4** WHEN calibration is in progress, THE SYSTEM SHALL passively record the speaker's natural blinks (people blink every few seconds without being asked; asked blinks are not natural) and the open eye baseline score.

**R5.5** WHEN calibration ends, THE SYSTEM SHALL set the closed eye threshold between the open baseline and fully closed, and the long-blink hold to the larger of 400 ms and 2x the median natural blink, and save both to the profile. WHEN fewer than 3 natural blinks were seen, THE SYSTEM SHALL use safe defaults.

**R5.6** WHEN calibration completes, THE SYSTEM SHALL show a summary of the learned range and threshold, and allow the caregiver to accept or redo it.

**R5.7** WHEN saved calibration data exists in the profile, THE SYSTEM SHALL load it on startup without requiring recalibration.

---

## R6. Selection modes and gesture interface

**R6.1** WHEN a selection mode is active, THE SYSTEM SHALL route pointer and blink events through a single `SelectionGesture` interface that exposes `onFrame(state: InputState): SelectionEvent | null`, so new gestures can be added without changing call sites.

**R6.2 Dwell mode.** WHEN dwell mode is selected and the cursor rests on the same tile for the configured dwell duration (default 1000 ms, adjustable 500 to 3000 ms), THE SYSTEM SHALL emit a selection event for that tile, showing a filling progress ring while it waits.

**R6.3 Long-blink mode.** WHEN long-blink mode is selected and a blink score exceeds the threshold and is held for the calibrated long-blink duration, THE SYSTEM SHALL emit a selection event for the tile that was under the cursor at the moment the eyes began to close (the head often dips during a blink, so the tile at the end of the blink is not reliable). Both eyes must be closed, and natural blinks SHALL never select.

**R6.4 Glance mode.** WHEN glance mode is selected, THE SYSTEM SHALL divide the board into four quadrant targets. WHEN the cursor enters a quadrant and dwells for a short period, THE SYSTEM SHALL highlight it. WHEN the cursor then returns to centre and dwells briefly, THE SYSTEM SHALL emit a selection event for the highlighted quadrant.

**R6.6** WHEN a selection is emitted, THE SYSTEM SHALL give clear feedback (tile flash and a soft sound) and SHALL NOT select the same tile again until the cursor has left it or 1.5 s have passed, so one look never triggers twice.

**R6.7** WHEN the cursor is over a tile, THE SYSTEM SHALL keep that tile hovered until the cursor moves beyond its edge by a small margin (sticky targets), so small drift at a tile border does not reset dwell.

**R6.5** WHEN the caregiver changes the selection mode in settings, THE SYSTEM SHALL switch to the new gesture implementation without reloading the page.

---

## R7. Space-bar switch fallback

**R7.1** WHEN switch scanning is enabled (or head tracking is unavailable), THE SYSTEM SHALL highlight tiles one after another at an adjustable pace and select the highlighted tile when the space bar is pressed, allowing full board use with a single switch and no head tracking. WHEN head tracking is active, the space bar SHALL select the tile under the cursor.

**R7.2** WHEN the space bar switch is used, THE SYSTEM SHALL not interfere with any focused text input field.

---

## R8. Face-lost detection

**R8.1** WHEN FaceLandmarker returns no face in a result frame, THE SYSTEM SHALL mark the input state as `faceLost`.

**R8.2** WHEN the input state is `faceLost` for more than 300 ms, THE SYSTEM SHALL freeze the cursor at its last position and display a visible warning on the board.

**R8.3** WHEN the input state is `faceLost`, THE SYSTEM SHALL block all selection events from dwell, long-blink, and glance modes.

**R8.4** WHEN FaceLandmarker detects a face again after a `faceLost` state, THE SYSTEM SHALL clear the warning, reset the filters and all gesture timers, and allow selection again only after the face has been stable for 300 ms.

**R8.5** WHEN the browser tab is hidden, THE SYSTEM SHALL pause detection and resume it when the tab is visible again.

---

## R9. Debug overlay

**R9.1** WHEN the debug overlay is toggled on (via a keyboard shortcut or settings flag), THE SYSTEM SHALL display a non-intrusive overlay showing: current fps, filtered yaw, filtered pitch, blink scores for each eye, active selection mode, and face-lost status.

**R9.2** WHEN fps drops below 24 and is sustained for more than 2 seconds, THE SYSTEM SHALL highlight the fps value in the overlay as a warning.

**R9.3** WHEN the debug overlay is toggled off, THE SYSTEM SHALL remove all overlay elements from the DOM.
