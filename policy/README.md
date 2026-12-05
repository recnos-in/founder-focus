# Enterprise policy install (macOS, Chrome + Edge)

This force-installs Founder Focus and pins it, so it can't be disabled from the
extensions page. It is a **one-time setup**, not a double-click install.

## Why there's a local server

macOS does not accept a `file://` CRX path in `ExtensionInstallForcelist` — Google's
distribution docs support local CRX paths on Linux only. So the policy points at an
update manifest served over HTTP on `127.0.0.1:8787`, and a launchd service keeps that
server alive across reboots.

## Files

| File | Purpose |
|---|---|
| `com.google.Chrome.plist` | Chrome policy: `ExtensionInstallForcelist` + `ExtensionSettings` |
| `com.microsoft.Edge.plist` | Same for Edge (same extension ID — same signing key) |
| `updates.xml` | Chrome extension update manifest; points at the local CRX |
| `install-policy.sh` | Installs policy + update server, with `--dry-run` and `--uninstall` |

Extension ID: `dgmbaficpiijgokmkllolfbibfejmjai`

## Install

```bash
cd extensions/founder-focus/policy
./install-policy.sh --dry-run   # inspect changes first
./install-policy.sh             # asks for your admin password
```

Then:

1. **Quit Chrome and Edge completely** (Cmd-Q — closing windows is not enough).
2. Reopen, go to `chrome://policy` and `edge://policy`, click **Reload policies**.
3. `ExtensionInstallForcelist` should list the extension ID; Chrome installs it within ~60 s.
4. Confirm **Founder Focus — Scroll Guard** is present, pinned, and greyed out (not removable).

## What it writes

| Path | What |
|---|---|
| `/Library/Managed Preferences/com.google.Chrome.plist` | Chrome policy (system-wide) |
| `/Library/Managed Preferences/com.microsoft.Edge.plist` | Edge policy (system-wide) |
| `/Library/LaunchDaemons/ai.rolit.founder-focus-updates.plist` | Update server (launchd) |
| `/usr/local/share/founder-focus/` | `founder-focus.crx` + `updates.xml` |

## Update the extension later

1. Bump `version` in `manifest.json` **and** `policy/updates.xml` together.
2. Re-sign with the **same** key so the ID doesn't change:
   ```bash
   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
     --pack-extension=/path/to/staged/folder \
     --pack-extension-key=dist/founder-focus.pem
   ```
3. Copy the new `.crx` over `/usr/local/share/founder-focus/founder-focus.crx`.
4. Chrome picks it up from `updates.xml` on its next check (or use **Update** on `chrome://extensions`).

Without `founder-focus.pem` you cannot ship an update — the extension ID is derived from it.

## Uninstall

```bash
./install-policy.sh --uninstall
```

Removes the policies, the launchd service and the staged files. Chrome keeps the
extension installed until you remove it manually from `chrome://extensions`.

## Verified before shipping

- Policy plists pass `plutil -lint`
- `updates.xml` parses as valid XML; `appid` and `codebase` resolve to the packed CRX
- Local server returns `updates.xml` (HTTP 200, `application/xml`) and the CRX (HTTP 200, 12,083 bytes)
- `install-policy.sh` passes `bash -n` and a full `--dry-run`
- Health check polls for up to 10s (launchd boot delay); a real `NOT RESPONDING` now exits non-zero

The verify step polls for up to 10 seconds, because launchd can take a moment to boot
the service. If it still reports `NOT RESPONDING after 10s`, the script exits non-zero
and prints the `launchctl print` command to debug with.
- Rule engine: 10/10 tests green

## Caveats

- The policy is **system-wide**: a `sudo` password is required, and it applies to all users on this Mac.
- HTTP on loopback is deliberate for a single machine; it is not reachable from the network.
- If you ever move the extension off this machine, use the Chrome Web Store instead — that is the only supported true one-click path on macOS.
