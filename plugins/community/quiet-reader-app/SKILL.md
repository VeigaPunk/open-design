---
name: quiet-reader-app
description: >-
  Use this plugin when the user wants a calm, text-first mobile app for finding, saving, or reading things, such as a library, archive, or document finder.
  Triggers include "a minimal reading app", "a quiet library search", "text-only dark mobile app".
license: MIT
metadata:
  author: VeigaPunk
  version: "0.1.0"
---

# Minerva Quiet Reader

Design a small app that does one thing: helps someone find something to read.
The interface follows [Minerva App](https://github.com/VeigaPunk/minerva-app), an
Android app. This plugin covers the interface only.

## Principles

- **One search bar.** The first screen is ready to type in. There is no
  onboarding, feed, or account.
- **One typeface.** Use a monospaced family for everything, and build order with
  size, weight, and brightness.
- **True black.** The background is `#000000`. Surfaces are separated by thin
  lines or small steps of gray, not by shadows.
- **One switch at most.** If there are two kinds of content, use one two-part
  switch above the results.
- **The button tells the truth.** It reads Download, then shows progress, then
  reads Open. A failure says what happened and what to do next.

## Workflow

1. Name the content, its source, and the details people use to choose: title,
   author, year, format, and size.
2. Write realistic sample results. For books, use public-domain titles with
   correct authors and years.
3. Build one responsive HTML file with the tokens in `references/tokens.md`.
4. Include these states: ready, searching, results, downloading, ready to open,
   no results, and no connection.
5. Check it at 360 px wide, with long titles, with text enlarged to 200%, and
   with the keyboard only.

## Output

`index.html`: a self-contained mobile prototype with working search, switch, and
button states. `example.html` shows the level of finish.

## Limits

- Use public-domain, open-access, or licensed sources. Do not design around
  sources that share works without permission.
- Do not add recommendations, streaks, ratings, or ads unless the user asks.
- Do not claim privacy features that the product does not have.
