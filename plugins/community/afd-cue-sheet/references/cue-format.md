# Cue format

```json
{
  "audio": "soundtrack.flac",
  "duration": 20.0,
  "tempo": { "bpm": 96, "source": "supplied" },
  "cues": [
    { "time": 0.0, "source": "measured", "event": "sound starts", "action": "background fades in", "motion": 0.6 },
    { "time": 7.4, "source": "measured", "event": "new section", "action": "cut to product", "motion": 0 },
    { "time": 12.1, "source": "measured", "event": "silence starts", "action": "hold on price", "motion": 0 }
  ]
}
```

`time` and `motion` are in seconds. To land on the cue, the animation starts at
`time - motion`. If that is below zero, start at zero and shorten the movement.

A beat lasts `60 / bpm` seconds. At 96 bpm that is 0.625 seconds.
