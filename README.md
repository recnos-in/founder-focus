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

## Install

1. Open `edge://extensions` (or `chrome://extensions`).
2. Enable **Developer mode**.
3. **Load unpacked** → select this repository folder.
4. Pin the extension and open the popup to confirm the focus window and budget.

Reload (↻) after editing files. No reinstall needed for settings changes.

For a tamper-proof install (force-installed, non-removable, hard mode enforced by
policy), see [`policy/README.md`](policy/README.md).

## Publish to the Chrome Web Store

- [`STORE-LISTING.md`](STORE-LISTING.md) — every listing field, permission
  justification and privacy-questionnaire answer, ready to paste
- [`PRIVACY.md`](PRIVACY.md) — the required privacy policy
- `./build-store-package.sh` — builds `dist/founder-focus-store.zip`, validated
  (icons present, no key, no tests, manifest at archive root)

Store icons are generated with `python3 assets/make-icons.py` (stdlib only, no
dependencies).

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

Everything is editable in the popup.

### Hard mode

Turn on **Hard mode** in the popup (or set `hardMode: true`). It:

- **Removes the override button** from the friction screen.
- **Rejects override messages in the worker**, so a crafted message can't unlock the feed.
- **Ignores any override already in effect**, so switching it on closes an open window.
- **Does not change when feeds are blocked** — it changes only whether you can bypass them.

Hard mode is local: you can still turn it off in the popup. If you want it truly
tamper-proof, pair it with the enterprise policy (`policy/`), which makes the extension
itself non-removable.

### Policy-enforced settings

The extension declares a `storage.managed_schema.json`, so an administrator can push
settings through `chrome.storage.managed`. Values named in `lockedSettings` are
enforced: the popup shows them disabled and `saveSettings` refuses to overwrite them.

Precedence is: **defaults < popup settings < enterprise policy**.

## Permissions

| Permission | Why |
|---|---|
| `storage` | Save settings, budget and override log **locally** |
| `alarms` | Reset the daily budget at midnight |
| Host access to 6 domains | Detect and pause feed surfaces on those sites only |

No `tabs`, `history`, `cookies`, `webRequest` or `scripting`. See [`PRIVACY.md`](PRIVACY.md).

## Tests

```bash
npm test
```

18 tests cover focus-window boundaries, Shorts/Reels blocking, long-form exemption,
budget exhaustion, overrides, hard mode, the disabled state, blocklist precedence and
the policy/managed-settings merge.

## How it decides

`src/rules.js` is pure and side-effect free — `decide(settings, url, state, now)`
returns `{ block, reason, label, surface }`, and `mergeManaged(user, managed)` layers
policy over user settings. The service worker (`src/background.js`) owns persistence,
the daily counter and the override log; the content script (`src/guard.js`) renders the
friction screen and re-applies it on SPA navigation.

```
manifest.json              MV3 manifest: icons, permissions, managed_schema
managed-schema.json        schema for policy-configurable settings
src/rules.js               pure decision logic (tested)
src/background.js          service worker: storage, budget, override log
src/guard.js               content script: friction screen
src/popup.*                settings UI
test/rules.test.js         node:test suite
assets/make-icons.py       generates the icon set (stdlib only)
assets/icons/              16 / 32 / 48 / 128 PNGs
policy/                    enterprise policy: force-install + managed storage
build-store-package.sh     validated Web Store upload ZIP
STORE-LISTING.md           listing copy + permission justifications
PRIVACY.md                 privacy policy
```

## Building a signed package

Pack and sign with Chrome's own packer:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --pack-extension=/path/to/staged/folder \
  --pack-extension-key=dist/founder-focus.pem
```

**The `.pem` is git-ignored and must stay private.** The extension ID is derived from it:
lose the key and you cannot ship an update under the same ID.

## Caveats

- Budget is counted as **visible tab time** on feed surfaces, not watched seconds —
  browsers don't expose playback time to extensions.
- It blocks surfaces, not specific videos: a good video reached *from* the feed is
  still reachable via search or a direct `/watch` link.
- Settings live in `chrome.storage.local`; clearing extension data resets the budget.
- A Web Store listing gets its **own item ID**, which will conflict with the
  `ExtensionInstallForcelist` policy for `dgmbaficpiijgokmkllolfbibfejmjai`. Use one
  or the other per machine.
