---
name: cited-answers
description: >-
  Use this plugin when the user is designing an AI answer, search, or research screen where people need to check the sources behind an answer.
  Triggers include "AI search screen", "answer with sources", "chat with citations".
license: MIT
metadata:
  author: VeigaPunk
  version: "0.1.0"
---

# Cited Answers

Design an answer screen that makes checking easy. The patterns come from
[Search](https://github.com/VeigaPunk/search-apk), an Android app that returns
cited answers.

## What the screen must do

- **Link claims to sources.** Put a numbered marker right after the claim it
  supports. Selecting it shows that source without losing the reader's place.
- **Describe each source.** Show the title, publisher, and date. If the date is
  unknown, say so.
- **Show what is happening.** Name the current step, such as "Reading 4
  sources". Always offer Stop.
- **Keep partial work.** After a stop or a failure, keep the text that arrived,
  mark it as incomplete, and offer Retry.
- **Say who answered.** Name the provider and mode below each answer.
- **Admit gaps.** If the sources disagree or do not cover something, say so in
  the answer.

## Workflow

1. Define who asks, what they decide with the answer, and how wrong answers hurt.
2. Write one real question and a complete sample answer. Every source must be
   real and must support its claim. If you cannot check that, label the sources
   as sample data in the interface.
3. Build one responsive HTML file covering the states in
   `references/states.md`.
4. Make the citation markers real buttons or links, with names such as "Source
   2: NOAA". They need a touch area of at least 24 px and must work by keyboard.
5. Check it at 360 px wide, with eight or more sources, and with a very long
   source title.

## Output

`index.html`: a self-contained prototype with an answered thread, source details,
and a way to view the other states. `example.html` shows the level of finish.

## Limits

- Never invent a source, quotation, or publication date.
- Do not show a confidence percentage unless the product calculates one.
- Use original branding. Do not copy an existing answer engine.
