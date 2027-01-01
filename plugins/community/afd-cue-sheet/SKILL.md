---
name: afd-cue-sheet
description: >-
  Use this plugin when the user is making a video or animation and wants its timing to follow a soundtrack, voiceover, or sound effect.
  Triggers include "sync this animation to music", "make a cue sheet", "time the cuts to the audio".
license: MIT
metadata:
  author: VeigaPunk
  version: "0.1.0"
---

# AFD Cue Sheet

Time motion to what is really in the audio instead of guessing. Analysis uses
[AFD](https://github.com/VeigaPunk/allience-frontier-dlp), a Linux audio tool, or
`ffmpeg` on other systems.

## Workflow

### 1. Get the audio

Use the file the user provides. If the sound only exists as playback on a Linux
computer and the user has the right to record it, AFD can capture one program:

```sh
afd doctor
afd devices
afd record --app <name> --duration 30 -o soundtrack.flac
```

Ask before recording. AFD reroutes that program's audio while it records, and
restores it afterward. It does not record the microphone or break copy
protection. If AFD is missing, link to its page and let the user install it.

### 2. Measure

```sh
afd analyze soundtrack.flac --json > audio-analysis.json
```

This gives the duration, loudness, sections, and silence. Without AFD, use:

```sh
ffmpeg -i soundtrack.flac -af silencedetect=noise=-40dB:d=0.3 -f null -
```

Neither command finds beats. Take the tempo from the user or the track's
credits, or mark it as an estimate.

### 3. Write the cues

Create `cues.json` in the format in `references/cue-format.md`. Give each cue a
time, a source (`measured`, `supplied`, or `estimated`), and one visual action.
Use the strongest moments only. Three to six cues are enough for 20 seconds.

### 4. Preview

Build `cue-sheet.html`: a timeline with the sections, silences, and cues, and a
play button for the local audio file. Nothing plays until the user presses it.

### 5. Hand over

Pass `cues.json` to the motion step. Movement should **finish** on a hit, so
start it earlier by its own duration. Leave silences still, or use them for text.

## Output

- `audio-analysis.json`
- `cues.json`
- `cue-sheet.html`

## Limits

- Use audio that the user has the right to use. Recording it does not give them
  a license to publish it.
- Do not present an estimated time as a measured one.
- Motion must still make sense with the sound off and with reduced motion on.
