---
name: netsshark-preview-check
description: >-
  Use this plugin when a published page, preview link, custom domain, or local preview does not load, loads slowly, or works for some people only.
  Triggers include "my preview link is broken", "the deployed page will not load", "works for me but not for the client".
license: MIT
metadata:
  author: VeigaPunk
  version: "0.1.0"
---

# Netsshark Preview Check

Find the exact step where a link breaks. The method comes from
[netsshark](https://github.com/VeigaPunk/netsshark): one fact per step, one
guess per test, and no changes while looking.

## Workflow

1. **Record the symptom.** Note the full link, the message, who sees it, and
   since when. Remove access tokens from the link before you write it down.
2. **Test each step separately.** Stop at the first one that fails, then confirm
   it in a second way:

   | Step | Question | Test |
   | --- | --- | --- |
   | Name | Does the domain have an address? | `dig +short HOST A` and `AAAA`, with two resolvers |
   | Connection | Does the server accept it? | `curl -sS -o /dev/null -w '%{remote_ip} %{time_connect}\n' URL` |
   | Certificate | Is it valid for this name? | `openssl s_client -connect HOST:443 -servername HOST </dev/null` |
   | Response | Which status and redirects? | `curl -sSIL URL` |
   | Content | Is it the right page? | Check the title, type, and size |
   | Assets | Do styles, fonts, and images load? | Request each one and check its status and type |
   | Embedding | May it load in a frame? | Read `content-security-policy` and `x-frame-options` |

   For a local preview, first check that something is listening on the port.
3. **Say what would prove you wrong.** Before each test, note the result you
   would expect if your guess were false.
4. **Compare views.** If it works for some people only, compare resolvers,
   networks, IPv4 with IPv6, and signed-in with signed-out.
5. **Write the report** as described in `references/report.md`.

## Output

`preview-check.md`: the cause, the evidence, and the fix with a way to undo it.
Lead with one sentence that a designer can forward.

## Limits

- Change nothing. Propose DNS, certificate, firewall, and hosting changes with
  the exact step, the expected effect, and how to undo it.
- Test only the link in question with ordinary requests. Do not scan ports or
  try to get past a login.
- Keep cookies, tokens, and public IP addresses of the user out of the report.
- If the evidence does not settle it, write "could not determine" and name the
  next test.
