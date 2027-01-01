# Godspeed Refine

Improves a design you already have. The agent names what "better" means for that
artifact, tries a few small changes side by side, and keeps only the ones that
improve something and harm nothing.

It differs from a score-based critique loop in two ways: variants are compared
side by side instead of patched one after another, and there is no total score,
so a gain in one place cannot hide a loss in another. Changes that help one thing
and hurt another are shown to you instead of being applied.

Open `example.html` to see the board it produces.

## Try it

> Godspeed this page: easier to scan and book on a phone.

> Try four small variants of this pricing section and keep only what helps.

## What you get

| File | Contents |
| --- | --- |
| Your artifact | Patched in place with the kept changes |
| `godspeed/before.html` | The untouched original |
| `godspeed/board.html` | Original, result, variants, and verdicts |
| `godspeed/log.md` | One short entry per round |

## Capabilities

`prompt:inject`, `fs:read`, and `fs:write`. There are no scripts, no network
access, and no connectors. It never publishes or deploys.

## Use it in another agent

The folder works as a plain Agent Skill. Copy it into your agent's skills
directory. Only `open-design.json` is specific to Open Design.

## Source

Adapted for design work from
[godspeed-directive](https://github.com/VeigaPunk/godspeed-directive), listed on
[DS4CC](https://ds4cc.com). MIT license.
