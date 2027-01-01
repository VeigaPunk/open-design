---
name: data-first-dashboard
description: >-
  Use this plugin when the user has a data file and wants a dashboard, report, or chart whose numbers can be trusted.
  Triggers include "make a dashboard from this CSV", "chart this spreadsheet", "why is this total wrong".
license: MIT
metadata:
  author: VeigaPunk
  version: "0.1.0"
---

# Data-First Dashboard

Look at the data before you design. Adapted for dashboards from
[eurekabutwwkd](https://github.com/VeigaPunk/eurekabutwwkd): inspect the real
thing, prove one case from start to end, and only then build the rest.

## Workflow

### 1. Meet the data

Open the real file, not a description of it. Write `data-notes.md` with:

- the number of rows, and what one row stands for;
- each column's type, its smallest and largest value, and how many are missing;
- mixed formats, duplicates, and values that look wrong;
- the date range and the units.

### 2. Trace one record

Pick one ordinary row. Follow it through reading, cleaning, and adding up, until
it reaches the number on the screen. Work out the expected result by hand first.
Then do the same with one awkward row, such as an unusual date. If either does
not match, fix that before you design anything.

### 3. Account for every row

```text
rows in file = rows used + rows rejected + duplicates removed
```

Keep rejected rows, with the reason for each. Never skip them silently.

### 4. Design the answer

Put the answer to the main question first, as a sentence and a number. Add a
chart only when it shows something the number cannot. Start with one chart and
add the next after the first is correct. See `references/chart-choice.md`.

### 5. Show the checks

Include a small data status area with rows used, rows rejected, the date range,
and when the file was read. Let people open the list of rejected rows.

### 6. Verify

Recalculate each headline number a second way and compare. Test with an empty
file, a single row, and a very long label.

## Output

- `dashboard.html`, self-contained. `example.html` shows the format.
- `data-notes.md`, including the traced record and the second calculation

## Limits

- Never invent rows, trends, or comparison periods.
- Do not call a change significant without a test that supports it.
- If the data cannot answer the question, say so and show what it can answer.
- Leave out personal data that the question does not need.
