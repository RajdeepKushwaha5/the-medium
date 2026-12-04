---
inclusion: manual
---

# Release checklist

Run this before every release, in order. Fix a failure before moving to the next item.

1. **Build.** `npm run build` (`tsc -b && vite build`). No type errors, no build warnings about missing modules.
2. **Tests.** `npx vitest run`. Every test passes. `npx playwright test`, one process at a time. Every check passes at all five window sizes.
3. **Screenshots.** `npm run screenshots`. Look at every image under `docs/screenshots/`. Nothing clipped, nothing unreadable, the theme still looks like dark wood and brass, not a generic app.
4. **No secrets.** `git diff` and a search of the diff for `GEMINI_API_KEY`, any other key or token, and any `.env` file that is not `.env.example`. The key lives only in the serverless function's environment, never in a committed file or in the browser bundle.
5. **No dashes.** Search the diff for an em dash (—) or an en dash (–), in code, comments, commit messages and docs. Replace with a comma, a colon, a full stop, or "to".
6. **No trademark.** Search the diff, case-insensitive, for the word this product must never use (spelled out in `theme.md`). It must not appear in code, copy, comments, file names or asset names.
7. **README numbers match the code.** Every number in `README.md` (test counts, Playwright check counts, the measured selections result, any percentage) was produced by a command that was actually run during this release, not carried over from an older run. Re-run `npx vitest run`, `npx playwright test` and `npm run measure`, and update the numbers if they changed.
