# Three Chairs Review: The Medium

**State reviewed:** working tree at `d:\kiroween-hack\planchette` (git commit not read; the date is not available to the reviewer, and `docs/measure.md` is stamped 2026-12-04).
**Areas covered:** Board (`src/board/`, `src/voice/`, `src/suggest/`), Onboarding (`src/onboarding/`, `src/input/calibration.ts`, `src/app/App.tsx`), Settings (`src/settings/`, `src/profile/settingsSchema.ts`), Emergency alert (`src/board/EmergencyOverlay.tsx`, `src/safety/`, emergency parts of `src/input/inputEngine.ts`), 60 second tour (`src/tour/`, `tests/e2e/tour.spec.ts`).
**Method:** read the source, grepped for boundary violations, and viewed three screenshots (`docs/screenshots/emergency/1024x768-alert-hindi.png`, `docs/screenshots/board/1024x768-glance.png`, `docs/screenshots/onboarding/1024x768-summary-too-small.png`).
**Not checked:** nothing was run. No tests, no real camera, no speech engines, no screen reader. Files I did not open: `Landing.tsx` beyond targeted greps, `Needs.tsx` layout, `HistoryStrip`, `Rail` CSS sizing, `controls.tsx` bodies, `theme.css` contrast values (a contrast test file exists but was not run), `api/suggest.test.ts`, `shared/suggestSchema.ts`, `exchanges.json`, the other 50+ screenshots. Contrast, 120 px sizing and screen reader naming are therefore **Unverified** in the table below.

## Summary

29 findings: **2 high, 12 medium, 15 low.** A finding with two seats counts under both. By seat: speaker 16, partner 8, caregiver 17.

| Area | High | Medium | Low |
|---|---|---|---|
| Board | 1 | 4 | 6 |
| Onboarding | 1 | 2 | 3 |
| Settings | 0 | 1 | 0 |
| Emergency alert | 0 | 3 | 4 |
| 60 second tour | 0 | 2 | 2 |

**Fix first:**
1. **O-01** Calibration is a dead end for a speaker with very small movement.
2. **B-01** The letter board has no Call for help, and mouse or switch use has no emergency gesture.
3. **B-03** Settings, Mic and Smart replies are head targets on the standard board, so a stray dwell can open Settings or switch things off.
4. **E-02** The look-up emergency gesture may be hard to trigger on a real camera (Unverified).
5. **B-02** In glance mode Call for help is on page 5 of 5, and there is no Stop.

## Findings by area

### Board

- **B-01, The letter board has no Call for help**
  - **Severity**: high
  - **Seat**: speaker, caregiver
  - **Location**: `src/board/Board.tsx:164`
  - **What happens**: The `page === 'spell'` branch returns only `<Spell>` plus the dialog and status. `Spell.tsx` has letter, space, delete, back, more and speak keys and no help key. The only callers of `engine.triggerEmergency()` are `Board.tsx:155` (glance) and `Board.tsx:204` (rail). The mouse frame is built with `emergencyProgress: 0` and never calls the detector (`src/input/inputEngine.ts:409`). So a speaker using a switch or the mouse source has no emergency path while spelling except Back, then Call for help. With switch scanning at the 1.5 s default and about 40 tiles on the letter board, reaching Back can take about a minute.
  - **Why it matters**: A speaker who is spelling a message and needs help urgently cannot ask for it. The head gesture covers only camera users.
  - **Suggested fix**: Put a Call for help tile on the letter board and its symbols page. Consider also running the emergency path from a held key for switch users.
  - **Status**: Verified (code). Scan time is arithmetic from the defaults, not measured.

- **B-02, Glance mode buries Call for help and has no Stop**
  - **Severity**: medium
  - **Seat**: speaker
  - **Location**: `src/board/Glance.tsx:41`
  - **What happens**: Items are 4 replies, 9 needs, then `{ key: 'help' ... }`, shown 3 per page (`Glance.tsx:24`), so Call for help is the last item on page 5 of 5. The screenshot `docs/screenshots/board/1024x768-glance.png` shows "More, page 1 of 5". The glance branch of `Board.tsx:145` renders no Stop or Say again tile, so a mis-chosen sentence cannot be cut off by the speaker. The caregiver tiles in the strip are not head targets in this mode.
  - **Why it matters**: Glance is for the smallest movements, which is also where the look-up emergency gesture is least likely to work (see E-02). Reaching help takes four More selections.
  - **Suggested fix**: Pin Call for help to every glance page, or make the fourth corner Help and move More to the rest area. Offer Stop while speaking.
  - **Status**: Verified

- **B-03, Caregiver tiles are head targets on the standard board**
  - **Severity**: medium
  - **Seat**: speaker, caregiver
  - **Location**: `src/board/Rail.tsx:51`
  - **What happens**: `pointerOnly` defaults to `false`. `Board.tsx` passes `pointerOnly` only in glance mode, so in the normal layout Mic, Type, Smart replies, Full screen and Settings carry `data-tile-id` and are selected by dwell, blink or scan. A stray 1 s dwell on Settings opens a full screen dialog. Its controls have no `data-tile-id` (`src/settings/controls.tsx` header comment), so the speaker cannot close it with the head. Settings holds the emergency signal Off choice and Leave. A stray dwell on Mic or Smart replies silently turns listening or cloud suggestions off.
  - **Why it matters**: The speaker can lock themselves out of the board, and the caregiver may be away. This also conflicts with "settings are safe to touch".
  - **Suggested fix**: Make the caregiver tiles pointer, keyboard and switch only in every layout, as glance already does, or require a longer dwell on them.
  - **Status**: Verified (code)

- **B-04, The partner's question is clamped to two lines**
  - **Severity**: medium
  - **Seat**: partner, speaker
  - **Location**: `src/board/Strip.tsx:85`
  - **What happens**: The strip text uses `line-clamp-2` and `aria-hidden`. The full sentence exists only in an `sr-only` status. The end of a long question usually holds the actual question, and that end is what gets cut.
  - **Why it matters**: The speaker answers without seeing the whole question, and the partner cannot tell what was truncated.
  - **Suggested fix**: Shrink the font step for long text, as `replyFont.ts` does for replies, or let the strip grow to three lines.
  - **Status**: Unverified (depends on font size and window). Confirm with a 25-word question at 1024x768.

- **B-05, Hindi replies are masculine for every speaker**
  - **Severity**: medium
  - **Seat**: speaker, partner
  - **Location**: `src/suggest/phrases.ts:33`
  - **What happens**: Bank phrases use masculine first person forms, for example `आज मैं अच्छा महसूस कर रहा हूँ।` (line 33), `मैं थक गया हूँ` (34), `मैं जवाब दे रहा हूँ` (56), `मैं तुमसे प्यार करता हूँ` (64). A search for `gender|female|male|pronoun` in `src` finds nothing, so there is no setting to change it.
  - **Why it matters**: A female speaker is spoken for in the wrong gender in every Hindi sentence, in her own voice.
  - **Suggested fix**: Add a speaker setting for grammatical gender and a feminine form for the affected phrases. Ask Gemini for matching forms.
  - **Status**: Verified

- **B-06, Space selects the frozen tile while the face is lost**
  - **Severity**: low
  - **Seat**: speaker
  - **Location**: `src/input/inputEngine.ts:517-519`
  - **What happens**: `const target = this.options.mode === 'switch' ? this.snapshot.scanTileId : this.snapshot.hoveredTileId`, then `select(target, 'key')`. Nothing checks `faceWarning`. During face loss `hitTest` keeps `hoveredTileId` (`inputEngine.ts` line ~437), so Space selects the last hovered tile. Head gestures are correctly blocked (`inputEngine.ts:353`, `blocked = raw.faceLost || settling || emergency`).
  - **Why it matters**: A person pressing the space bar is deliberate, but the tile they hit is stale and the banner says "Nothing will be chosen" (`FaceLostBanner.tsx`).
  - **Suggested fix**: Ignore Space for hover selection while `faceWarning` is true on the camera source.
  - **Status**: Verified (code). The team should decide whether a key press counts as "the cursor" (see Open questions).

- **B-07, The D key toggles the debug overlay when a tile has focus**
  - **Severity**: low
  - **Seat**: speaker, caregiver
  - **Location**: `src/app/App.tsx:71`
  - **What happens**: The guard skips only `input`, `textarea` and `select`. A focused tile is a `button`, so pressing D during keyboard use of the letter board toggles the overlay.
  - **Why it matters**: Unexpected numbers appear over the board for keyboard users.
  - **Suggested fix**: Also skip when focus is inside the board, or require a modifier.
  - **Status**: Verified

- **B-08, The "stop" quick need is a "Wait" tile that says something else**
  - **Severity**: low
  - **Seat**: speaker, partner
  - **Location**: `src/board/Needs.tsx:36`
  - **What happens**: `product.md` lists "stop". The tile is labelled `Wait` and speaks "Please wait, I am still answering." (`phrases.ts:56`).
  - **Why it matters**: A speaker who wants someone to stop doing something (a transfer, a procedure) has no one-step tile that says it.
  - **Suggested fix**: Confirm intent. If "stop" is wanted, add it or rename the sentence.
  - **Status**: Verified

- **B-09, The letter board hides what the partner said and the mic state**
  - **Severity**: low
  - **Seat**: partner
  - **Location**: `src/board/Board.tsx:164-181`
  - **What happens**: The spell branch renders `<Spell>` alone. The strip, mic state and cloud chip are not shown. New partner speech still arrives and sets the replies, but the partner cannot see it until Speak or Back.
  - **Why it matters**: The partner cannot tell whether the board heard them while the speaker spells.
  - **Suggested fix**: Show a one-line strip above the message bar.
  - **Status**: Verified

- **B-10, Smart replies replace tiles while the speaker reads them**
  - **Severity**: low
  - **Seat**: speaker
  - **Location**: `src/board/useConversation.ts:85-89`
  - **What happens**: A late answer is held only while `progress.current > 0`. If the pointer is not on a tile, the four tiles change under a speaker who is reading. Tile ids are positional (`reply-${i}`).
  - **Why it matters**: Re-reading costs a tired speaker effort, and a dwell that starts just after a swap acts on new text.
  - **Suggested fix**: Hold the swap while the head is moving or for a fixed time after the last pointer movement, or show a "New replies" tile to accept the change.
  - **Status**: Unverified (needs a real run with a slow network).

- **B-11, Measured offline coverage is 3 of 10 questions**
  - **Severity**: low
  - **Seat**: speaker
  - **Location**: `docs/measure.md`
  - **What happens**: The report lists 7 of 10 misses, including "Are you in any pain right now?" and "Do you need the toilet?". `ranking.ts` classifies a leading "are" or "do" as yes/no and always offers one yes and one no, so those questions should show Yes and No. Either the acceptance lists in `exchanges.json` exclude plain yes and no, or the ranking misses. I did not open `exchanges.json`. The measurement also ignores the Needs page, where Yes or No costs two selections.
  - **Why it matters**: The offline bank is the only source when the network is down, and the document may overstate its cost or hide a ranking fault.
  - **Suggested fix**: Check why those rows miss, and count the Needs page in the script.
  - **Status**: Unverified

### Onboarding

- **O-01, Calibration is a dead end for very small movement**
  - **Severity**: high
  - **Seat**: speaker, caregiver
  - **Location**: `src/onboarding/CalibrationFlow.tsx:373`
  - **What happens**: Calibration must span at least 4 degrees of yaw and 3 degrees of pitch (`src/input/calibration.ts:63`). Otherwise Accept and start is `disabled={!usable}`, and the only advice is "Turn a little further toward each dot." (line 46). The screenshot `docs/screenshots/onboarding/1024x768-summary-too-small.png` shows ±1.8° and ±2.4° with a dashed, disabled Accept button. The Skip button exists only on the positioning step (line 301), and skipping uses the default range of ±15° yaw and ±10° pitch (`src/input/pointer.ts`), which a speaker with this movement cannot use. Glance mode is described as "for very small movements" (`SettingsPanel.tsx`) but cannot be reached through setup.
  - **Why it matters**: The people the product is for are the ones this gate stops. The caregiver has no next step except Redo.
  - **Suggested fix**: On the unusable summary, offer "Use this range anyway" with the pointer gain scaled to the measured range, and a link to glance or switch mode.
  - **Status**: Verified (code and screenshot). Whether ±2° is workable with the One Euro filter needs a real camera.

- **O-02, Holding still is judged by fixed, unnamed numbers**
  - **Severity**: medium
  - **Seat**: speaker, caregiver
  - **Location**: `src/onboarding/CalibrationFlow.tsx:176`
  - **What happens**: A dot is recorded only when `isPoseStable(sampleBufferRef.current, 1000, 1.5, 16)`: standard deviation under 1.5° for one second. The sample interval of 16 ms assumes one sample per 60 Hz frame while detection may run at 30 fps. There is no manual "record now", and after 10 s the only help is "Turn a little further toward the dot." The numbers are inline, against the input-tuning rule that every constant is a named export.
  - **Why it matters**: A speaker with tremor or involuntary movement may never complete a dot, and the screen gives no other path.
  - **Suggested fix**: Name the constants, scale the threshold to the measured range, and let the caregiver accept the current pose with a button after a time-out.
  - **Status**: Unverified (needs a real tremor recording).

- **O-03, Setup does not ask for mode, language or profile**
  - **Severity**: medium
  - **Seat**: caregiver
  - **Location**: `src/app/App.tsx` (screen flow: landing, camera, loading, calibrate, board)
  - **What happens**: After calibration the app opens the board with defaults (dwell, English, smart replies on). Mode, language, voice and the speaker's name, people and phrases live only in Settings, reached from a tile on the board. The product flow lists "caregiver picks one mode" as step 3.
  - **Why it matters**: A tired non-technical caregiver gets English sentences with no personal phrases and must find Settings alone. A Hindi speaker hears English until then.
  - **Suggested fix**: Add one setup screen after calibration with language, mode and the speaker's name.
  - **Status**: Verified

- **O-04, Smart replies are on by default, disclosed below the landing fold**
  - **Severity**: low
  - **Seat**: caregiver
  - **Location**: `src/profile/settingsSchema.ts:55`
  - **What happens**: `cloudSuggestions: true`. The Start button's sub label says only "Video never leaves this device." The sentence that words of the conversation are sent is in the Private by design section lower on `Landing.tsx` (around line 403). This meets the privacy rule (text only, visible switch on the board at `Rail.tsx`), but a first time caregiver may not read it.
  - **Why it matters**: Partner speech goes to the server from the first question.
  - **Suggested fix**: Say "words only are sent for replies" next to Start, or ask once during setup.
  - **Status**: Verified. See Open questions.

- **O-05, The calibration summary shows engineering numbers**
  - **Severity**: low
  - **Seat**: caregiver
  - **Location**: `src/onboarding/CalibrationFlow.tsx:415`
  - **What happens**: "Closed threshold 0.53", "Long blink hold 400 ms", "Yaw range -1.8° to 1.8°" (see the summary screenshot).
  - **Why it matters**: The caregiver cannot act on these, and they take attention from the verdict above them.
  - **Suggested fix**: Show only the verdict and the diagram. Put the numbers behind the debug setting.
  - **Status**: Verified

- **O-06, A failed calibration save is silent**
  - **Severity**: low
  - **Seat**: caregiver
  - **Location**: `src/onboarding/CalibrationFlow.tsx:256-259`
  - **What happens**: `catch (err) { console.warn(...) }` and then `onComplete(result)`. No on-screen message.
  - **Why it matters**: The caregiver finds out only when calibration is asked for again at the next start.
  - **Suggested fix**: Show the storage-blocked text already used in Settings (`STORAGE_BLOCKED_TEXT`).
  - **Status**: Verified

### Settings

- **S-01, One press turns the emergency gesture off or leaves the board**
  - **Severity**: medium
  - **Seat**: caregiver, speaker
  - **Location**: `src/settings/SettingsPanel.tsx:28` and `:217`
  - **What happens**: The Emergency signal choice `Off` ("Only the Call for help tile.") applies at once with no confirmation. "Stop the camera and go back to the start" (line 217) also acts at once, stops the camera and closes the board. Combined with B-03, a head dwell can open this dialog.
  - **Why it matters**: Removing the safety gesture should take more than one press. Leave drops a speaker in the middle of a conversation.
  - **Suggested fix**: Ask "Turn off the emergency signal?" and "Leave the board?" with a clear Cancel.
  - **Status**: Verified

Checked with no further findings: storage blocked notice (`SettingsPanel.tsx`), list fields keep trailing commas, language change resets the voice, validators clamp every field (`settingsSchema.ts`), Smart replies switch has a plain privacy hint (line 178).

### Emergency alert

- **E-01, The Hindi alert is mostly English**
  - **Severity**: medium
  - **Seat**: caregiver, partner
  - **Location**: `src/board/EmergencyOverlay.tsx:13-14` and `:60`
  - **What happens**: Only `HELP_WORDS` has a Hindi form. `HELP_SENTENCE`, `STOP_LABEL` and the title `HELP NEEDED` are English constants. The screenshot `docs/screenshots/emergency/1024x768-alert-hindi.png` shows English title, English instruction and English button around one Hindi line.
  - **Why it matters**: A Hindi-speaking caregiver may not read the instruction or find the stop button.
  - **Suggested fix**: Add Hindi for the title, instruction and button, chosen from the speaker's language.
  - **Status**: Verified

- **E-02, The look-up gesture may not fire on a real camera**
  - **Severity**: medium
  - **Seat**: speaker
  - **Location**: `src/safety/emergency.ts:54` and `src/input/inputEngine.ts:376-378`
  - **What happens**: The trigger is `projectedY < LOOK_UP_Y` (-0.08) computed from raw, unfiltered pitch. Because the top dot maps to y 0.15 and the span is 0.7, the head must go about a third of the calibrated pitch range beyond the top dot. A single frame back inside the threshold resets the 2 s timer (`emergency.ts:61`). A frame with no face also resets it (`inputEngine.ts:376`, `faceLost: raw.faceLost || ...`). For a speaker with a 3° pitch range, that is about 1° of overshoot, close to tracker noise. MediaPipe may also drop the face when the head tilts far back.
  - **Why it matters**: Either the gesture rarely fires for the smallest ranges, or noise makes it unreliable. This is the one hands-free emergency route.
  - **Suggested fix**: Tolerate short dropouts (for example 300 ms) in the hold, use the filtered value, and test on recorded video of a small-range speaker.
  - **Status**: Unverified. A recorded face video through the e2e harness would confirm.

- **E-03, The eyes-closed signal differs from the product description**
  - **Severity**: medium
  - **Seat**: caregiver, speaker
  - **Location**: `src/safety/emergency.ts:30-31`
  - **What happens**: `product.md` says "eyes closed hard for 2 s". The code holds eyes closed for 3000 ms, and the default trigger is look up for 2000 ms (`settingsSchema.ts:58`). The Settings hints state these values.
  - **Why it matters**: Someone who trained a speaker on the 2 s eyes-closed signal gets no alarm at 2 s.
  - **Suggested fix**: Align one side with the other.
  - **Status**: Verified

- **E-04, The alarm test can silence a real alarm**
  - **Severity**: low
  - **Seat**: caregiver
  - **Location**: `src/settings/SettingsPanel.tsx:80-84` with `src/safety/alarm.ts:42` and `:80`
  - **What happens**: The test calls `startAlarm()` and, 1.5 s later, `stopAlarm()` in the effect cleanup. `startAlarm()` returns early if an alarm is running, but `stopAlarm()` stops whatever is playing. If a real emergency starts inside that window, the tone stops while the alert and speech continue.
  - **Why it matters**: The window is short, but the failure is silent.
  - **Suggested fix**: Stop only an alarm that the test started.
  - **Status**: Verified (code)

- **E-05, The alert can return a few seconds after the caregiver stops it**
  - **Severity**: low
  - **Seat**: caregiver, speaker
  - **Location**: `src/input/inputEngine.ts:572`
  - **What happens**: `clearEmergency()` calls `this.emergency.reset()`, which sets the detector armed again. If the speaker's head is still up, the alert fires again after 2 s.
  - **Why it matters**: This may be right (the person is still signalling), but the caregiver gets no explanation.
  - **Suggested fix**: Show "Look-up is still detected" or wait for the gesture to be released before re-arming.
  - **Status**: Verified (code). Intent is an open question.

- **E-06, Two focus traps can compete**
  - **Severity**: low
  - **Seat**: caregiver
  - **Location**: `src/board/EmergencyOverlay.tsx:31` and `src/settings/SettingsPanel.tsx` (`useFocusTrap(panelRef, open, onClose)`)
  - **What happens**: The alert is z-index 60 and Settings is 55, so the alert is on top. Both traps listen for Tab on `window`. With Settings open and the alert showing, a Tab press could move focus into the Settings controls behind the alert.
  - **Why it matters**: A keyboard caregiver may not reach the stop button.
  - **Suggested fix**: Close Settings when the alert starts, or give the alert's trap priority.
  - **Status**: Unverified (needs a keyboard test with both open).

- **E-07, The alarm volume is fixed and its loudness was not tested**
  - **Severity**: low
  - **Seat**: caregiver, partner
  - **Location**: `src/safety/alarm.ts:12`
  - **What happens**: `VOLUME = 0.35` on a square wave, with no setting. Audibility from another room depends on device volume.
  - **Why it matters**: A caregiver in another room may not hear it.
  - **Suggested fix**: Test on a laptop at default volume and offer a louder preset.
  - **Status**: Unverified

Checked, working: the alert is full screen, works offline (Web Audio, local speech voice preferred offline, `speak.ts` `pickVoice`), repeats the call every 6 s (`EmergencyOverlay.tsx:17`), and has a stop button without `data-tile-id`, so the head cannot dismiss it.

### 60 second tour

- **T-01, The chosen reply is probably cut off by the next question**
  - **Severity**: medium
  - **Seat**: partner (judge or demo viewer)
  - **Location**: `src/tour/useTourConversation.ts:72` with `:58` and `src/voice/speak.ts:80`
  - **What happens**: `say()` starts the reply with `speak()`, then `setIndex((i) => i + 1)`. The effect for the new exchange calls `speak(exchange.question, ...)` (line 58), and `speak()` begins with `synth.cancel()` (`speak.ts:80`). The reply is interrupted within a render of starting. The last exchange has no next question and is not cut. The end card says the voice speaking the reply aloud was "all real".
  - **Why it matters**: The tour's main point, that a chosen reply is spoken, may not be heard on exchanges one and two. `tour.spec.ts` does not check speech.
  - **Suggested fix**: Delay the next question until the reply's `speak()` resolves.
  - **Status**: Unverified at runtime. The call order is verified in code.

- **T-02, The emergency preview has no focus handling**
  - **Severity**: medium
  - **Seat**: caregiver
  - **Location**: `src/tour/Tour.tsx:157-178`
  - **What happens**: `TourEmergencyPreview` is `aria-modal` but has no `useFocusTrap`, no `autoFocus` and no Escape. The real overlay does all three. Focus stays on the "See the emergency alert" button behind it, so Enter or Space presses that button again.
  - **Why it matters**: A keyboard or switch user cannot close the preview with one press, as the tour promises, and the preview teaches a behaviour the real alert does not have.
  - **Suggested fix**: Reuse `useFocusTrap` and focus the close button.
  - **Status**: Verified (code)

- **T-03, The tour is English and mouse only**
  - **Severity**: low
  - **Seat**: partner
  - **Location**: `src/tour/Tour.tsx:43`
  - **What happens**: `useTourConversation('en', partnerVoice)` and `lang="en"`. Hindi and the head pointer are not demonstrated.
  - **Why it matters**: A Hindi-speaking viewer does not see the Hindi feature.
  - **Suggested fix**: Offer a language choice, or say on the end card that Hindi exists.
  - **Status**: Verified

- **T-04, "Exit tour" is a 44 px control**
  - **Severity**: low
  - **Seat**: caregiver
  - **Location**: `src/app/theme.css:623`
  - **What happens**: `.tour-exit-link { min-height: 44px; ... }`. The accessibility rule asks for 120 px on every selectable target. The theme comments call it a link for people with a mouse, below the board.
  - **Why it matters**: It is small for a caregiver with a tremor, but it is not a head target.
  - **Suggested fix**: Enlarge it to a tile-size button, or record it as an accepted exception.
  - **Status**: Verified

## What works well

- Face lost freezes the pointer at once and blocks gestures for 300 ms after the face returns: `src/input/inputEngine.ts:353`. The banner says "Nothing will be chosen": `src/board/FaceLostBanner.tsx`.
- A dwell fires once per visit and does not repeat while the head rests on a tile: `src/input/gestures.ts` (`createDwellTimer`).
- After a click or after a dialog closes, the tile under the pointer is locked until the pointer leaves: `inputEngine.ts` (`unlessLocked`).
- The echo guard pauses listening while speaking: `src/voice/listen.ts` (`pauseForSpeech`, resumes 350 ms after).
- Offline replies appear at once and cloud replies never block: `src/board/useConversation.ts`, `src/suggest/modelClient.ts` (6 s timeout, returns null).
- The server key stays server side, and the prompt treats the conversation as data: `api/suggest.ts`.
- Camera error screens give plain headings, a next step and a mouse path on every state: `src/onboarding/CameraPermission.tsx`. The model error screen offers Try again and mouse: `ModelErrorScreen.tsx`.
- The cloud switch is on the main board with a plain-words label: `src/board/Rail.tsx` (`cloudLabel`).
- The tour's emergency preview is labelled and never calls `engine.triggerEmergency()`: `src/tour/Tour.tsx:157`. The e2e test checks that the tour writes no storage: `tests/e2e/tour.spec.ts`.

## Cross-cutting rule check

| Rule | Result | Location |
|---|---|---|
| No video or landmarks leave the device | Pass (grep only; boundary tests not run) | The only `fetch` calls are `src/suggest/modelClient.ts:29` and `api/suggest.ts:65`. No `sendBeacon`, `XMLHttpRequest`, `WebSocket` found. `index.html` has no external URLs. |
| Only text goes to `api/suggest` | Pass | `modelClient.ts` sends `SuggestRequest`: heard, history, language, name, people, likes, phrases |
| Visible cloud off switch on the main UI | Pass | `src/board/Rail.tsx` (Smart replies tile, also in the glance strip) |
| No analytics or tracking | Pass | grep for `gtag`, `analytics`, `sendBeacon` found none |
| No "Ouija" in source | Pass | grep over `src`, `api`, `shared` found none |
| Face lost never selects (cursor) | Pass for head gestures, one exception | `inputEngine.ts:353`. Space key: B-06 |
| Reduced motion limited to visuals | Unverified | `src/app/theme.css:815` single block disables animation. The One Euro filter is separate (`pointer.ts`). I did not read the full block. |
| Targets at least 120 px | Partial | Tiles have `min-h-[120px] min-w-[120px]` (`Tile.tsx`). Exceptions: T-04 (44 px link), text fields (R16.6). Spell keys and rail sizes by density not measured. |
| Mouse, keyboard and switch parity | Partial | Tiles accept click, keys and scan. Spell has no help (B-01). Tour preview has no focus handling (T-02). |
| Never head-only | Pass | `Tile.tsx` `onClick`, `engine.onKeyDown` |
| WCAG 2.2 AA contrast | Unverified | A contrast test exists (`src/app/theme.test.ts` per structure.md). It was not run. |
| Accessible names and roles | Unverified | Tiles have a role through `button`, `aria-label`, `aria-pressed`, `aria-current`. Screen reader not used. |
| English and Hindi | Partial | Phrases, needs and speech work in both. Alert text (E-01), tour (T-03) and gender (B-05) do not. |
| Works offline | Pass (code) | Phrase bank is static (`phrases.ts`). Alarm is Web Audio. |
| Tuning constants named | Fail (minor) | `CalibrationFlow.tsx:176` inline `1000, 1.5, 16` (O-02) |

## Open questions

1. Is a Space key press on the hovered tile allowed during face loss, or must every selection be blocked? (B-06)
2. Which eyes-closed hold is intended, 2 s (`product.md`) or 3 s (code)? Is look-up the intended default? (E-03)
3. Should "stop" be a quick need, in addition to or instead of "Wait"? (B-08)
4. Should smart replies be off until the caregiver agrees? Is the below-the-fold disclosure enough? (O-04)
5. Should the mouse and switch sources have any emergency route beyond tiles, for example a held key? (B-01)
6. What is the smallest head range the team expects to support? That sets the O-01 and E-02 limits.
7. If a caregiver stops the alert while the speaker's head is still up, should it fire again? (E-05)
8. Why do 7 of 10 questions in `docs/measure.md` miss, and should the Needs page count? (B-11)

## Response

Both high findings are fixed. Every other finding below is deferred or disagreed, with the reason.

- **O-01, Calibration is a dead end for very small movement.** **Fixed.** The unusable summary now offers "Use this range anyway" (`CalibrationFlow.tsx`), enabled, which saves the measured small range as-is and starts the board. `pointer.ts`'s existing calibration-relative mapping (`projectPose`) already supports any range with no change, so this does not touch the input engine's selection rules. The hint text also now points at glance and switch mode in Settings. `CalibrationFlow.test.tsx` was updated to assert the new, correct behaviour (the old test asserted the dead end itself, which was the bug).
- **B-01, The letter board has no Call for help.** **Fixed.** The symbols page behind More now has a Call for help tile (`sym-help` in `Spell.tsx`), wired to `engine.triggerEmergency()` from `Board.tsx`, the same call the rail and glance tiles already use. The main letter grid and the symbols page's other keys were left at their tested sizes; the grid was widened from 3x2 to 4x2 to make room rather than resizing the tightly specified 10x4 / 7x5 main grid, which has no spare cells. `Spell.test.tsx` and `Board.test.tsx` cover it.
- **B-02, Glance mode buries Call for help and has no Stop.** Deferred. Moving Call for help to a fixed corner changes the glance paging order, which `Glance.test.tsx` and the layout checks in `tests/e2e/board.spec.ts` pin exactly; that is a larger change than this pass should make alongside O-01 and B-01. Tracked for a follow-up pass.
- **B-03, Caregiver tiles are head targets on the standard board.** Deferred. Agreed this is a real risk, but making every caregiver tile pointer-only everywhere is a behaviour change to the normal board, not glance, and needs its own test pass across `Board.test.tsx`, `Rail.test.tsx` and the e2e layout checks. Tracked for a follow-up pass.
- **B-04, The partner's question is clamped to two lines.** Deferred. Needs a real 1024x768 run with a long question to confirm before changing `Strip.tsx`.
- **B-05, Hindi replies are masculine for every speaker.** Deferred. A real fix needs a speaker gender setting across `settingsSchema.ts`, `phrases.ts` and the Gemini prompt, out of scope for this pass. Tracked.
- **B-06, Space selects the frozen tile while the face is lost.** Deferred, pending Open question 1 (whether a key press counts as "the cursor" for this rule).
- **B-07, The D key toggles the debug overlay when a tile has focus.** Deferred, low severity, small fix, queued behind the two high findings.
- **B-08, The "stop" quick need is a "Wait" tile.** Deferred, pending Open question 3 on intent.
- **B-09, The letter board hides what the partner said and the mic state.** Deferred, low severity.
- **B-10, Smart replies replace tiles while the speaker reads them.** Deferred, needs a real slow network run to confirm before changing `useConversation.ts`'s hold logic.
- **B-11, Measured offline coverage is 3 of 10.** Disagreed with the word "fault". `docs/measure.md`'s own exchanges.json answers ("Yes, I am in pain.", "No, I am fine.") are worded more specifically than the bank's generic "Yes, please." and "No, thank you.", which `countReplies`'s normalised match correctly does not treat as equivalent; the ranking itself does offer Yes and No for those questions (confirmed by rerunning the pipeline directly). The number is real, not a ranking bug. Counting the Needs page is a reasonable scope extension, deferred to a follow-up on the measurement script.
- **O-02, Holding still is judged by fixed, unnamed numbers.** Deferred. Naming the constants is easy and low risk; scaling the threshold to the measured range needs a real tremor recording to validate, which this pass does not have.
- **O-03, Setup does not ask for mode, language or profile.** Deferred. A new setup screen is a scope addition, not a fix to existing behaviour, best done as its own task.
- **O-04, Smart replies are on by default, disclosed below the fold.** Deferred, pending Open question 4 (product decision, not a bug).
- **O-05, The calibration summary shows engineering numbers.** Deferred, low severity, cosmetic.
- **O-06, A failed calibration save is silent.** Deferred, low severity; `STORAGE_BLOCKED_TEXT` reuse is straightforward but queued behind the two high findings.
- **S-01, One press turns the emergency gesture off or leaves the board.** Deferred. A confirmation dialog is a real UI addition with its own tests, queued.
- **E-01, The Hindi alert is mostly English.** Deferred. Needs real Hindi text for `HELP_SENTENCE`, `STOP_LABEL` and the title, reviewed by a Hindi speaker before shipping, same "needs a native speaker" standard as any new language text in this project.
- **E-02, The look-up gesture may not fire on a real camera.** Deferred, explicitly Unverified; needs a recorded face video through the e2e harness to confirm before changing `emergency.ts`'s thresholds, which the task's "do not change the input engine's selection rules" instruction also covers.
- **E-03, The eyes-closed signal differs from the product description.** Deferred, pending Open question 2 on which value is intended.
- **E-04, The alarm test can silence a real alarm.** Deferred, low severity, narrow timing window.
- **E-05, The alert can return a few seconds after the caregiver stops it.** Deferred, pending Open question 7 on intended behaviour.
- **E-06, Two focus traps can compete.** Deferred, Unverified; needs a real keyboard test with both open.
- **E-07, The alarm volume is fixed and untested.** Deferred, Unverified; needs a real device test.
- **T-01, The chosen reply is probably cut off by the next question.** Deferred, Unverified at runtime; the call order is real but needs a real audio check before changing `useTourConversation.ts`'s timing.
- **T-02, The emergency preview has no focus handling.** Deferred. Agreed and worth fixing; queued behind the two high findings since it affects the tour, not the core board.
- **T-03, The tour is English and mouse only.** Deferred, scope addition.
- **T-04, "Exit tour" is a 44 px control.** Disagreed as a defect. It is a page level link below the board, the same pattern as `.dial-replay` on the landing page, not a board tile; the accessibility rule's 120 px minimum is for selectable targets on the board. Recorded here as an accepted exception, not changed.
