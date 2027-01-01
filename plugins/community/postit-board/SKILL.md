---
name: postit-board
description: >-
  Use this plugin when the user has loose notes, workshop stickies, or a brain dump and wants them grouped into a visual board and a brief.
  Triggers include "sort these notes", "make an affinity map", "turn this brainstorm into a brief".
license: MIT
metadata:
  author: VeigaPunk
  version: "0.1.0"
---

# Post-it Board

Sort loose notes without losing what people wrote. Inspired by
[omarchy-postits](https://github.com/VeigaPunk/omarchy-postits), three small
note widgets that keep everything in a local file.

## Workflow

1. **Collect.** Accept pasted text, a list, or a file. The note widgets save to
   `~/.local/share/gkeep/notes.json`. Read that file only when the user asks for
   it, and never change it.
2. **Number every note.** Keep the wording exactly as written, including typos.
   Record the author and time if they are given.
3. **Sort by meaning.** Group notes that point to the same need, not notes that
   share a word. Name each group with a short sentence that says what the notes
   are telling you. "People lose their place" is useful. "Navigation" is not.
4. **Keep the misfits.** Notes that fit nowhere go under "On its own". Notes that
   disagree stay next to each other and are marked.
5. **Build `board.html`.** Use the colors in `references/board.md`. Notes can be
   moved by pointer and by keyboard, and the board can be printed.
6. **Write `brief.md`.** One page: what the notes say, what to decide, and what
   is still unknown. Each statement lists the numbers of the notes behind it.
7. **Count.** The notes on the board must equal the notes you received.

## Output

- `board.html`, self-contained. `example.html` shows the format.
- `brief.md`

## Limits

- Do not rewrite, merge, or drop a note. Put a summary in the group's name.
- Do not treat the number of notes as a vote unless the user says it is.
- Remove names and personal details before sharing if the user asks for it.
- Keep private notes local. Do not upload them.
