#!/usr/bin/env bash
# Founder Focus — policy installer for macOS (Chrome + Edge).
#
# Forcibly installs the extension and then keeps a local update server running so
# Chrome/Edge can fetch updates.xml and the CRX. macOS rejects file:// CRX URLs for
# ExtensionInstallForcelist, so a tiny HTTP server on 127.0.0.1 is required.
#
# Usage:
#   ./install-policy.sh            # install policies + start server (launchd)
#   ./install-policy.sh --dry-run  # show what would change, touch nothing
#   ./install-policy.sh --uninstall
#
# Requires admin (sudo). Writes to /Library/Managed Preferences — system-wide.

set -euo pipefail

EXT_ID="dgmbaficpiijgokmkllolfbibfejmjai"
PORT=8787
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXT_ROOT="$(dirname "$HERE")"
SERVE_DIR="/usr/local/share/founder-focus"
DOMAINS=(com.google.Chrome com.microsoft.Edge)
# Managed storage profiles are a separate namespace from the browser policy.
EXT_DOMAINS=(
  "com.google.Chrome.extensions.${EXT_ID}"
  "com.microsoft.Edge.extensions.${EXT_ID}"
)
LAUNCHD_LABEL="ai.rolit.founder-focus-updates"
LAUNCHD_PLIST="/Library/LaunchDaemons/${LAUNCHD_LABEL}.plist"

DRY_RUN=0
UNINSTALL=0
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --uninstall) UNINSTALL=1 ;;
    *) echo "unknown flag: $arg" >&2; exit 2 ;;
  esac
done

run() {
  if [ "$DRY_RUN" = "1" ]; then
    echo "  [dry-run] $*"
  else
    "$@"
  fi
}

if [ "$UNINSTALL" = "1" ]; then
  echo "Uninstalling Founder Focus policy…"
  for d in "${DOMAINS[@]}" "${EXT_DOMAINS[@]}"; do
    run sudo rm -f "/Library/Managed Preferences/${d}.plist"
  done
  run sudo launchctl bootout "system/${LAUNCHD_LABEL}" || true
  run sudo rm -f "$LAUNCHD_PLIST"
  run sudo rm -rf "$SERVE_DIR"
  echo "Done. Reload policies in chrome://policy and edge://policy."
  echo "The extension stays installed but is no longer force-installed."
  exit 0
fi

if [ ! -f "$EXT_ROOT/dist/founder-focus.crx" ]; then
  echo "Missing $EXT_ROOT/dist/founder-focus.crx — build it first (see dist/INSTALL.md)." >&2
  exit 1
fi

# Guard against the worst failure mode here: a policy that points at the wrong
# extension ID. The ID must match the key inside the signed CRX. A mismatch
# fails silently in the browser (nothing installs), so fail loudly here.
derive_id() {
  local crx="$1" pem="$2"
  if [ -f "$pem" ]; then
    openssl rsa -in "$pem" -pubout -outform DER 2>/dev/null \
      | shasum -a 256 | cut -c1-32 \
      | python3 -c 'import sys; print("".join(chr(ord("a")+int(c,16)) for c in sys.stdin.read().strip()))'
  else
    echo "missing"
  fi
}
ACTUAL_ID="$(derive_id "$EXT_ROOT/dist/founder-focus.crx" "$EXT_ROOT/dist/founder-focus.pem")"
if [ "$ACTUAL_ID" != "$EXT_ID" ]; then
  echo "Extension ID mismatch." >&2
  echo "  policy expects : ${EXT_ID}" >&2
  echo "  CRX key gives  : ${ACTUAL_ID}" >&2
  echo "A mismatched ID means the browser will never install the extension." >&2
  echo "Fix: update EXT_ID and the policy file names/contents, or re-sign with the intended key." >&2
  exit 1
fi
echo "Extension ID verified: ${EXT_ID}"

echo "1/4 Staging CRX + update manifest to ${SERVE_DIR}"
run sudo mkdir -p "$SERVE_DIR"
run sudo cp "$EXT_ROOT/dist/founder-focus.crx" "$SERVE_DIR/founder-focus.crx"
run sudo cp "$HERE/updates.xml" "$SERVE_DIR/updates.xml"
run sudo chmod 755 "$SERVE_DIR"
run sudo chmod 644 "$SERVE_DIR/founder-focus.crx" "$SERVE_DIR/updates.xml"

echo "2/4 Installing update server (launchd, port ${PORT})"
LAUNCHD_BODY=$(cat <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${LAUNCHD_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/bin/python3</string>
    <string>-m</string><string>http.server</string>
    <string>${PORT}</string>
    <string>--bind</string><string>127.0.0.1</string>
    <string>--directory</string><string>${SERVE_DIR}</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>/tmp/founder-focus-updates.log</string>
  <key>StandardErrorPath</key><string>/tmp/founder-focus-updates.log</string>
</dict>
</plist>
PLIST
)
if [ "$DRY_RUN" = "1" ]; then
  echo "  [dry-run] would write $LAUNCHD_PLIST"
else
  echo "$LAUNCHD_BODY" | sudo tee "$LAUNCHD_PLIST" > /dev/null
  sudo chown root:wheel "$LAUNCHD_PLIST"
  sudo chmod 644 "$LAUNCHD_PLIST"
  sudo launchctl bootout "system/${LAUNCHD_LABEL}" 2>/dev/null || true
  sudo launchctl bootstrap system "$LAUNCHD_PLIST"
fi

echo "3/4 Writing managed preferences (system-wide)"
for d in "${DOMAINS[@]}"; do
  if [ "$DRY_RUN" = "1" ]; then
    echo "  [dry-run] sudo cp policy/${d}.plist /Library/Managed Preferences/${d}.plist"
  else
    sudo cp "$HERE/${d}.plist" "/Library/Managed Preferences/${d}.plist"
    sudo chown root:wheel "/Library/Managed Preferences/${d}.plist"
    sudo chmod 644 "/Library/Managed Preferences/${d}.plist"
  fi
done

# Managed storage: delivers hardMode + lockedSettings through chrome.storage.managed.
for d in "${EXT_DOMAINS[@]}"; do
  if [ "$DRY_RUN" = "1" ]; then
    echo "  [dry-run] sudo cp policy/${d}.plist /Library/Managed Preferences/${d}.plist"
  else
    sudo cp "$HERE/${d}.plist" "/Library/Managed Preferences/${d}.plist"
    sudo chown root:wheel "/Library/Managed Preferences/${d}.plist"
    sudo chmod 644 "/Library/Managed Preferences/${d}.plist"
  fi
done

echo "4/4 Verifying"
STATUS=0

# launchd can take a few seconds to boot the service after bootstrap, so poll
# rather than checking once. A single check produces false failures.
wait_for_server() {
  local host="http://127.0.0.1:${PORT}/updates.xml"
  local deadline=$(( $(date +%s) + 10 ))
  local waited=0
  while [ "$(date +%s)" -lt "$deadline" ]; do
    if curl -fsS --max-time 2 "$host" > /dev/null 2>&1; then
      echo "  update server: OK after ${waited}s (${host})"
      return 0
    fi
    sleep 1
    waited=$((waited + 1))
  done
  echo "  update server: NOT RESPONDING after 10s — check /tmp/founder-focus-updates.log" >&2
  echo "  debug: sudo launchctl print system/${LAUNCHD_LABEL}" >&2
  return 1
}

if [ "$DRY_RUN" = "0" ]; then
  wait_for_server || STATUS=1
  for d in "${DOMAINS[@]}" "${EXT_DOMAINS[@]}"; do
    if plutil -lint "/Library/Managed Preferences/${d}.plist" > /dev/null; then
      echo "  ${d}.plist: valid plist"
    else
      echo "  ${d}.plist: INVALID PLIST" >&2
      STATUS=1
    fi
  done

  if [ "$STATUS" != "0" ]; then
    echo "" >&2
    echo "Verification reported problems (see above). The policy files are in place;" >&2
    echo "fix the issues above before relying on the force-install." >&2
    exit "$STATUS"
  fi
fi

cat <<EOF

Installed. Now:
  1. Quit Chrome and Edge completely (Cmd-Q; check the menu bar).
  2. Reopen, then visit chrome://policy and edge://policy, press "Reload policies".
  3. ExtensionInstallForcelist should list ${EXT_ID}; the extension installs within ~60s.
  4. Confirm "Founder Focus — Scroll Guard" appears, pinned, and cannot be disabled.

To remove: $0 --uninstall

Note: the update URL is plain HTTP on localhost. That is deliberate for a
single-machine install; it is reachable only from this Mac.
EOF
