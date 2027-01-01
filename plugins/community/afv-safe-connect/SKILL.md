---
name: afv-safe-connect
description: >-
  Use this plugin when the user wants a prototype or dashboard to use real data from an API that needs a key, token, or password.
  Triggers include "connect this to our API", "use real data", "where do I put the API key".
license: MIT
metadata:
  author: VeigaPunk
  version: "0.1.0"
---

# AFV Safe Connect

Give a prototype real data while the key stays out of the conversation and out
of the page. Secrets are read with
[AFV](https://github.com/VeigaPunk/ds4cc-marketplace/tree/main/allience-frontier-vault),
a command-line tool for 1Password on Linux and macOS.

## The main rule

Anything in a web page can be read by everyone who opens it. A key therefore
never goes into HTML, browser JavaScript, a URL, or an exported file. The page
reads a data file, or calls a small server that holds the key.

## Workflow

1. **Inspect.** List the data the design needs and the API calls that supply it.
   Search the project for keys that are already exposed. If you find one, say
   which file it is in without repeating the value, and advise replacing it.
2. **Choose the connection.**
   - *Snapshot:* a script fetches the data and writes `data.json`. Choose this
     for reports and demos.
   - *Local server:* a small server adds the key and returns only the fields the
     page needs. Choose this when data must be current.
3. **Find the credential by name.** These commands do not print secrets:

   ```sh
   afv status
   afv ls --json orders
   afv show --json Work/Orders-API
   ```

   If AFV is missing or not logged in, ask the user to install it or to run
   `afv login` in their own terminal. Never ask them to paste a key in the chat.
4. **Run with the secret.** It exists only inside that command:

   ```sh
   afv run -e ORDERS_TOKEN=Work/Orders-API/token -- node fetch-orders.ts
   ```

   Ask before the first request to a live service. Use read-only requests unless
   the user asked for more.
5. **Design the real states.** Add loading, empty, error, and out-of-date states,
   and show when the data was last updated.
6. **Verify.** Follow `references/checks.md` before sharing or deploying.

## Output

- the updated artifact
- `fetch-<name>.ts` or `server.ts`, which reads the key from its environment
- `CONNECT.md`, with the command, the credential's name, and the fields used

## Limits

- Never run a bare `afv get`, print the environment, or turn off masking.
- Send a secret only to the service it belongs to.
- Do not save personal data in `data.json` unless the design needs it and the
  user agreed.
- Do not deploy without approval.
