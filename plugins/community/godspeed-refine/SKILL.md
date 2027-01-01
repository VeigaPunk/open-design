---
name: godspeed-refine
description: Use this plugin when the user has an existing design artifact (page, screen, deck, dashboard, component) and wants it better without starting over. It names the quality axes, tries several small changes side by side, and keeps only those that improve at least one axis and harm none. Triggers include "godspeed", "make this better", "polish this", "try a few options and keep the best".
license: MIT
metadata:
  author: VeigaPunk
  version: "0.1.0"
---

# Godspeed Refine

Improve an existing design by trying cheap variants side by side and keeping
only the ones that help without hurting. Adapted for design work from the
[Godspeed directive](https://github.com/VeigaPunk/godspeed-directive):

1. **Name the axes.**
2. **Iterate cheap, in parallel.**
3. **Keep moves that improve any axis and harm none.**
4. **Don't aim. Let the frontier walk itself.**

Act instead of planning out loud. Read the artifact, state your assumptions in
one line, and start. Ask a question only when there is no artifact to work on,
or when a choice would change what the design is for.

## Workflow

### 1. Read and baseline

Read the artifact, its design system or tokens, and the user's goal. Save an
untouched copy as `godspeed/before.html` (use the artifact's own extension).
List what must not change: facts, links, legal text, brand tokens, working
interactions, and anything the user locked.

### 2. Name the axes

Pick four to six axes that matter for this artifact. Always include
**completeness** (nothing the reader needs was lost) and **brand fit**. Mark
each axis as measured or judged. See `references/axes.md` for a menu and for
how to check each one. Record the baseline for every axis before editing.

### 3. Make cheap variants in parallel

Create three to five variants from the same baseline, unless the user asked for
a different number. Each variant is **one move**: one clear change, described in
one sentence, aimed at one axis. Make them different in kind, not in degree.
Write them as `godspeed/round-1/a.html`, `b.html`, and so on. If the agent can
run tool calls in parallel, write and check them together.

### 4. Give verdicts, not scores

Compare each variant with the baseline on **every** axis, using one word:

- `improved`
- `harmed`
- `unchanged`

Do not use 1-10 ratings or totals. A total lets a gain on one axis hide a loss
on another. For a measured axis, give the before and after values, and only if
you actually checked them. Otherwise label the verdict as judged and say what
you saw.

### 5. Keep or drop

- **Keep** a variant when at least one axis improved and none was harmed.
- **Drop** it when any axis was harmed, or when nothing improved.
- A variant that gains a lot on one axis and loses on another is a **trade**.
  Do not apply it. Report it, because the user should make that call.

Combine the kept moves in the real artifact as the smallest patch that does the
job. Then check every axis again: two good moves can clash once they are
together. If the combination harms an axis, remove the move that caused it.

### 6. Repeat or stop

Start the next round from the new baseline and choose the axes again. Stop
after three rounds, or sooner when a round keeps nothing. Stopping with
"nothing better found" is a valid result. Never force a change to show progress.

## Output

- The refined artifact, patched in place.
- `godspeed/before.html`: the untouched original.
- `godspeed/board.html`: a self-contained page that shows the original, the
  kept result, each variant, and its verdicts. `example.html` shows the format.
- `godspeed/log.md`: one short entry per round, in the format given in
  `references/round-log.md`.

Finish with a short message: what changed, which axes improved, which variants
were dropped and why, and any trade the user should decide.

## Limits

- Edit only the artifact and the `godspeed/` folder.
- Do not invent facts, numbers, quotes, or logos to fill a layout.
- Do not publish, deploy, or send anything.
- If the brief needs a new concept rather than a better version, say so and
  hand over to a creation workflow.
