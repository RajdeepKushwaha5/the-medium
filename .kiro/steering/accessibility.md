---
inclusion: always
---

# Accessibility

- Target **WCAG 2.2 AA** in every screen and state.
- Every selectable target is at least **120 px** in its smallest dimension.
- **Full input parity**: every flow works with mouse, keyboard (arrow keys, enter, tab), and a single switch (space bar). Never build a head-gaze-only interaction.
- Respect `prefers-reduced-motion`: disable **visual animations only**, specifically tile glow pulses, CSS transitions, and background flicker. Pointer smoothing (the One Euro filter) is input filtering, not an animation; it stays on regardless of this preference.
- If the face is lost, the planchette stops and a clear message is shown. **The cursor must never select while the face is lost.**
- Test with a screen reader where practical; every tile has an accessible name and role.
