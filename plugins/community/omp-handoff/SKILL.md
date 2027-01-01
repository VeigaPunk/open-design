---
name: omp-handoff
description: >-
  Use this plugin when the user has a finished design and wants to hand it to the OMP (oh-my-pi) coding agent as a complete, buildable package.
  Triggers include "hand this to omp", "build this design with omp", "export for oh-my-pi".
license: MIT
metadata:
  author: VeigaPunk
  version: "0.1.0"
---

# Handoff to OMP

Turn a finished design into a folder that the [OMP](https://github.com/can1357/oh-my-pi)
coding agent can build from without guessing.

## Workflow

1. **Read the design.** Open every file it uses: markup, styles, images, fonts,
   and the design system. Note anything that is missing or only implied.
2. **Copy the source.** Put the files in `handoff-omp/design/` with their
   relative paths intact, so the original still opens offline. Never copy `.env`
   files, tokens, or credentials.
3. **Write `handoff-omp/tokens.json`.** List the colors, type sizes, spacing,
   radii, and shadows that are really used, with a name and a value for each.
4. **Write `handoff-omp/BRIEF.md`** using the structure in
   `references/brief.md`. Describe every state the design shows, and list the
   states it does not show as open questions.
5. **Check the package.** Every file named in the brief exists. Every color in
   the brief is in `tokens.json`. Nothing points to a path outside the folder.
6. **Give the user the command.** Do not run it for them:

   ```sh
   cd <target-repo>
   omp @<path-to>/handoff-omp/BRIEF.md "Build this design. Start with the acceptance checks."
   ```

## Output

- `handoff-omp/BRIEF.md`
- `handoff-omp/tokens.json`
- `handoff-omp/design/`

Finish with the command, the number of files packaged, and the open questions.

## Limits

- Do not install OMP, start an agent, or edit the target repository.
- Do not fill gaps with invented behavior. Put them under open questions.
- Check that the licenses of fonts and images allow them to be passed on. List
  any you cannot confirm.
