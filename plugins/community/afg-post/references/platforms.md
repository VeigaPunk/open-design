# Platforms

Limits that the gateway checks before it sends anything (January 2027):

| Platform | Media | Text |
| --- | --- | --- |
| X | Up to 4 images of 5 MB, or one GIF of 15 MB, or one video of 512 MB | Optional with media. A post with a link costs $0.20, without one $0.015 |
| Instagram | 1 to 10 files: JPEG images or videos. A story takes one | Up to 2,200 characters |
| TikTok | Exactly one MP4, MOV, or WebM video | Not sent. The video arrives as a draft in the app |
| YouTube | Exactly one video | Title of 1 to 100 characters, a privacy setting, a description up to 5,000 bytes |

Good starting sizes, when the user gave none: 1080 x 1350 for an Instagram post,
1080 x 1920 for a story, TikTok, or Short, and 1600 x 900 for X. Recompose the
design for a different shape instead of stretching or cropping it.

## A page or deck to an image

```sh
"$OD_NODE_BIN" "$OD_BIN" export launch.html --project "$OD_PROJECT_ID" \
  --format image --image-format jpeg --out posts/launch.jpg
```

This needs the Open Design desktop app. On a server without it, use a browser
that is already installed to take the screenshot, or ask the user to export the
image from the preview.

## Convert a file

Use `ffmpeg` if it is installed. Ask before installing anything.

```sh
ffmpeg -i card.png -frames:v 1 -q:v 2 posts/card.jpg
ffmpeg -i clip.webm -c:v libx264 -pix_fmt yuv420p -c:a aac -movflags +faststart posts/clip.mp4
```

JPEG has no transparency. Put a transparent design on its own background color
first.

## Exact size in bytes

```sh
wc -c < posts/card.jpg
```
