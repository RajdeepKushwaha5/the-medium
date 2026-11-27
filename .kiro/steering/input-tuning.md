---
inclusion: fileMatch
fileMatchPattern: 'src/input/**'
---

# Input tuning

## Smoothing
- Apply a **One Euro filter** to head pose (x and y independently).
- Starting values: `minCutoff = 1.0` (lower reduces jitter at rest, higher allows faster movement), `beta = 0.05` (higher reduces lag during fast movement; larger than the classic 0.007 because our input is degrees, not pixels), `dCutoff = 1.0` (smoothing on the speed signal itself, leave at 1.0).
- Tune `minCutoff` down first if the cursor trembles at rest; raise `beta` if it lags behind fast head movements.

## Dead zone
- Ignore head pose within a small radius (about 5 percent of the calibrated range) of the neutral point so tremor and breathing do not drift the cursor.

## Blink thresholds
- A blink is scored from the blendshape value (labels used as they are, no swap). Typical values: eye "closed" above 0.5, deliberate long blink above 0.5 held for 400 ms or more.
- Calibration must capture the speaker's natural blink duration and set the long-blink hold time to at least 1.5x their natural blink.

## Tuning rules
- Expose every constant above as a named export with a comment, never a magic number inline.
- Tuning changes go through calibration data in the profile, not hardcoded per user.
- If the debug overlay shows sustained fps below 24, revisit main-thread load before adding a Web Worker (worker is the last resort).
