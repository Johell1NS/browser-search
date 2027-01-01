#!/bin/bash
# =============================================================================
#  Browser Search — Dependency Setup
# =============================================================================
#  Installs the npm dependencies: CloakBrowser (cloakbrowser + playwright-core) and linkedom,
#  which reads the pages that need no browser.
#
#  USAGE:
#    bash scripts/setup.sh
# =============================================================================

set -euo pipefail

SKILL_DIR="$(cd "$(dirname "$0")/.." && pwd)"

echo "=== Browser Search — Dependency Setup ==="
echo "Skill dir: $SKILL_DIR"
echo ""

cd "$SKILL_DIR"

# Install npm dependencies
if [ -f package.json ]; then
  echo "Installing npm packages..."
  npm install
  echo "  ✅ npm dependencies installed"
else
  echo "  ❌ package.json not found in $SKILL_DIR"
  exit 1
fi

# Ensure CloakBrowser binary
echo ""
echo "Ensuring CloakBrowser Chromium binary..."
node -e "
import('cloakbrowser').then(c => {
  c.ensureBinary().then(() => console.log('  ✅ Chromium binary ready'));
}).catch(e => { console.error('  ❌ Failed:', e.message); process.exit(1); });
" 2>&1 || {
  echo "  ⚠️  Could not verify Chromium binary. Run manually:"
  echo "     node -e \"import('cloakbrowser').then(c => c.ensureBinary())\""
}

# SHA-256 of a text file without its carriage returns: git on Windows can change the line endings (core.autocrlf),
# and the file is still the same. sha256sum is on Linux and Windows, shasum on macOS. Empty when there is neither.
text_hash() {
  if command -v sha256sum >/dev/null 2>&1; then
    LC_ALL=C tr -d '\r' < "$1" | sha256sum | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then
    LC_ALL=C tr -d '\r' < "$1" | shasum -a 256 | awk '{print $1}'
  fi
}

# Verify Readability.js integrity
echo ""
echo "Verifying Readability.js integrity..."
READABILITY="$SKILL_DIR/scripts/camofox/Readability.js"
HASH_FILE="$SKILL_DIR/scripts/camofox/Readability.js.sha256"

if [ -f "$READABILITY" ] && [ -f "$HASH_FILE" ]; then
  EXPECTED_HASH=$(cat "$HASH_FILE" | tr -d '[:space:]')
  ACTUAL_HASH=$(text_hash "$READABILITY")
  if [ -z "$ACTUAL_HASH" ]; then
    echo "  ⚠️  No sha256sum/shasum found — skipping integrity check"
  fi
  if [ -n "$ACTUAL_HASH" ]; then
    if [ "$EXPECTED_HASH" = "$ACTUAL_HASH" ]; then
      echo "  ✅ Readability.js integrity verified"
    else
      echo "  ❌ Readability.js integrity check FAILED"
      echo "     Expected: $EXPECTED_HASH"
      echo "     Got:      $ACTUAL_HASH"
      exit 1
    fi
  fi
elif [ -f "$READABILITY" ] && [ ! -f "$HASH_FILE" ]; then
  echo "  ⚠️  Generating Readability.js hash..."
  text_hash "$READABILITY" > "$HASH_FILE"
  echo "  ✅ Hash saved"
fi

echo ""
echo "=== Setup complete ==="
echo "Run 'node scripts/cloak/cloak-fetch.mjs --help' to verify."
echo "Run 'bash scripts/audit.sh' for security audit."
