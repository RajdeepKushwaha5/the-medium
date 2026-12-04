---
inclusion: always
---

# Product: The Medium

## What it is
A free, browser-based communication board for people who cannot speak or move (ALS, brainstem stroke, cerebral palsy, locked-in syndrome). The user controls a cursor with small head movements and blinks, The Medium suggests whole replies, speaks them aloud, and falls back gracefully when the network is down.

## Users
- **Speaker**: person with severe motor and speech impairment, the primary user of every interaction.
- **Conversation partner**: family member, nurse, or friend sitting nearby.
- **Caregiver**: sets up the device and profile, must be reachable in an emergency.

## Core flows
1. **Calibrate** (under 30 s): speaker follows a dot to 5 points; app learns their head range and blink length.
2. **Point**: head movements move the planchette cursor, smoothed and scaled to the speaker's range.
3. **Choose**: caregiver picks one mode: dwell, long blink, or two-step glance (four huge targets).
4. **Listen**: partner's speech is transcribed and shown at the top of the board.
5. **Suggest**: four whole-sentence replies appear, written in the speaker's voice from their profile.
6. **Speak**: chosen reply is spoken aloud (English or Hindi) and added to conversation history.
7. **Spell**: letter board with word prediction for anything suggestions miss.
8. **Quick needs**: one-step tiles for pain, water, toilet, move me, too hot, too cold, yes, no, stop.
9. **Emergency**: dedicated gesture (eyes closed hard for 2 s) triggers loud alarm and full-screen alert; works offline.

## Non-negotiables
- Video never leaves the device; face tracking is local.
- Works fully offline: local phrase bank replaces Gemini when unavailable.
- WCAG 2.2 AA contrast; targets at least 120 px; usable with mouse, keyboard, or single switch (space bar); respects `prefers-reduced-motion`.
- If face is lost, cursor stops and shows a warning. It never selects accidentally.
- Free tier only, no special hardware.

## Aesthetic
Candlelit talking board: dark wood, brass letters, glowing planchette cursor. The spooky theme must never compromise readability or contrast. Do not use the trademark "Ouija".
