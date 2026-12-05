# Install

Artifacts in this folder:

| File | What it is |
|---|---|
| `founder-focus.crx` | Signed CRX3 package (Chrome 158 packer), extension ID `dgmbaficpiijgokmkllolfbibfejmjai` |
| `founder-focus.pem` | **Private signing key — keep secret, do not commit or share.** Needed to sign updates with the same ID |
| `founder-focus.zip` | Unpacked build, same contents as the CRX |

## The one-click caveat

Chrome and Edge stopped allowing one-click install of self-signed CRX files. Per Google's
distribution docs, on **macOS** an externally installed extension must point at the
**Chrome Web Store** (`external_update_url`); a local CRX path is supported on **Linux only**.
Dragging a `.crx` onto `chrome://extensions` outside the Web Store is rejected with a
"not from the Chrome Web Store" error unless the browser is managed by enterprise policy.

So there is no supported single-click path on your Mac without a store listing or a
managed device. Two options that do work:

### Option A — Load unpacked (reliable, ~20 seconds, once)

1. Unzip `founder-focus.zip` to a permanent folder (e.g. `~/Extensions/founder-focus`).
2. Open `edge://extensions` (or `chrome://extensions`).
3. Turn on **Developer mode** (top right).
4. **Load unpacked** → choose the unzipped folder.
5. Pin the extension. It survives restarts.

Re-load (↻) after editing files. No reinstall needed for settings changes.

### Option B — Force-install via policy (true auto-install, needs admin)

Only worth it if this Mac is managed or you're comfortable editing policy files. It
requires an enterprise policy (`ExtensionInstallForcelist` / `ExtensionSettings`) pointing at
a hosted CRX **with an update manifest**, served over HTTPS or from `file://`. A bare local
`.crx` is not accepted on macOS.

If you want this, the remaining work is: host `founder-focus.crx` plus an `updates.xml`
somewhere reachable, generate the policy plist, and install it to
`/Library/Managed Preferences`. Say the word and I'll generate both files.

### Option C — Publish to the Chrome Web Store (real one-click for anyone)

Needs a $5 developer account, a store listing, and review. Then install is a genuine
one-click button and updates are automatic. The package in this folder is ready to upload.

## Integrity checks run on this package

- CRX3 magic + header parsed; embedded ZIP extracted and `testzip()` passed
- Clean contents only: `manifest.json`, `src/` (5 files), `README.md` — no tests or `dist/`
- Extension ID derived from the public key: `dgmbaficpiijgokmkllolfbibfejmjai`
- `npm test` in the parent folder: 10/10 passing before packing

## Re-signing an update

Keep `founder-focus.pem`; without it the extension ID changes and a policy-based install breaks.

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --pack-extension=/path/to/staged/folder \
  --pack-extension-key=extensions/founder-focus/dist/founder-focus.pem
```
