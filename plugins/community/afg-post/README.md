# AFG Post

Post what you made in Open Design to X, Instagram, TikTok, and YouTube, now or at a set time, through your own gateway.

## Try it

> Post the launch card to X and Instagram tomorrow at 9.

See [`examples/sample/README.md`](./examples/sample/README.md) for a sample result.

## Before the first post

You need your own [AFG gateway](https://github.com/VeigaPunk/ds4cc-marketplace/tree/main/allience-frontier-gateway), a free Cloudflare Worker, version 0.2.0 or newer.

1. In Open Design, open Settings, then External MCP, and add `https://<your gateway>/mcp` as a custom server with the streamable HTTP transport and Managed OAuth. Choose Connect and sign in.
2. On the gateway's page, connect Google and the platforms you use.

[`references/setup.md`](./references/setup.md) has every step. You can also ask the plugin: "Connect my social accounts."

## What to expect

- It prepares a copy for each platform, such as a JPEG for Instagram, and leaves your original alone.
- It shows you the exact post first. Nothing goes out without your yes.
- Files pass through your own Google Drive.
- TikTok receives a draft that you finish in its app.

## Capabilities

`prompt:inject`, `fs:read`, `fs:write`, `bash`, `network`, `mcp`. Installs and every post need your approval.

## Use it in another agent

The folder works as a plain Agent Skill. Copy it into your agent's skills
directory. Only `open-design.json` is specific to Open Design.

## Credit

AFG is [allience-frontier-gateway](https://github.com/VeigaPunk/ds4cc-marketplace/tree/main/allience-frontier-gateway) by the same author (MIT). It is an independent project and is not affiliated with X, Meta, TikTok, Google, or Cloudflare.

Listed on [DS4CC](https://ds4cc.com). MIT license.
