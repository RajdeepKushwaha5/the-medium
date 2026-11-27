---
inclusion: always
---

# Privacy

- **Video and face landmarks never leave the device.** Camera frames and MediaPipe landmark data stay in the browser tab; they are never uploaded, logged, or sent to any server.
- Only **text** is sent off device: the conversation transcript and the speaker profile, and only to `api/suggest` for reply generation.
- A **visible off switch** for cloud suggestions is always available in the main UI, not buried in settings. When off, everything stays local (phrase bank only).
- **No analytics, no tracking, no third-party scripts.** Do not add telemetry of any kind, including error reporting that sends user content.
- The Gemini API key lives only in the serverless function, never in the browser bundle.
