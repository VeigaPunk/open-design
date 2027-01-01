---
name: tower-screen-set
description: >-
  Use this plugin when the user needs three or more connected screens that must feel like one product, such as a full flow, an onboarding sequence, or an app section.
  Triggers include "design the whole flow", "make these five screens", "tower".
license: MIT
metadata:
  author: VeigaPunk
  version: "0.1.0"
---

# Tower Screen Set

Design a group of screens in parallel without letting them drift apart. Adapted
from [Tower mode](https://github.com/VeigaPunk/tower-mode): one coordinator
plans, each piece has one owner, and the coordinator joins and checks the result.

## Workflow

### 1. Write the contract

Create `flow/contract.md` before any screen. It holds what every screen shares:

- the user's path, and the one job of each screen;
- file names and the links between them;
- shared parts such as the header, navigation, buttons, and messages;
- one set of sample data: the same person, dates, prices, and names throughout;
- the states that each screen must include.

Put the shared styles in `flow/shared.css`. Use `references/contract.md` as the
template.

### 2. Assign owners

Give each screen exactly one owner and one file. Only the coordinator edits the
contract and `shared.css`. With subagents, give each one the contract, its
screen, and its file path. Without them, work through the screens one by one
under the same rules.

An owner that needs a shared change asks for it in its handoff. It does not make
a private copy.

### 3. Build the screens

Each owner delivers a working page with its required states, and reports the
file changed, what is unfinished, and any shared change it needs.

### 4. Join and check

The coordinator opens the screens in the order a user would and checks:

- every link leads to the right screen, including going back;
- sample data matches on every screen;
- the same action has the same name and look everywhere;
- no screen redefines a shared style;
- each page works at 360 px and 1280 px wide.

Fix shared problems in the shared file. Send a screen problem back to the file's
owner.

## Output

- `flow/index.html`, which links to the screens in order
- one HTML file per screen, plus `flow/shared.css`
- `flow/contract.md`

Report what was checked, what is unfinished, and any choice the user should
make. Do not say a screen was checked if you did not open it.

## Limits

- For one or two screens, skip this process and design them directly.
- Never let two owners write to the same file.
