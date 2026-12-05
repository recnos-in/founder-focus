# Chrome Web Store submission

Everything needed to submit. Copy values straight out of this file.

## Listing fields

**Name** (45 char limit)

```
Founder Focus — Scroll Guard
```

**Short description** (132 char limit — this is the hard one, count varies)

```
Pause Instagram Reels, YouTube Shorts and other feeds during focus windows. No accounts, no tracking, no data leaves your device.
```
(129 characters)

**Category:** Productivity
**Language:** English

**Detailed description**

```
Founder Focus pauses the feed surfaces that quietly eat your day — Instagram Reels,
YouTube Shorts, home feeds, Reddit popular, X explore — and leaves the things that
actually help you open.

WHY THIS EXISTS

This extension started from a real analysis of eight weeks of someone's own browser
history:

- 91% of the videos they opened in feeds were scroll-only (average depth 0.08/3)
- The content that scored 1.0+ depth — AI, engineering, farming — came from search
  and long-form, not from the feed
- 34% of all feed visits clustered in one two-hour block
- One afternoon: 56 videos in 35 minutes

The extension is built around those numbers, not around a generic "screen time"
theory.

WHAT IT DOES

- Blocks feed and short surfaces on Instagram, YouTube, Facebook, X/Twitter and Reddit
- Two focus windows by default: 12:00–14:00 and 15:30–18:00 (editable)
- A daily scroll budget (15 minutes by default), counted only while a feed is visible
- A friction screen instead of an instant block — with an optional typed-reason override
- Hard mode: removes the override entirely, at the UI and the message layer
- Long-form video (youtube.com/watch), channel pages, profiles and search always work

WHAT IT DOES NOT DO

- No account, no sign-in, no servers
- No analytics, telemetry or ads
- No reading of page content, messages or cookies
- No data ever leaves your device

PRIVACY

Settings, today's budget and your own override reasons are stored locally in your
browser and never transmitted. Full policy:
https://github.com/recnos-in/founder-focus/blob/main/PRIVACY.md

FOR ORGANISATIONS

The extension declares a managed storage schema, so administrators can force-install
it and lock settings (including hard mode) through browser policy. See the repository's
policy/ directory.

OPEN SOURCE

MIT licensed. https://github.com/recnos-in/founder-focus
```

## Permission justifications

The dashboard requires a written justification for each. Paste these.

**`storage`**

```
Saves the user's own settings (focus windows, daily budget, hard mode), today's used
feed minutes, and the override log the user types themselves. All of it is stored
locally with chrome.storage.local and is never transmitted. The extension cannot
provide its only feature — a daily scroll budget — without persisting a counter.
```

**`alarms`**

```
Resets the daily scroll budget at local midnight. Without it the counter would only
reset when a feed page happened to be open at the right moment, making the budget
inaccurate.
```

**Host permissions (instagram.com, youtube.com, facebook.com, x.com, twitter.com, reddit.com)**

```
Used solely to detect when the current tab is a feed surface (for example
instagram.com/reels/* or youtube.com/shorts/*) and display the pause screen there.
The extension reads the tab URL only, never page content. These six domains are
exactly the platforms whose feed surfaces the extension pauses; one cannot be removed
without removing its feature. Long-form paths on the same domains (youtube.com/watch)
are explicitly allowed through.
```

## Privacy practices questionnaire

| Question | Answer |
|---|---|
| Does the extension collect user data? | **Yes** — the URL of the active tab on the six listed domains, used locally to decide whether to pause |
| Browsing activity | **Disclosed** — read on those domains, never transmitted |
| Website content | **No** |
| Personal communications | **No** |
| Authentication information | **No** |
| Location | **No** |
| Financial / health | **No** |
| Is data sold to third parties? | **No** |
| Is data used for purposes unrelated to the single purpose? | **No** |
| Is data used for creditworthiness / lending? | **No** |

Certify all three Limited Use statements — the extension meets them: no data leaves the
device, so none is transferred, sold, or read by humans.

**Privacy policy URL**

```
https://github.com/recnos-in/founder-focus/blob/main/PRIVACY.md
```

## Store assets

| Asset | Required size | Status |
|---|---|---|
| Extension icons | 16 / 32 / 48 / 128 PNG | done (`assets/icons/`) |
| Store icon | 128×128 PNG | done — reuse `icon128.png` |
| Screenshots | 1280×800 or 640×400, 1–5 | **to capture** |
| Small promo tile | 440×280 | optional |
| Marquee promo | 1400×560 | optional |

**Screenshots to take:** (1) the friction screen, (2) the popup with budget bar,
(3) the popup showing the override log.

## Upload package

`dist/founder-focus-store.zip` — validated, contains no tests or policy files.

## Before you submit

- [ ] Bump `version` in `manifest.json` if republishing
- [ ] Confirm `npm test` is green
- [ ] Zip must contain `manifest.json` at its **root** (not nested in a folder)
- [ ] Register at <https://chrome.google.com/webstore/devconsole> ($5 one-time)
- [ ] Note: the Web Store **replaces** your local ID with the store's item ID.
      A store-published build will conflict with the existing
      `ExtensionInstallForcelist` policy for `dgmbaficpiijgokmkllolfbibfejmjai`.
      Remove the policy first, or keep them separate on different machines.
