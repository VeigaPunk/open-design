# Setup

The user does these steps. They take place in Open Design and on the gateway's
own page, never in the chat.

## 1. A gateway

AFG is a small Cloudflare Worker that the user runs on their own account. If they
do not have one, point them to
[Set it up](https://github.com/VeigaPunk/ds4cc-marketplace/tree/main/allience-frontier-gateway#set-it-up).
The free plan is enough. It ends with an address such as
`https://afg.example.workers.dev`, called GATEWAY below.

## 2. Connect it to Open Design

1. Open Settings, then **External MCP**, then **Add server**, then
   **Custom server**.
2. Set these fields and save:

   | Field | Value |
   | --- | --- |
   | ID | `afg` |
   | Transport | streamable HTTP |
   | OAuth mode | Managed OAuth |
   | URL | `GATEWAY/mcp` |

3. Choose **Connect**. The gateway opens, the user signs in with the owner
   password and allows access.
4. Start a new run. Tools are loaded when a run starts.

Open Design passes HTTP servers to Claude Code, CodeBuddy, OpenCode, and MiMo.
With another agent, the user adds the same address in that agent's own settings
or chooses one of these agents for the run.

## 3. Connect the platforms

The user opens GATEWAY in a browser and connects what they use. Each platform
needs a developer app once, and the page shows the redirect address to enter.

| Platform | What the user needs |
| --- | --- |
| Google | Needed for every upload, and for YouTube. An OAuth client of type "Web application" with the Drive and YouTube Data APIs on |
| X | An app with OAuth 2.0 as a confidential client, and prepaid credits |
| Instagram | A professional account, and an app with "Instagram API with Instagram Login" |
| TikTok | An app with Login Kit and the Content Posting API, scope `video.upload` |

Call `status` again to confirm.

## In OPD Studio

OPD Studio is a phone app for Open Design. Steps 1 to 3 are done once on the
computer and the gateway. On the phone, open a project and choose **Post** to
start this plugin. Ask questions in plain text, because the app does not show
question forms.

## Older gateway

Without `media_upload`, the gateway is older than 0.2.0. The user updates it with
`git pull`, `npm ci`, and `npx wrangler deploy` in the gateway's folder. Until
then they can put the file in their Google Drive and paste its link, which `post`
accepts as media.

## When something fails

| Sign | What to do |
| --- | --- |
| No gateway tools in the run | Check that the server is on and connected in External MCP, then start a new run |
| `Google is not connected`, or the sign-in ended | Connect Google again in the panel. An app in testing mode signs out after 7 days |
| The upload address answers 403, 404, or 410 | It was used or it expired. Call `media_upload` again |
| A platform refuses the file | Compare it with `platforms.md`, then repeat the check |
