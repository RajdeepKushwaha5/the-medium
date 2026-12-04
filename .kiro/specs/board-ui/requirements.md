# Requirements: board-ui

Full visual redesign of Planchette: every screen and state, one coherent candlelit talking board, still fully usable with head movement, blinks, a single switch, keyboard or mouse. Readability beats spookiness every time (theme.md).

Terms. **Speaker**: the person using the board. **Partner**: the person talking to the speaker. **Caregiver**: sets up the device. **Target**: anything the speaker can select (tile, key, button). **Plaque**: dark wood tile. **Brass plate**: brass faced tile with engraved dark text. **Strip**: the "They said" area at the top of the board. **Rail**: the two-column block of fixed tiles beside the content. **Density**: roomy, compact, or large, chosen from the viewport (design.md section 5).

Each requirement has an EARS statement and testable acceptance criteria (AC). Test names refer to tasks.md.

---

## R1. Colour tokens and contrast

**R1.1** THE SYSTEM SHALL define every colour as a CSS variable in `src/app/theme.css`, using the token names and values in design.md section 1.

**R1.2** THE SYSTEM SHALL render every text and background pair listed in design.md section 1.3 at WCAG 2.2 AA or better (4.5:1 for text under 24 px, or under 18.66 px bold; 3:1 for larger text, borders, focus rings and state indicators).

**R1.3** WHEN text sits on bare wood (no plaque), THE SYSTEM SHALL use only the colours that pass 4.5:1 on the worst case wood (candle glow plus grain), as listed in design.md section 1.3.

**R1.4** THE SYSTEM SHALL NOT express text colour with opacity (no `text-parchment/80`). Dimmer text uses the `parchment-muted` token.

**R1.5** THE SYSTEM SHALL NOT convey any state by colour alone. Current page, switch on or off, selected, speaking and error each carry a second cue (shape, text or icon).

AC
- A unit test parses `theme.css`, computes every pair in design.md section 1.3, and fails if any ratio is below its required value.
- A unit test fails if any source file under `src/` uses a Tailwind opacity suffix on a `text-*` colour.
- The legacy token aliases (`--color-wood`, `--color-surface`, `--color-brass`, `--color-text`, `--color-warning`) are gone.

---

## R2. Typography and fonts

**R2.1** THE SYSTEM SHALL use Cinzel for display text (titles, single letter keys, emergency heading) and Atkinson Hyperlegible for all tile text, body text and labels, at the sizes in design.md section 2.

**R2.2** THE SYSTEM SHALL serve every font from the app's own origin through `@fontsource` packages and SHALL NOT request fonts, CSS or scripts from any other origin.

**R2.3** WHEN the language is Hindi, THE SYSTEM SHALL render Hindi text in Noto Sans Devanagari (weights 400, 600, 700), set `lang="hi"` on that text and on `<html>`, and apply the Devanagari line height from design.md section 2.

**R2.4** THE SYSTEM SHALL NOT render text smaller than 16 px anywhere, and SHALL NOT use Cinzel below 24 px.

AC
- Playwright records every network request on each screen and fails if any has an origin other than the app's.
- A unit test fails if any `@import` or any `url()` in `theme.css` that is not a `data:` URI points to an absolute or protocol-relative address (`http:`, `https:`, `//`).
- Playwright computes the font size of every text node on every gallery state and fails below 16 px.

---

## R3. Surfaces: wood, brass, engraving

**R3.1** THE SYSTEM SHALL draw the background as dark wood from CSS gradients and one inline SVG noise tile (under 1 KB), with the layer values in design.md section 3, and SHALL NOT ship any texture or photo image.

**R3.2** THE SYSTEM SHALL draw tiles in the four tones in design.md section 4 (plaque, brass plate, danger, lit brass) and every tile SHALL show the states default, hovered, scanned, chosen, current, and disabled with the exact styles in that section.

**R3.3** THE SYSTEM SHALL make brass plates look engraved: a brass gradient face, a 1 px light lip under dark text, and an inset bevel, using the values in design.md section 4.

**R3.4** THE SYSTEM SHALL show a hovered, scanned or focused tile with a two-tone ring (dark inner, glow outer) so the ring meets 3:1 on both brass and wood.

AC
- A build check fails if `dist/` contains any `.png`, `.jpg`, `.webp` or `.avif` file outside `dist/mediapipe`, or any single image over 20 KB.
- A unit test on the Tile component renders each tone and state and asserts the class names from design.md section 4.
- The contrast test (R1) includes the hover ring and text on the hovered plaque.

---

## R4. Layout, density and targets

**R4.1** THE SYSTEM SHALL make every selectable element at least 120 px in its smallest dimension at every supported viewport, including settings controls, onboarding buttons and error buttons. Text fields are the only exception (R16.6).

**R4.2** THE SYSTEM SHALL fit the board (every page, mode and state) in the viewport with no vertical or horizontal scroll at 1366x768, 1920x1080 and 1024x768, and also at the compact sizes 1366x657 and 1024x720.

**R4.3** THE SYSTEM SHALL pick a density from the viewport: roomy (height 740 or more), compact (height 648 to 739), large (width 1600 or more and height 1000 or more), with the paddings, gaps and heights in design.md section 5.1.

**R4.4** WHEN the viewport is below the supported minimum (under 1024x720 for widths under 1280, or under 1280x648 for wider), THE SYSTEM SHALL replace the board with a "Make this window larger" screen that offers a full screen button, and SHALL NOT render a scrolling or clipped board.

**R4.5** THE SYSTEM SHALL offer a Full screen tile on the board rail, and the Start button on the landing page SHALL request full screen on a best effort basis (a refusal changes nothing).

**R4.6** THE SYSTEM SHALL lay out the board as in the sketches in design.md section 5 (two column rail, strip, content, history) for the three required sizes.

AC
- Playwright, for each size above and for every board gallery state: `document.documentElement.scrollWidth <= innerWidth` and `scrollHeight <= innerHeight`.
- Playwright measures every `button`, `[role=button]`, `[data-tile-id]`, `a`, `select`, `input[type=range|radio|checkbox]` and its label hit box, and fails if `min(width, height) < 120`, except the allowlist in R16.6.
- A unit test of `densityFor(width, height)` covers each boundary.

---

## R5. Landing page

**R5.1** WHEN the app opens, THE SYSTEM SHALL show a landing page whose first viewport (no scrolling at 1366x768, 1920x1080, 1024x768) contains: what Planchette is (one sentence), who it is for (speaker, partner, caregiver, one line each), a privacy line, the talking dial illustration, and exactly one start button.

**R5.2** THE SYSTEM SHALL label the start button "Start" with the sub label "Uses your camera. Video never leaves this device.", and the button SHALL be at least 120 px tall and 320 px wide.

**R5.3** WHEN the start button is chosen, THE SYSTEM SHALL request full screen (R4.5) and go to the camera screen. The mouse alternative is offered on the camera screen (R6.2), not on the landing page.

**R5.4** THE SYSTEM SHALL show below the first viewport, reachable by scrolling or Tab: "How it works" (four steps) and "Private by design". The landing page is the only screen allowed to scroll vertically, and SHALL NOT scroll horizontally.

**R5.5** THE SYSTEM SHALL show every statistic or figure on the landing page together with a visible source link: a text link naming the source, to the verified URL, opening in a new tab with `rel="noopener noreferrer"`. The figures and URLs are supplied by the product owner before the landing task (task 27); until then the code contains no statistic, and the landing page SHALL NOT render a figure that has no source link. The source link is a selectable element and follows R4.1 (at least 120 px in its smaller dimension).

**R5.6** WHERE the user prefers reduced motion, THE SYSTEM SHALL show the dial with the word fully spelled and the planchette resting, no letter animation.

AC
- Playwright: `getByRole('button', { name: /^Start/ })` count is exactly 1 on the landing page; its box is at least 320x120; it is inside the first viewport at all three sizes.
- Playwright: landing `scrollWidth <= innerWidth` at all three sizes; first viewport contains the h1 and the start button without scrolling.
- The page has one `h1`, landmarks `main` and `footer`, and the dial has a text alternative.
- A unit test renders the landing page with a figures list from a data file (src/app/landingFacts.ts): each figure renders with a link whose href is the given URL and whose el includes 
oopener and 
oreferrer; a figure entry without a URL does not render; with the file empty (the state until the figures arrive) no figure text renders.
- Playwright: every [href^=http] on the landing page has a box of at least 120 px in its smaller dimension at the three sizes.

---

## R6. Camera permission, start up and tracking errors

**R6.1** WHEN the camera screen opens, THE SYSTEM SHALL explain in plain words why the camera is needed and that nothing is uploaded, before the browser prompt, with an "Allow camera" button (120 px minimum).

**R6.2** THE SYSTEM SHALL offer "Use the mouse instead" and "Back" on every state of the camera screen, each 120 px minimum.

**R6.3** WHILE the browser permission prompt is open, THE SYSTEM SHALL show an "Asking your browser..." state telling the user to choose Allow, with the buttons disabled and a status role.

**R6.4** WHEN permission is denied, THE SYSTEM SHALL show the denied state: heading, one sentence of cause, and numbered steps for the user's browser (Chrome, Edge, Firefox, Safari, or a generic set), plus "Try again".

**R6.5** WHEN no camera is found, THE SYSTEM SHALL show a distinct no-camera state (connect a webcam, then try again) and put "Use the mouse instead" first in the button order.

**R6.6** WHEN the camera is in use by another application, THE SYSTEM SHALL show a distinct in-use state naming the cause and suggesting closing the other app. An unclassified failure SHALL show the unknown state with "Try again".

**R6.7** WHILE face tracking starts (model download from our own origin, delegate set up), THE SYSTEM SHALL show a loading screen with a status message, and a visible non-animated ring in reduced motion.

**R6.8** WHEN face tracking fails on both GPU and CPU, THE SYSTEM SHALL show a model-error state with "Try again" and "Use the mouse instead".

AC
- Component tests render each of the eight states (intro, asking, denied, no-camera, in-use, unknown, loading, model-error) from a fake `requestCamera` and assert heading, button names and that the three error states have different headings.
- A unit test of `stepsForBrowser(userAgent)` covers Chrome, Edge, Firefox, Safari and unknown.
- Each state is in the gallery and passes R4 and R20 checks.

---

## R7. Calibration

**R7.1** WHEN calibration opens, THE SYSTEM SHALL show the positioning step: a mirrored camera preview (480x360 roomy, 400x300 compact), an oval face guide, a status line with the hint from `computePositioningHint`, a quality indicator with a text label (Good, Move closer, More light, Face the screen), and the buttons "Start calibration" and "Skip and use defaults".

**R7.2** WHEN the five dots run, THE SYSTEM SHALL show one dot at a time at its calibration position, 96 px across, with a progress ring that fills over the 1 second hold, a step indicator of five pips with "Dot 2 of 5" text, and one instruction line ("Turn your head toward the glowing dot and hold still").

**R7.3** WHILE the pose is stable on the current dot, THE SYSTEM SHALL fill the progress ring from the actual hold progress. WHEN the dot is recorded, THE SYSTEM SHALL mark its pip as done (check mark, not colour only) and move to the next dot.

**R7.4** WHEN the face is lost during the dots, THE SYSTEM SHALL pause the ring, dim the dot, and show "I can't see your face. Please look at the screen." in a status role.

**R7.5** WHEN a dot has not been reached for 10 seconds, THE SYSTEM SHALL show the hint "Turn a little further toward the dot." The hint is text only; it SHALL NOT change thresholds.

**R7.6** WHEN all five dots are recorded, THE SYSTEM SHALL show the success summary: a title, a verdict in words ("Ready" or "The movement was too small"), a small diagram of the five recorded points, the learned numbers (read-only), and "Accept and start" and "Redo".

**R7.7** WHEN the calibration is not usable (`isCalibrationUsable` is false), THE SYSTEM SHALL disable "Accept and start", show an alert explaining what to do, and put "Redo" first.

**R7.8** WHEN the caregiver chooses "Redo", THE SYSTEM SHALL return to dot 1 with all earlier recordings discarded. A "Back to positioning" button SHALL be available on the dot step.

AC
- Component tests drive a fake `CalibrationSource` through positioning, five dots, summary (usable and not usable), redo, face lost and the 10 s hint (fake timers).
- The progress ring `stroke-dashoffset` equals `circumference * (1 - progress)` for progress 0, 0.5 and 1.
- Each state is in the gallery and passes R4 and R20 checks.

---

## R8. Board shell

**R8.1** THE SYSTEM SHALL show the board as: the strip at the top of the content area, the page area, the history strip at the bottom, and the rail beside them, as sketched in design.md section 5.

**R8.2** THE SYSTEM SHALL show the partner's words in the strip: label "They said", the last heard text in `partner` size (two lines, then an ellipsis), the live interim text in italic while the partner is still speaking, and "Waiting for someone to speak." when empty.

**R8.3** THE SYSTEM SHALL expose the full partner text (not truncated) to assistive technology through a `role="status"` region.

**R8.4** THE SYSTEM SHALL show the listening state on the Mic tile as an icon and a short word (Listening, Off, Paused, No mic), and give the full sentence in the tile's accessible name ("Mic, listening", "Mic, not listening", "Mic, paused while speaking", "Mic, not available here"). The tile toggles listening. (R18.3)

**R8.5** THE SYSTEM SHALL provide a "Type" tile that opens a typed entry dialog so a caregiver can enter what the partner said when the mic is unavailable. The field is keyboard operated (R16.6), Enter submits, Escape cancels.

**R8.6** THE SYSTEM SHALL keep the rail identical on the replies, needs and spell pages (except the spell page, R11.1): Col A (Replies, Needs, Spell, Say again, Help), Col B (Mic, Type, Smart replies, Full screen, Settings).

**R8.7** THE SYSTEM SHALL show the current page tile in the lit brass tone with a check mark and `aria-current="page"`.

**R8.8** THE SYSTEM SHALL show the "Smart replies" switch in the rail at all times, with state text "On" or "Off" on the tile (privacy.md). Its accessible name SHALL be "Smart replies, on. Only text is sent. Video never leaves this device." (or "off. Using offline replies.").

AC
- Component test: strip renders heard, interim, and empty states; status region contains the full 400 character text while the visible text is clamped.
- Playwright: rail has ten tiles with the names in R8.6 in that order at all three sizes; page tile has `aria-current`.
- Playwright: Smart replies tile is visible on every board state, including glance (R12.2) and scanning.

---

## R9. Reply suggestions: loading, offline, replaced

**R9.1** THE SYSTEM SHALL show four reply tiles in a 2x2 grid, each with the reply centred vertically in the tile, left aligned for English and Hindi, in `reply` size stepped by length (design.md section 2.3), and a small source chip in the bottom right corner ("suggested", "your words", or none) in caption size.

**R9.2** WHILE smart replies are being fetched, THE SYSTEM SHALL keep the current offline replies visible and tappable, and show a ribbon: a thin shimmering bar in the gap above the reply grid, with the words "Finding replies in your voice..." in the strip. Replies SHALL NOT be replaced under the speaker's pointer while a selection ring is above 0 (the swap waits until the ring resets).

**R9.3** WHEN smart replies arrive, THE SYSTEM SHALL swap the four tiles with the 200 ms crossfade (instant in reduced motion) and announce "New replies" through the status region.

**R9.4** THE SYSTEM SHALL show a reply source chip in the strip: "Smart replies", "Offline replies: switch is off", "Offline replies: no network", or "Offline replies: smart replies unavailable". The text SHALL be derived from the cloud switch, `navigator.onLine`, and whether the last request returned replies.

**R9.5** WHEN the partner has not spoken yet, THE SYSTEM SHALL show four general replies from the offline bank so the board is never empty.

**R9.6** WHERE a reply is longer than 60 characters, THE SYSTEM SHALL step the font size down by the rule in design.md section 2.3 so it fits the tile without ellipsis (replies are at most 90 characters).

AC
- Unit test for `replyFontStep(text)` at 0, 60, 61, 90 characters.
- Unit test for `replySourceChip({cloud, online, lastRequestOk})` over all combinations.
- Hook test (fake timers) for useConversation: offline replies shown at once, ribbon on while pending, swap deferred while progress above 0, late answer for an older question ignored.
- Gallery has board-thinking, board-ai-replies, board-offline-off, board-offline-network, board-offline-failed.

---

## R10. Quick needs

**R10.1** THE SYSTEM SHALL show the nine quick needs (pain, water, toilet, move me, too hot, too cold, yes, no, wait) as a 3x3 grid of brass plates, each with a line icon (56 px at roomy density) and one or two words in `need` size, in English or Hindi. The whole sentence is spoken, and is in the tile's accessible name (for example "Water. Some water, please.").

**R10.2** THE SYSTEM SHALL give every need an icon that is decorative (`aria-hidden`) and a text label, so no meaning depends on the icon.

**R10.3** WHEN a need is chosen, THE SYSTEM SHALL speak it and add it to the history (R13).

AC
- Component test: nine tiles, names match `PHRASES` for en and hi.
- Playwright: grid cells are at least 120x120 at all three sizes and the page does not scroll.

---

## R11. Letter board and word prediction

**R11.1** WHEN the spell page opens, THE SYSTEM SHALL use the full screen (rail and history hidden) so keys can be 120 px or larger, with a Back key to return.

**R11.2** THE SYSTEM SHALL show the message bar (what has been spelled so far, a solid caret, `role="status"`), then the key grid. At widths of 1280 or more the grid is 10 columns by 4 rows; below 1280 it is 7 columns by 5 rows. The slot order is in design.md section 5.6.

**R11.3** THE SYSTEM SHALL show four word predictions in the first row, built from the typed prefix and the speaker's personal words. An empty prediction slot SHALL show a dashed outline and SHALL NOT be a target.

**R11.4** THE SYSTEM SHALL show letters as capitals in Cinzel on brass plates, and Space, Delete, Speak, Back, More as Atkinson labels with an icon. Speak SHALL be a lit brass plate that is disabled while the message is empty.

**R11.5** THE SYSTEM SHALL put `? . , ! Clear` behind a More key, in both grid layouts, that opens a six key symbols page with Back.

**R11.6** WHEN Speak is chosen, THE SYSTEM SHALL speak the message, add it to the history, clear the bar, and return to the replies page.

AC
- Unit test of `spellLayout(columns)` returns a slot list with no overlap, every letter present once, and the slot count equal to columns x rows for 10x4 and 7x5.
- Playwright: all keys at least 120x120 and no scroll at the five sizes (R4.2).
- Component test: Speak disabled when empty; a prediction tile completes the current word.

---

## R12. Glance mode and switch scanning

**R12.1** WHERE the selection mode is glance, THE SYSTEM SHALL show the strip, then a 2x2 grid of four huge targets (three replies or needs and a "More" target) separated by a gap of `clamp(120px, 14vmin, 200px)` with a dashed "rest here" ellipse in the middle, 28 percent of the screen wide and high, which is the area where the glance gesture selects nothing. The rail and history are hidden.

**R12.2** WHERE the selection mode is glance, THE SYSTEM SHALL keep the caregiver tiles (Mic, Type, Smart replies, Full screen, Settings) available in a 120 px high row in the strip, operated by mouse, keyboard or touch, and not by the glance gesture.

**R12.3** WHERE the selection mode is switch scanning, THE SYSTEM SHALL show the normal board and the scan highlight as the scanned state (design.md section 4) with no cursor.

**R12.4** WHILE the pointer holds on a quadrant, THE SYSTEM SHALL show that quadrant in the hovered state with its progress bar, and the cursor ring. (The glance gesture is a single hold on one quadrant, not a two step choice, so there is no highlighted state to show.)

AC
- Playwright: glance mode at all three sizes: four targets at least 120x120, no scroll, rest circle present, Smart replies tile present.
- Component test: only `glance-*` tiles are registered with `data-tile-id` while in glance mode; caregiver tiles carry no `data-tile-id`.

---

## R13. Speaking state and conversation history

**R13.1** WHILE a sentence is being spoken, THE SYSTEM SHALL show it large in the strip (label "Speaking", `partner` size, brass-300), with a three bar speaking indicator, dim the page area, and show "Stop" in place of "Say again" in the rail.

**R13.2** WHEN Stop is chosen, THE SYSTEM SHALL cancel the speech and return the strip to the last heard text.

**R13.3** WHEN speech synthesis is unavailable or fails, THE SYSTEM SHALL keep the sentence in the strip for 8 seconds and show "This browser cannot speak aloud. Show this to the person with you."

**R13.4** THE SYSTEM SHALL show the last three turns (two in compact density) in the history strip, newest at the bottom, labelled "You" (brass-300, bold) and "They" (parchment-muted, bold), each on one line with an ellipsis. The history list SHALL have an accessible name and the full text.

**R13.5** THE SYSTEM SHALL show "The conversation will appear here." when the history is empty.

AC
- Component tests for strip speaking state, Stop, failure notice (fake `speak` rejecting), history with 0, 1, 3 and 30 turns.
- Playwright: speaking state at all sizes has no scroll and Stop is at least 120x120.

---

## R14. Planchette cursor and selection progress

**R14.1** THE SYSTEM SHALL draw the planchette (92x108 px roomy and compact, 120x140 px large) with a glass window as the hotspot, and move it every frame through a transform without React state.

**R14.2** THE SYSTEM SHALL show a selection progress ring around the glass window: radius 30 px (39 at large), 6 px stroke in glow, over a 10 px wood-950 underlay stroke, starting at 12 o'clock, clockwise, filling linearly with the engine's `progress`. It SHALL be visible from the first frame of progress and SHALL stay on in reduced motion (it is data, not decoration).

**R14.3** THE SYSTEM SHALL show the matching bar at the bottom of the target tile (8 px, `--dwell`), so the speaker can look at either.

**R14.4** THE SYSTEM SHALL show the emergency ring (danger, radius 40) while the emergency gesture builds.

**R14.5** WHEN the face is lost, THE SYSTEM SHALL dim the cursor to 45 percent opacity and show two brass-200 pause bars in the window.

**R14.6** WHERE the source is mouse, THE SYSTEM SHALL show the planchette in place of the native cursor, because choosing by mouse is by dwell and the ring shows it coming; WHERE the mode is switch scanning, THE SYSTEM SHALL show no planchette.

AC
- Component test: ring offset for progress 0, 0.25, 1; ring hidden at 0; emergency ring independent.
- Contrast test (R1) covers glow ring on its underlay and the underlay on brass and wood.
- Playwright (reduced motion emulated): ring still advances while a fake engine feeds progress.

---

## R15. Face lost

**R15.1** WHEN the face has been lost longer than `FACE_WARNING_MS`, THE SYSTEM SHALL show a banner across the top of the page: pause icon, "I can't see your face." and "The pointer is paused. Nothing will be chosen.", at `partner` size, on wood-950 with an ember border, with `role="status"`, and dim the page area to 60 percent. WHILE a sentence is spoken, only the tiles other than the spoken one dim, and the spoken tile is lit brass with dark text and speaking bars. WHILE a sentence is spoken, only the tiles other than the spoken one dim, and the spoken tile is lit brass with dark text and speaking bars.

**R15.2** WHEN the face returns, THE SYSTEM SHALL remove the banner and dim only after the engine allows selection again.

**R15.3** THE SYSTEM SHALL NOT select anything through the UI while the face is lost: the tile click handlers for engine-originated selections are not reachable, and the banner never hides tiles from the mouse or keyboard.

AC
- Component test: banner appears at 300 ms and not before; contains the exact sentences; dim class set.
- The engine's existing tests keep passing (no change to gesture code).
- Gallery state board-face-lost.

---

## R16. Settings (caregiver)

**R16.1** THE SYSTEM SHALL open settings as a full screen dialog (`role="dialog"`, labelled, focus trapped, Escape closes, focus returns to the Settings tile) with a sticky header: title, "Done" (120 px), and a plain line "For the caregiver. Saved on this device."

**R16.2** THE SYSTEM SHALL group settings into six sections in this order: How to choose, Voice, Listening and replies, Emergency signal, About the speaker, Camera and tracking, plus a Leave section ("Stop the camera and go back to the start").

**R16.3** THE SYSTEM SHALL build every control to the 120 px rule: radio choices as full width cards at least 120 px tall; switches as full row buttons at least 120 px tall with `role="switch"`, an on/off word and a knob; sliders as `[ - ] track [ + ]` with 120x120 step buttons and a 120 px tall track hit area; voice choice as `[ Previous ] name [ Next ]`; language as two radio cards.

**R16.4** THE SYSTEM SHALL show the current value in words next to every slider ("1.0 s", "Fast").

**R16.5** THE SYSTEM SHALL show a debug switch ("Show tracking numbers", also the D key) which is the only way to show the debug overlay (R23).

**R16.6** THE SYSTEM SHALL give text fields (name, people, likes, usual phrases, typed partner text) a minimum height of 64 px and treat them as keyboard-only controls exempt from the 120 px rule. The exemption list is exactly these fields.

**R16.7** THE SYSTEM SHALL scroll vertically inside the dialog body only. The dialog SHALL NOT scroll horizontally, and the page behind SHALL NOT scroll.

**R16.8** WHEN storage is blocked, THE SYSTEM SHALL show a persistent notice in the dialog: "This browser is not saving settings. They will be lost when you close this tab."

AC
- Playwright at three sizes: open dialog, no horizontal overflow, every control at least 120 in its smaller dimension except the allowlist, focus is inside the dialog, Escape returns focus to the Settings tile.
- Component tests: each switch toggles with Space and Enter and click; sliders step with - and +; changing a setting calls the profile store (R24).
- Gallery has one state per section.

---

## R17. Emergency alert

**R17.1** WHEN an emergency is triggered (gesture or Call for help tile), THE SYSTEM SHALL immediately cover the screen with the alert (the only sudden full screen change allowed): background alarm-a/alarm-b, heading "HELP NEEDED" in `emergency-title`, one sentence in `partner` size, and a "I'm here. Stop the alarm." button, white on alarm-a, at least 160 px tall.

**R17.2** THE SYSTEM SHALL start the alarm and speak the call for help in the chosen language every 6 seconds, with no network.

**R17.3** THE SYSTEM SHALL pulse the background between alarm-a and alarm-b with a period of 2 seconds (0.5 Hz); WHERE reduced motion is preferred it SHALL show alarm-a, static. The heading includes a text and a warning triangle icon, so meaning does not rely on colour.

**R17.4** THE SYSTEM SHALL take focus to the stop button, trap focus in the alert, and use `role="alertdialog"`, `aria-modal="true"`.

**R17.5** THE SYSTEM SHALL keep the alert on screen until a caregiver activates the stop button with mouse, keyboard or switch (the head cursor does not dismiss it, to prevent accidental clearing).

AC
- Component test: renders in both languages; interval speech calls at 0 and 6 s (fake timers); stop calls `engine.clearEmergency`.
- Contrast test includes white on alarm-a and alarm-b (11.15 and 7.89) and the button text.
- Playwright (reduced motion emulated): computed background does not change over 3 s.

---

## R18. Errors and degraded states

**R18.1** THE SYSTEM SHALL show a crash screen from the ErrorBoundary with the message "Something went wrong.", "Your settings and calibration are saved.", and a "Restart the board" button, 160 px tall, in the same wood and brass style.

**R18.2** WHEN the viewport is too small, THE SYSTEM SHALL show the screen in R4.4.

**R18.3** WHEN speech recognition is not supported or fails, THE SYSTEM SHALL show the reason in the strip in ember text with an icon (on wood-950), and keep Type available.

**R18.4** WHEN the network is down, THE SYSTEM SHALL show the offline chip (R9.4) and keep everything else working, with no blocking dialog.

**R18.5** WHEN camera tracking stops while the board is open (camera unplugged), THE SYSTEM SHALL show the face lost banner with the extra line "The camera stopped. Check that it is connected." and keep the mouse, keyboard and switch working.

AC
- Gallery states: error-boundary, window-too-small, mic-unsupported, offline, camera-stopped.
- Component tests assert each message text and that the Restart button is at least 120 px.

---

## R19. Motion and reduced motion

**R19.1** THE SYSTEM SHALL use only the animations in the motion table in design.md section 7, with the listed durations and easings.

**R19.2** WHERE `prefers-reduced-motion: reduce` is set, THE SYSTEM SHALL disable every visual animation in that table (glow pulses, CSS transitions, background flicker, entrance motion, spinners, equaliser, alarm pulse) and replace each with the static version listed.

**R19.3** THE SYSTEM SHALL keep pointer smoothing, the cursor transform, and the selection progress ring and bar in reduced motion, because they are input filtering and data.

**R19.4** THE SYSTEM SHALL NOT flash more than 3 times per second anywhere, and SHALL NOT run any repeating animation with an opacity swing larger than 8 percent. One-shot entrances (fade in) and the selection flash are not repeating; the alarm pulse changes colour, not opacity.

AC
- A unit test parses `theme.css`: every `@keyframes` name and every class that uses `animation` or `transition` is neutralised inside the `prefers-reduced-motion` block.
- Playwright with `reducedMotion: 'reduce'`: for every gallery state, `document.getAnimations().length` is 0 except SVG progress ring updates (which are attribute writes, not Animations).
- Playwright without reduced motion: no gallery state produces an animation with `iterationDuration < 333 ms` and infinite iterations.

---

## R20. Input parity and assistive technology

**R20.1** THE SYSTEM SHALL let every flow (landing, camera, calibration, board, settings, emergency stop) be completed with the mouse, with the keyboard (Tab, Shift+Tab, arrow keys, Enter), and with a single switch (space bar scanning), and SHALL NOT require head gaze for any flow.

**R20.2** THE SYSTEM SHALL move focus between tiles with the arrow keys by screen position within a page, and activate with Enter. Space SHALL select exactly once per press (never both the focused button and the engine).

**R20.3** THE SYSTEM SHALL give every tile an accessible name and the role `button` (native `<button>`), name the landmarks (banner or region for the strip, `nav` for the rail, `main`, list for history), and use `aria-live` regions for partner speech, chosen reply, new replies, face lost, and offline chip changes.

**R20.4** THE SYSTEM SHALL show a visible focus indicator on every focusable element: 3 px wood-950 inner ring and 3 px glow outer ring, offset 2 px, at least 3:1 on every surface.

**R20.5** WHEN a selection is made by any input, THE SYSTEM SHALL give the same feedback: chosen state on the tile, chime (if on), and "Chosen: <text>" in the status region.

**R20.6** THE SYSTEM SHALL set `<html lang>` to the speaker language and mark inline phrases in the other language with `lang`.

AC
- Playwright keyboard script: from the replies page, Tab reaches every rail tile, arrow keys move focus to the geometrically nearest tile, Enter selects, Space selects once (count history entries).
- `@axe-core/playwright` reports zero serious or critical violations on every gallery state (colour contrast on gradients is covered by the R1 test).
- Playwright: every `[data-tile-id]` has a non-empty accessible name.
- Manual: one pass with NVDA or Narrator on landing, board, settings and emergency, recorded in the PR.

---

## R21. Privacy preserved

**R21.1** THE SYSTEM SHALL NOT add analytics, tracking, third party scripts, third party fonts or error reporting that sends content (privacy.md).

**R21.2** THE SYSTEM SHALL keep camera frames and landmarks inside `src/input`; the preview shown during calibration SHALL be a local `MediaStream` attached to a video element, never encoded or sent.

**R21.3** THE SYSTEM SHALL keep the cloud suggestions switch visible in the main UI (R8.8) and SHALL NOT change what is sent to `api/suggest` (text only).

AC
- Playwright network log: on every flow, only same origin requests, and `POST /api/suggest` bodies contain only the schema text fields.
- A grep test fails if `src/` contains `fetch(` outside `suggest/modelClient.ts`, `XMLHttpRequest`, `sendBeacon`, `gtag`, or `<script src="http`.

---

## R22. Calibration gets brightness and preview from `src/input` (boundary fix 1)

**R22.1** THE SYSTEM SHALL expose from `src/input` a `CalibrationSource` with: `getPose()`, `getBlinks()`, `getPositioning()` returning `{ faceLost, faceWidthFraction, brightness, hint }`, and `attachPreview(target: HTMLVideoElement): () => void`.

**R22.2** THE SYSTEM SHALL measure brightness inside `src/input` (a 32x24 sample at most 4 times a second, only while someone subscribes), and SHALL keep the engine's video element private (`getVideoElement` removed from the public surface).

**R22.3** THE SYSTEM SHALL NOT call `drawImage`, `getImageData`, `captureStream`, `getUserMedia`, or read `srcObject` outside `src/input`. `attachPreview` sets the stream on the element it is given and returns a detach function.

**R22.4** WHEN the preview detaches, THE SYSTEM SHALL clear the target's `srcObject` and stop brightness sampling.

AC
- Unit tests: `measureBrightness` on synthetic pixel buffers (black, grey, white); `getPositioning` returns hint strings from `computePositioningHint`; attach and detach set and clear `srcObject` on a fake element and stop sampling.
- A boundary test (reads files) fails if any file outside `src/input` contains `drawImage`, `getImageData`, `captureStream`, `getUserMedia`, `srcObject`, or `getVideoElement`. The existing import-boundary test for `@mediapipe/tasks-vision` is kept.
- `CalibrationFlow` has no `PoseSource.videoEl` and no canvas.

---

## R23. Debug overlay from a debug snapshot (boundary fix 2)

**R23.1** THE SYSTEM SHALL export from `src/input` a `DebugSnapshot` type and a `useDebugSnapshot(enabled: boolean)` hook whose fields are display ready: `{ source, delegate, fps, fpsLow, mode, yaw, pitch, blinkLeft, blinkRight, face, hoveredTileId, calibrated }` with numbers already rounded.

**R23.2** WHEN the debug setting is off, THE SYSTEM SHALL mount no overlay element, subscribe to nothing, and format nothing.

**R23.3** WHEN the debug setting is on, THE SYSTEM SHALL update the overlay at most 5 times per second and mark fps in danger style with a text "LOW" when `fpsLow` (below 24 for more than 2 seconds).

**R23.4** THE SYSTEM SHALL NOT read `EngineFrame.raw` or import `RawInputFrame` outside `src/input`.

AC
- Unit tests for the snapshot builder (rounding, `fpsLow` after 2 s below 24, face states) and for the hook subscribing only while enabled.
- Component test: overlay absent from the DOM when disabled; present with rows when enabled.
- A boundary test fails if any file outside `src/input` references `.raw` of an engine frame or `RawInputFrame`.

---

## R24. Settings and usage persist through `src/profile` (boundary fix 3)

**R24.1** THE SYSTEM SHALL store settings, speaker details, phrase usage counts and calibration in one IndexedDB profile record (schema version 2), and `SpeakerProfile` SHALL be the only definition of speaker data (name, language, people, likes, usual phrases).

**R24.2** THE SYSTEM SHALL remove `SpeakerDetails` and `speakerStore` from `src/settings`, and `src/settings/store.ts` SHALL be a thin layer of hooks over the profile store. `useConversation` SHALL read and write usage counts through the profile.

**R24.3** WHEN the app starts, THE SYSTEM SHALL load the profile before the first render of the board (1.5 s limit; on timeout it starts with defaults and applies the profile when it arrives without overwriting newer edits).

**R24.4** WHEN the profile has no schema version 2 data and the legacy localStorage keys `planchette:settings:v1`, `planchette:speaker:v1` or `planchette:usage:v1` exist, THE SYSTEM SHALL migrate their validated values into the profile, keep the language value in `profile.language`, and mark `migratedFromLocalStorage`. A version 1 profile record (name, language, calibration, usualPhrases) SHALL be upgraded without losing calibration, name, language or phrases.

**R24.5** THE SYSTEM SHALL delete a legacy localStorage key only after the new profile has been written and read back identical. IF the write, the read back or the comparison fails, THEN THE SYSTEM SHALL keep every legacy key, log a warning, and migrate again at the next start. A legacy entry that cannot be parsed SHALL be kept.

**R24.6** THE SYSTEM SHALL write changes through a single debounced writer (250 ms, flushed on `visibilitychange` and `pagehide`) so calibration, settings and usage saves cannot overwrite each other.

**R24.7** WHEN IndexedDB is unavailable, THE SYSTEM SHALL fall back to localStorage under one key owned by `src/profile` (`planchette:profile:v2`) and still work.

**R24.8** THE SYSTEM SHALL NOT use `localStorage` or `indexedDB` outside `src/profile`.

AC
- Unit tests with fake-indexeddb: v1 record to v2; empty to defaults; legacy keys with valid, partly invalid and corrupt JSON; migration idempotent; legacy keys deleted only after write and read back; failure paths (write fails, read back differs, nothing stored, read back fails, key cannot be removed) keep the keys, log a warning and migrate again at the next start; calibration survives; corrupt values fall back per field.
- Unit tests: debounced writer coalesces edits, flushes on `pagehide`, and a calibration save during a pending settings write keeps both.
- Boundary test: no `localStorage` or `indexedDB` text outside `src/profile`.
- Playwright: seed the three legacy keys, load the app, open settings, and see the seeded values; reload and see them again from the profile.

---

## R25. Verification surface

**R25.1** THE SYSTEM SHALL provide a development-only `/gallery` route (excluded from the production build) that renders each state in design.md section 8 from fixed fake data, selectable with `?state=<id>`.

**R25.2** THE SYSTEM SHALL include Playwright checks for layout, overflow, target size, motion, network origin and accessibility over the gallery at the three required sizes and the two compact sizes, and screenshot capture for review.

AC
- `npm run build` output contains no `Gallery` chunk (checked by grep in a test).
- The Playwright suite runs headless with the dev server started by `webServer` in `playwright.config.ts`, no real camera needed.
- `npm run build`, `npm test` and `npm run e2e` pass.
