---
name: voiceover-script
description: >-
  Use this plugin when the user needs a voiceover, narration, or spoken version of a text for a video, demo, audiobook, or audio guide.
  Triggers include "write a voiceover", "narrate this", "turn this page into audio".
license: MIT
metadata:
  author: VeigaPunk
  version: "0.1.0"
---

# Voiceover Script

Write for the ear, then mark how it should sound. The pacing and tone notes are
adapted from
[allience-frontier-free-tts](https://github.com/VeigaPunk/allience-frontier-free-tts).

## Workflow

1. **Choose the job.** Either write new narration, or read an existing text word
   for word. In the second case, do not change the wording.
2. **Set the length.** Plan about 130 to 150 spoken English words per minute.
   Other languages differ, so treat the time as an estimate and say so.
3. **Write for listening.** Use one idea per sentence and put the important word
   last. Write numbers and abbreviations the way they are spoken. Read each
   sentence in your head, and split it if it needs two breaths.
4. **Add direction.** Choose one tone and one pace from
   `references/delivery.md`. Mark pauses and emphasis only where they change the
   meaning. Add a pronunciation list for names and terms.
5. **Split it.** Keep each part to one scene, or about 200 to 400 words. Number
   the parts so that one can be redone without the others.
6. **Match the picture.** For a video, add a column with what is on screen during
   each line.

## Output

- `voiceover.md`: parts, direction, and pronunciation list
- `voiceover/part-01.txt` and so on: only the words to be spoken

Report the word count and the estimated time.

If the user wants audio as well, hand the plain text parts to the voice provider
that is set up in their workspace. Tell them first if it costs money.

## Limits

- Do not imitate a real person's voice without their permission.
- Do not invent product claims, prices, or quotations.
- Keep direction out of the plain text files, or the voice may read it aloud.
