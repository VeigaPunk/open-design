---
name: aft-captions
description: >-
  Use this plugin when the user has a recording and wants a transcript, captions, or subtitles designed for a video or page.
  Triggers include "caption this video", "make subtitles", "transcribe this recording".
license: MIT
metadata:
  author: VeigaPunk
  version: "0.1.0"
---

# AFT Captions

Turn speech into captions that are accurate, easy to read, and matched to the
design.

## Workflow

### 1. Get a transcript with times

Use the first option that applies:

1. The user already has a transcript or caption file. Start from it.
2. The agent has a speech-to-text tool that accepts files. Use it.
3. The speech tool only listens to a microphone, and the machine runs Linux. Use
   [AFT](https://github.com/VeigaPunk/allience-frontier-transcription), which
   plays a file into a virtual microphone:

   ```sh
   aft doctor
   aft start talk.mp4
   aft status
   aft stop
   ```

   `aft start` changes the default microphone and moves running capture streams
   to the recording. Ask first, and ask the user to close any calls. Run
   `aft stop` even if something fails, because it restores the original routing.
   If AFT is missing, link to its page and let the user install it.

If none applies, ask for a transcript. Never make up words that you did not hear.

### 2. Correct the text

Fix names, numbers, and punctuation. Keep the speaker's wording. Mark unclear
speech as `[unclear 02:14]`, and include sounds that matter, such as `[applause]`.

### 3. Split into captions

Follow `references/caption-rules.md`. Break lines where a speaker would pause.
Save the result as `captions.vtt`.

### 4. Design the captions

Build `captions-preview.html`, which shows the captions over a bright, a dark,
and a busy background. Keep them clear of titles, logos, and player controls.

### 5. Check

Confirm that times never overlap or run backward, that the last caption ends
before the recording does, and that every `[unclear]` mark is reported.

## Output

- `transcript.md`
- `captions.vtt`
- `captions-preview.html`

## Limits

- Use recordings that the user has the right to transcribe.
- Do not upload a recording to a service without permission.
- Automatic transcripts contain errors. Ask for a human check before publishing.
