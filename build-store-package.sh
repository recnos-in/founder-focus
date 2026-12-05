#!/usr/bin/env bash
# Build the Chrome Web Store upload package: dist/founder-focus-store.zip
#
# A store upload is NOT a signed CRX — you upload a plain ZIP with manifest.json at
# its root. The store assigns its own item ID and signs the published build itself.
#
# Usage: ./build-store-package.sh
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT_DIR="${HERE}/dist"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

# Files that ship. Deliberately excludes: tests, policy/, assets/make-icons.py,
# signing keys, and existing build artifacts.
INCLUDE=(manifest.json managed-schema.json src assets/icons)

for item in "${INCLUDE[@]}"; do
  if [ ! -e "${HERE}/${item}" ]; then
    echo "missing required file: ${item}" >&2
    exit 1
  fi
  # Copy to the same relative path so manifest references resolve in the archive.
  mkdir -p "$STAGE/$(dirname "$item")"
  cp -R "${HERE}/${item}" "$STAGE/${item}"
done

# Manifest sanity before packaging.
python3 - "$STAGE/manifest.json" <<'PY'
import json, sys, os
p = sys.argv[1]
m = json.load(open(p))
problems = []
if m.get("manifest_version") != 3:
    problems.append("manifest_version must be 3")
icons = m.get("icons") or {}
if not icons:
    problems.append("icons is empty — the store requires icons")
for k, path in icons.items():
    if not os.path.exists(os.path.join(os.path.dirname(p), path)):
        problems.append(f"icon {k} missing at {path}")
desc = m.get("description", "")
if len(desc) > 132:
    problems.append(f"description is {len(desc)} chars (limit 132)")
if len(m.get("name", "")) > 75:
    problems.append("name exceeds 75 chars")
if "scripting" in m.get("permissions", []):
    problems.append("unused 'scripting' permission still declared")
if problems:
    print("MANIFEST PROBLEMS:", file=sys.stderr)
    for x in problems:
        print("  - " + x, file=sys.stderr)
    sys.exit(1)
print(f"manifest OK: {m.get('name')} v{m.get('version')} · {len(icons)} icons · perms {m.get('permissions')}")
PY

# Refuse to ship a key or a build artifact.
if find "$STAGE" \( -name '*.pem' -o -name '*.crx' \) | grep -q .; then
  echo "refusing to package: key or CRX present" >&2
  exit 1
fi

mkdir -p "$OUT_DIR"
ZIP="${OUT_DIR}/founder-focus-store.zip"
rm -f "$ZIP"
(cd "$STAGE" && zip -qr -X "$ZIP" .)

# Verify the archive: manifest at root, integrity, expected contents.
python3 - "$ZIP" <<'PY'
import sys, zipfile
z = zipfile.ZipFile(sys.argv[1])
names = z.namelist()
bad = z.testzip()
if bad:
    print(f"archive corrupt at {bad}", file=sys.stderr)
    sys.exit(1)
if "manifest.json" not in names:
    print("manifest.json is not at the archive root", file=sys.stderr)
    sys.exit(1)
if any(n.startswith("policy/") or n.startswith("test/") for n in names):
    print("archive contains test/ or policy/ — should not ship", file=sys.stderr)
    sys.exit(1)
print(f"archive OK · {len(names)} entries")
for n in sorted(names):
    print("  " + n)
PY

echo ""
echo "built: ${ZIP}"
echo "Upload at https://chrome.google.com/webstore/devconsole (ZIP, not CRX)"
