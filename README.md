# Founder Focus — Scroll Guard

A Manifest V3 browser extension that blocks the **feed surfaces** that were measured as
wasted time, while leaving the content that actually moved the needle open.

Built from a personal browser-history analysis (Edge, Oct 6 – Dec 5 2026):

| Finding | Value |
|---|---|
| Judged videos | 475 |
| Classified as feed-scroll / doomscroll | **91%** |
| Average depth of comedy/memes content | **0.08 / 3** |
| Average depth of AI, builds, farming content | **1.0 – 1.2 / 3** |
| Densest scroll window | **12:00–14:00** (34% of all feed visits) |
| Second scroll window | **15:30–18:00** (end of workday) |
| Worst single session | **56 videos in 35 minutes** (one afternoon) |
| Days that held 61% of scrolling | **7 of 21** (≥40 visits each) |

## What it blocks

Feed/short surfaces only — never the whole site:

- `instagram.com/reels`, `/reel`, `/explore`, `/p/*/comments`, and the home feed
- `youtube.com/shorts/*`, the YouTube home feed, `/feed/*`, `/results`
- Facebook feed/watch/reels, X/Twitter home + explore, Reddit popular/all + home

**Always allowed:** `youtube.com/watch*` (long-form), channel pages, profiles, search.
The history shows long-form is where the deep, useful consumption happens, so it stays open.

## Default settings

| Setting | Default | Why |
|---|---|---|
| `focusWindows` | `12:00-14:00`, `15:30-18:00` | The two measured scroll clusters |
| `dailyBudgetMinutes` | `15` | A quarter of the worst hour (56 opens) |
| `alwaysBlockFeeds` | `true` | Feed surfaces are blocked even outside focus windows |
| Override | 15 min access, reason required, logged | Friction over frictionless |
| `hardMode` | `false` | Removes the escape hatch entirely — see below |

### Hard mode

Turn on **Hard mode** in the popup (or set `hardMode: true`). It:

- **Removes the override button** from the friction screen.
- **Rejects override messages in the worker**, so a crafted message can't unlock the feed.
- **Ignores any override already in effect**, so switching it on closes an open window.
- **Does not change when feeds are blocked** — it changes only whether you can bypass them.

Hard mode is local: you can still turn it off in the popup. If you want it truly
tamper-proof, pair it with the enterprise policy (`policy/`), which makes the extension
itself non-removable.

Everything is editable in the popup.

## Install (Edge / Chrome)

1. Open `edge://extensions` (or `chrome://extensions`).
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this folder (`extensions/founder-focus`).
4. Pin the extension and open the popup to confirm the focus window and budget.

Reload the extension after editing any file.

## Tests

```bash
cd extensions/founder-focus && npm test
```

Ten tests cover focus-window boundaries, Shorts/Reels blocking, long-form exemption,
budget exhaustion, overrides, the disabled state and blocklist precedence.

## How it decides

`src/rules.js` is pure and side-effect free — `decide(settings, url, state, now)`
returns `{ block, reason, label, surface }`. The service worker (`src/background.js`)
owns persistence, the daily counter and the override log; the content script
(`src/guard.js`) renders the friction screen and re-applies it on SPA navigation.

## Caveats

- Budget is counted as **visible tab time** on feed surfaces, not watched seconds —
  browsers don't expose playback time to extensions.
- It blocks surfaces, not specific videos: a good video reached *from* the feed is
  still reachable via search or a direct `/watch` link.
- Settings live in `chrome.storage.local`; clearing extension data resets the budget.
