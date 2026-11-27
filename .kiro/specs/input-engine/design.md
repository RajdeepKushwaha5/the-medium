# Design: input-engine

## Data flow

```
Camera (getUserMedia)
        |
        v
  camera.ts
  Acquires stream, creates HTMLVideoElement,
  initialises FaceLandmarker (GPU delegate,
  CPU fallback). Starts rAF loop.
        |
        v (detectForVideo result, every frame)
  faceTracking.ts
  Extracts yaw + pitch from the 3x3 ROTATION part of
  facialTransformationMatrixes[0].data (not column 3, which is translation).
  Reads eyeBlinkLeft, eyeBlinkRight from blendshapes.
  No left/right swap: the tracker sees raw, unmirrored video.
  Emits: RawInputFrame { yaw, pitch, blinkLeft, blinkRight, faceLost }
        |
        v
  pointer.ts
  One Euro filter on yaw and pitch (per axis).
  Dead zone check.
  Maps filtered pose to normalised cursor { x, y } using calibrated range.
  Emits: PointerState { x, y, frozen }
        |
        v
  gestures.ts
  Receives PointerState + blink scores every frame.
  Runs the active SelectionGesture implementation.
  Emits: SelectionEvent | null
        |
        +-------> board, suggestion tiles, quick needs
        |
        v
  Debug overlay (reads RawInputFrame + PointerState, fps counter)
```

### Face-lost path
```
faceTracking.ts detects no face
        |
        v
  RawInputFrame.faceLost = true
        |
        v
  pointer.ts freezes cursor (holds last position)
  gestures.ts suppresses all SelectionEvents
        |
        v
  UI shows "face lost" warning
```

---

## Head pose from the matrix

`facialTransformationMatrixes[0].data` is a 16 element array. Confirm its element order (row or column major) with Context7 before coding. With R as the 3x3 rotation:

- yaw = atan2(R[0][2], R[2][2])
- pitch = asin(-R[1][2]), clamped to [-1, 1] before asin
- roll = atan2(R[1][0], R[1][1]), unused

Unit tests build rotation matrices from known angles and check the round trip, including sign. Yaw is then negated for the mirrored preview.

## Hover hit testing

Tiles register themselves with `data-tile-id`. Each frame the engine converts the normalised pointer to pixels, finds the tile with `document.elementFromPoint`, then applies sticky hysteresis (R6.7). `hoveredTileId` in `GestureInputState` comes from this step.

## Rendering at frame rate

The engine is a plain TypeScript store with `subscribe`, outside React. The planchette cursor moves by writing a CSS transform to a ref every frame, never through React state, so the board does not re-render 30 to 60 times a second. React components subscribe only to low frequency changes (hovered tile, selection, face lost, mode).

## Assets and privacy

The MediaPipe WASM files and `face_landmarker.task` model are served from `public/` (self hosted, no CDN), so the app works offline and no third party sees usage.

## Key types

```typescript
interface RawInputFrame {
  yaw: number;         // degrees, from transformation matrix
  pitch: number;       // degrees, from transformation matrix
  blinkLeft: number;   // 0.0 to 1.0, subject's left eye
  blinkRight: number;  // 0.0 to 1.0, subject's right eye
  faceLost: boolean;
  timestampMs: number;
}

interface PointerState {
  x: number;           // normalised 0.0 to 1.0
  y: number;           // normalised 0.0 to 1.0
  frozen: boolean;     // true when faceLost
}

interface SelectionEvent {
  tileId: string;
  gestureType: "dwell" | "longBlink" | "glance" | "switch";
}
```

---

## Gesture plug-in interface

Every selection mode implements a single interface. `gestures.ts` holds the active instance and swaps it at runtime when the caregiver changes mode in settings.

```typescript
interface SelectionGesture {
  /**
   * Called once per rAF frame with the latest pointer and blink state.
   * Returns a SelectionEvent when a selection is complete, otherwise null.
   * Must never return a SelectionEvent when state.pointer.frozen is true.
   */
  onFrame(state: GestureInputState): SelectionEvent | null;

  /** Called when the gesture is deactivated so it can reset timers. */
  reset(): void;
}

interface GestureInputState {
  pointer: PointerState;
  blinkLeft: number;
  blinkRight: number;
  hoveredTileId: string | null;
  timestampMs: number;
}
```

Adding a new gesture: implement `SelectionGesture`, register it in the gesture map in `gestures.ts`, add its name to the settings enum. No other files change.

---

## Pose to cursor mapping (direction comes from calibration)

The cursor position is interpolated between the poses recorded at the calibration dots, not from a hard coded sign:

- x = (yaw - yawLeft) / (yawRight - yawLeft), where yawLeft and yawRight are the means of the two left and two right dots
- y = (pitch - pitchTop) / (pitchBottom - pitchTop), same idea with the top and bottom dots
- clamp both to 0..1

So if the matrix sign convention is ever wrong, calibration still maps "head toward the right dots" to "cursor right". The default range used before calibration is checked once with a real webcam on /lab.

## One Euro filter

Applied per axis (yaw, pitch) independently.

Parameters and starting values:

| Parameter   | Default | Effect |
|-------------|---------|--------|
| `minCutoff` | 1.0     | Lower reduces jitter at rest; too low causes lag. |
| `beta`      | 0.007   | Higher reduces lag during fast movement. |
| `dCutoff`   | 1.0     | Smoothing on the speed signal; leave at 1.0. |

The filter state (previous value, previous derivative) is reset on face-lost recovery.

---

## Calibration data shape (stored in profile)

```typescript
interface CalibrationData {
  headRange: {
    yawMin: number; yawMax: number;
    pitchMin: number; pitchMax: number;
  };
  neutralYaw: number;
  neutralPitch: number;
  naturalBlinkDurationMs: number;    // median of passively observed blinks
  longBlinkThresholdMs: number;      // max(400, 2x naturalBlinkDurationMs)
  openEyeBaseline: number;           // typical score with eyes open (raised by droopy eyelids)
  blinkClosedThreshold: number;      // blendshape score above which eye is "closed"
}
```
