# Founder Focus — Privacy Policy

**Last updated: 2026-12-05**

Founder Focus ("the extension", "Scroll Guard") is a browser extension that pauses
feed and short-video surfaces during focus windows. This policy explains exactly what
the extension does with your data.

## Summary

**No data leaves your device.** The extension has no servers, no accounts, no
analytics, and makes no network requests. Everything it records stays in your
browser's local storage.

## What the extension accesses

To decide whether to pause a page, the extension reads **the URL of the tab you are
on**, and only on these domains:

- `instagram.com`
- `youtube.com` (including `m.youtube.com`)
- `facebook.com`
- `x.com`
- `twitter.com`
- `reddit.com`

It matches that URL against a list of feed paths (for example `/reels/`, `/shorts/`).
It does **not** read page content, messages, comments, video titles, cookies, login
details, or anything you type.

On those six domains the extension also displays a blocking screen on feed surfaces.
That screen is drawn with code bundled in the extension; it loads no remote code.

## What the extension stores

All of the following is stored locally with `chrome.storage.local` and never
transmitted:

| Stored | Purpose |
|---|---|
| Settings (budget, focus windows, hard mode) | Remember your configuration |
| Minutes of feed time used today | Enforce the daily budget |
| Count of blocks today | Show progress in the popup |
| Override log — timestamp, site surface, and the reason **you type** | Show you your own excuses later |
| Override expiry time | Enforce the 15-minute access window |

The override reason you type is your own text and stays on your device. It exists so
the popup can list past overrides. Clearing the extension's data or uninstalling it
deletes all of it.

## What the extension does not do

- No collection of personal information, browsing history, or page content
- No transmission of any data to the developer or any third party
- No analytics, telemetry, crash reporting, or advertising
- No selling or sharing of data — there is nothing to sell or share
- No remote code execution; all logic ships inside the package

## Permissions and why each is needed

| Permission | Why |
|---|---|
| `storage` | Save your settings, budget and override log **locally** |
| `alarms` | Reset the daily budget at midnight |
| Host access to the six domains | Detect and pause feed surfaces on those sites only |

The extension requests no other permissions. It does not use `tabs`, `history`,
`cookies`, `webRequest`, or any permission that would expose browsing data.

## Enterprise / managed deployments

If the extension is installed by an organization, it reads settings from
`chrome.storage.managed`, which is **read-only for the extension** and controlled by
the administrator. That data originates from your organization's policy, not from the
developer, and is not transmitted anywhere by the extension.

## Limited Use disclosure

Founder Focus's use of any information complies with the Chrome Web Store User Data
Policy, including its Limited Use requirements. Data is used only for the
extension's single purpose — pausing feed surfaces so you can work — and only on your
own device. It is not transferred to third parties, not used for advertising, and not
read by humans.

## Children

The extension is not directed at children and collects no personal information from
anyone.

## Changes

Material changes to this policy will be published in this repository with a new
"last updated" date, and noted in the extension's release notes.

## Contact

Open an issue at <https://github.com/recnos-in/founder-focus/issues>.
