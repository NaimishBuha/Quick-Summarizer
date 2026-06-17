# Screenshots

This folder holds the images referenced in the main `README.md`. Run the app locally and capture the following, saved at the exact filenames below so the README's image links resolve correctly.

| Filename | Page | What to capture |
|----------|------|------------------|
| `home.png` | `/` | The summarizer hero + input card with the controls (length/mode/language) visible |
| `home-result.png` | `/` | A completed summary result, including the stats bar and Insights/Keywords tabs |
| `dashboard.png` | `/dashboard` | The stat cards and usage breakdown panel, ideally with non-zero data |
| `history.png` | `/history` | The history list with the search bar and at least 3-4 saved summaries |
| `login.png` | `/login` | The login card (useful for showing the auth flow in a portfolio context) |
| `dark-mode.png` / `light-mode.png` | any | Same page in both themes, side by side if your README table supports it |

## Capture guidelines

Use a browser window around 1440×900 for desktop shots so they crop cleanly. Compress with a tool like [Squoosh](https://squoosh.app) or `pngquant` before committing — keep each file under ~300KB so the repo stays lightweight. PNG is preferred over JPEG for UI screenshots since there's no photographic detail to compress.

## Why this folder was previously empty

This directory is referenced by `README.md` but capturing real screenshots requires a running instance of the app with live data, which isn't something that can be generated as part of a code review or static build. Populate it once you have the app running locally — it's the last step before the repo looks fully "real" to anyone browsing it on GitHub.
