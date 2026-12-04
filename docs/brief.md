# The Medium: product brief

## One line

A free talking board for people who cannot speak or move. It runs in the browser on any webcam: the user picks words with small head movements and blinks, The Medium listens to the conversation, suggests whole replies, and speaks the chosen one aloud.

## Who it is for

- **Primary user (the "speaker"):** a person with ALS, a brainstem stroke, cerebral palsy or locked-in syndrome. They can move their head a little or blink, but cannot speak or type.
- **Conversation partner:** a family member, nurse or friend sitting next to them.
- **Caregiver:** the person who sets it up, and who must be alerted in an emergency.

## The problem

- Eye gaze communication devices cost Rs 25,000 to Rs 2,00,000+ in India ($2k to $15k+ in the US). Most families never get one.
- Even with a device, gaze typing runs at 8 to 10 words per minute. A conversation moves at about 150.
- Research shows the gap can be closed with prediction: Google's SpeakFaster study (Nature Communications) gave an ALS eye gaze user 61% more speed using language model phrase prediction, and one turn of conversation context more than doubles prediction accuracy (NAACL 2022).

## The theme

The 1890 talking board spelled out messages with an unseen hand moving a small pointer called a planchette. Here the hand is real and the pointer is the speaker's head. The look is a candle lit talking board: dark wood, brass letters, a glowing planchette as the cursor. The spooky skin must never cost readability: high contrast, huge targets, calm motion. (Never use the trademark "Ouija".)

Category: **Frankenstein**. It stitches together things that do not belong together: a Victorian parlour game, face tracking computer vision, speech recognition, a language model and speech synthesis.

## Core experience

1. **Calibrate (under 30 seconds).** The caregiver opens the page, allows the camera, and the speaker follows a glowing dot to 5 points. The Medium learns the speaker's comfortable head range and natural blink length.
2. **Point.** Small head movements move the planchette across the board, smoothed so it feels steady, with the range scaled to the speaker's own movement.
3. **Choose.** Three ways, the caregiver picks one: dwell (hold on a tile), a deliberate long blink, or a two step "glance" mode with four huge targets for users with very little control.
4. **Listen.** When the partner speaks, The Medium transcribes it and shows it at the top of the board.
5. **Suggest.** Four whole replies appear in large tiles, written in the speaker's own voice using a short profile (name, family names, likes, usual phrases). Example: partner says "Do you want the window open?", tiles show "Yes please, it is stuffy", "No, I am cold", "Only a little", "Ask me later".
6. **Speak.** The chosen reply is spoken aloud in English or Hindi and added to the conversation history.
7. **Spell when needed.** A letter board with word prediction for anything the suggestions miss.
8. **Quick needs.** One step pages for the things that matter most: pain, water, toilet, move me, too hot, too cold, yes, no, stop.
9. **Emergency.** A dedicated gesture (for example eyes closed hard for 2 seconds, or looking far up and holding) plays a loud alarm and shows a full screen alert for the caregiver. It must work even when the network and the language model are down.

## Non negotiables

- **Privacy:** video never leaves the device. Face tracking runs locally in the browser. Only the transcribed text and the profile are sent for suggestions, and the speaker can turn that off.
- **Works offline:** if the language model is unavailable, suggestions fall back to a local phrase bank ranked by the conversation, so the board is never empty.
- **Accessible:** WCAG 2.2 AA contrast, targets at least 120 px, every flow also usable with a mouse, keyboard or a single switch (space bar), reduced motion respected.
- **Fails safe:** if the face is lost the planchette stops and says so; it never selects by accident.
- **Free:** free tiers only, no paid services, no special hardware.

## What "great" looks like in the demo

A real conversation filmed in one take: the partner asks three questions, the speaker answers each in a few seconds using only head movements and blinks, one answer in Hindi, then triggers the emergency alert. Then a side by side: letter by letter spelling versus The Medium suggestions, words per minute counted on screen.

## Technology (proposed, Kiro to confirm in the design)

- Vite, React, TypeScript, Tailwind CSS
- MediaPipe Tasks Vision FaceLandmarker (head pose from the transformation matrix, blink from blendshapes), running off the main thread
- Web Speech API for speech recognition and speech synthesis (English and Hindi)
- Google Gemini free tier for reply suggestions, called through a tiny serverless function so the key is never in the browser
- Local phrase bank and profile in IndexedDB
- Vitest for unit tests, Playwright for end to end tests with a recorded face video as fake camera input
- Deployed on a free static host plus one serverless function

## Out of scope

- Real eye gaze (iris) tracking as the main pointer. Head pose is far more reliable on cheap webcams; iris tracking can be a stretch goal.
- Accounts, multi device sync, native apps.
- Medical claims. This is a communication aid, not a medical device.
