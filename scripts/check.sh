#!/bin/bash
# =============================================================================
#  check.sh — Browser Search health check
# =============================================================================
#
#  Verifies the status of browser-search components:
#    - Docker daemon (only when SearXNG or Camofox run on this machine)
#    - SearXNG JSON API (SEARXNG_URL, base URL or .../search)
#    - Camofox API (CAMOFOX_URL), including authentication (CAMOFOX_ACCESS_KEY, CAMOFOX_API_KEY)
#    - linkedom npm module (pages read without a browser)
#    - CloakBrowser npm module
#
#  Exits with code 1 when a required component is not working.
#
#  USAGE:
#    ./scripts/check.sh
#    ./scripts/check.sh --help
# =============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CAMOFOX_CONTAINER="${CAMOFOX_CONTAINER:-camofox-browser}"

PASSED=true
# Same normalization as searxng.mjs: accept a base URL or one ending in /search.
SEARXNG_BASE="${SEARXNG_URL:-http://127.0.0.1:8080}"
SEARXNG_BASE="${SEARXNG_BASE%/}"
SEARXNG_BASE="${SEARXNG_BASE%/search}"
SEARXNG_SEARCH="${SEARXNG_BASE}/search"
CAMOFOX_URL="${CAMOFOX_URL:-http://127.0.0.1:9377}"
CAMOFOX_URL="${CAMOFOX_URL%/}"
CAMOFOX_ACCESS_KEY="${CAMOFOX_ACCESS_KEY:-}"

# ── Colors ──
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

ok()   { echo -e "[${GREEN}OK${NC}] $1"; }
warn() { echo -e "[${YELLOW}⚠${NC}] $1"; }
fail() { echo -e "[${RED}✗${NC}] $1"; PASSED=false; }
info() { echo -e "[${CYAN}i${NC}] $1"; }
sep()  { echo ""; }

docker_running_name() {
    local pattern="$1"
    docker ps --filter "status=running" --format '{{.Names}}' 2>/dev/null \
        | grep -E "$pattern" | head -1 || true
}

# Host part of a URL (IPv6 keeps its brackets).
url_host() {
    echo "$1" | sed -E 's#^[a-zA-Z][a-zA-Z0-9+.-]*://([^/@]*@)?(\[[^]]*\]|[^:/]+).*#\2#'
}

is_local_url() {
    case "$(url_host "$1")" in
        localhost|127.*|0.0.0.0|"[::1]") return 0 ;;
        *) return 1 ;;
    esac
}

# Reads JSON on stdin and prints the value at a dotted path ("" when missing or not JSON).
json_get() {
    node -e '
      let s = "";
      process.stdin.on("data", (c) => (s += c)).on("end", () => {
        try {
          let v = JSON.parse(s);
          for (const k of process.argv[1].split(".")) v = v == null ? undefined : v[k];
          if (v !== undefined) console.log(Array.isArray(v) ? v.length : v);
        } catch {}
      });
    ' "$1" 2>/dev/null || true
}

cloak_pkg_ok() {
    (cd "$SCRIPT_DIR" && node -e "
      import('cloakbrowser').then(() => process.exit(0)).catch(() => process.exit(1));
    " 2>/dev/null)
}

linkedom_ok() {
    (cd "$SCRIPT_DIR" && node -e "
      import('linkedom').then(() => process.exit(0)).catch(() => process.exit(1));
    " 2>/dev/null)
}

cloak_version() {
    (cd "$SCRIPT_DIR" && node -e "
      import { readFileSync } from 'fs';
      console.log(JSON.parse(readFileSync('node_modules/cloakbrowser/package.json', 'utf8')).version);
    " 2>/dev/null) || echo 'not installed'
}

cloak_binary_ok() {
    [ -d "$HOME/.cloakbrowser" ] && \
        find "$HOME/.cloakbrowser" -type f \( -name chrome -o -name chromium -o -name chrome.exe -o -name chromium.exe \) 2>/dev/null | grep -q .
}

show_help() {
    sed -n '3,/^$/p' "$0" | sed 's/^# \?//g'
    exit 0
}

for arg in "$@"; do
    case "$arg" in
        --help) show_help ;;
    esac
done

echo "=================================================="
echo "  Browser Search — Health Check"
echo "=================================================="
echo "  $(date '+%Y-%m-%d %H:%M:%S')"
echo "=================================================="
echo ""

# Docker is needed only for services running on this machine; external APIs are checked over HTTP.
NEED_DOCKER=false
if is_local_url "$SEARXNG_BASE" || is_local_url "$CAMOFOX_URL"; then NEED_DOCKER=true; fi
DOCKER_OK=false

echo "─── Docker ───"
if docker info >/dev/null 2>&1; then
    DOCKER_OK=true
    DOCKER_VER=$(docker --version 2>/dev/null | awk '{print $3}' | tr -d ',')
    ok "Docker ${DOCKER_VER:-?} (daemon running)"
elif [ "$NEED_DOCKER" = false ]; then
    info "Docker not checked: SearXNG and Camofox are external services"
elif docker --version >/dev/null 2>&1; then
    warn "Docker CLI installed but the daemon is not reachable (not running, or no permission)"
else
    warn "Docker not installed or not in PATH"
fi
sep

# Container lookups only make sense when the daemon answers.
container_running() { [ "$DOCKER_OK" = true ] && docker_running_name "$1" || true; }
container_exists() { [ "$DOCKER_OK" = true ] && docker ps -a --format '{{.Names}}' 2>/dev/null | grep -qE "$1"; }

echo "─── SearXNG ───"
SEARXNG_STATUS="not working"
SEARXNG_NAME=$(container_running 'searxng')
LABEL="${SEARXNG_BASE}"
if [ -n "$SEARXNG_NAME" ]; then LABEL="$SEARXNG_NAME ($SEARXNG_BASE)"; fi
SX_BODY_FILE=$(mktemp)
SX_CODE=$(curl -s -o "$SX_BODY_FILE" -w '%{http_code}' --max-time 15 "${SEARXNG_SEARCH}?format=json&q=health" 2>/dev/null || true)
SX_RESULTS=$(json_get results < "$SX_BODY_FILE")
rm -f "$SX_BODY_FILE"
if [ "$SX_CODE" = "200" ] && [ -n "$SX_RESULTS" ]; then
    SEARXNG_STATUS="running"
    ok "SearXNG running (${LABEL}, ${SX_RESULTS} results in test query)"
elif [ "$SX_CODE" = "403" ]; then
    fail "SearXNG responds but JSON output is disabled (add 'json' to search.formats in settings.yml, see README)"
elif [ -n "$SX_CODE" ] && [ "$SX_CODE" != "000" ]; then
    fail "SearXNG at ${SEARXNG_SEARCH} answered HTTP ${SX_CODE} without JSON results (check SEARXNG_URL)"
elif [ -n "$SEARXNG_NAME" ]; then
    fail "SearXNG container running ($SEARXNG_NAME) but API not responding at ${SEARXNG_SEARCH}"
elif container_exists 'searxng'; then
    fail "SearXNG container exists but is not running"
else
    fail "SearXNG not reachable at ${SEARXNG_SEARCH}"
    info "To install: https://docs.searxng.org/admin/installation-docker.html"
    info "Bind locally: set SEARXNG_HOST=127.0.0.1 in searxng/.env"
    info "Running elsewhere? Set SEARXNG_URL"
fi
sep

echo "─── Camofox ───"
CAMO_STATUS="not working"
CAMOFOX_NAME=$(container_running 'camofox')
LABEL="${CAMOFOX_URL}"
if [ -n "$CAMOFOX_NAME" ]; then LABEL="$CAMOFOX_NAME ($CAMOFOX_URL)"; fi
HEALTH=$(curl -sf --max-time 5 "${CAMOFOX_URL}/health" 2>/dev/null || true)
if [ -n "$HEALTH" ]; then
    BROWSER_OK=$(echo "$HEALTH" | json_get browserConnected)
    TAB_COUNT=$(echo "$HEALTH" | json_get activeTabs)
    HEAP_MB=$(echo "$HEALTH" | json_get memory.heapUsedMb)
    # /health is never authenticated: probe a protected route to catch CAMOFOX_ACCESS_KEY problems.
    AUTH_ARGS=()
    if [ -n "$CAMOFOX_ACCESS_KEY" ]; then AUTH_ARGS=(-H "Authorization: Bearer ${CAMOFOX_ACCESS_KEY}"); fi
    AUTH_CODE=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 ${AUTH_ARGS[@]+"${AUTH_ARGS[@]}"} "${CAMOFOX_URL}/tabs?userId=check-sh" 2>/dev/null || true)
    if [ "$AUTH_CODE" = "401" ] || [ "$AUTH_CODE" = "403" ]; then
        if [ -n "$CAMOFOX_ACCESS_KEY" ]; then
            fail "Camofox rejects CAMOFOX_ACCESS_KEY (HTTP ${AUTH_CODE}): the key does not match the server's"
        else
            fail "Camofox requires authentication (HTTP ${AUTH_CODE}): set CAMOFOX_ACCESS_KEY to the server's key"
        fi
    elif [ "$AUTH_CODE" != "200" ]; then
        fail "Camofox /health answers but the API does not (GET /tabs → HTTP ${AUTH_CODE:-none})"
    else
        CAMO_STATUS="running"
        ok "Camofox running (${LABEL}, browserConnected: ${BROWSER_OK:-?}, tabs: ${TAB_COUNT:-?}, heap: ${HEAP_MB:-?} MB)"
        # Read-only request on a route with the same key as the storage cleanup (404 = key accepted, no such session).
        # The key goes through stdin: on the command line it would be visible in the process list.
        API_AUTH="${CAMOFOX_ACCESS_KEY:-${CAMOFOX_API_KEY:-}}"
        KEY_CODE=$(printf 'Authorization: Bearer %s\n' "${API_AUTH:-none}" | curl -s -o /dev/null -w '%{http_code}' --max-time 5 -H @- "${CAMOFOX_URL}/sessions/check-sh/storage_state" 2>/dev/null || true)
        if [ "$KEY_CODE" = "401" ] || [ "$KEY_CODE" = "403" ]; then
            if [ -n "$API_AUTH" ]; then KEY_WHY="different from the one of the Camofox container"; else KEY_WHY="not set in this environment"; fi
            warn "CAMOFOX_API_KEY is ${KEY_WHY}: the cookies saved by Camofox are never cleaned up and slow it down more and more (\"API keys\" in docker/setup.md)"
        fi
        if [ -z "${CAMOFOX_ADMIN_KEY:-}" ]; then
            info "CAMOFOX_ADMIN_KEY is not set in this environment: a stuck browser is repaired by restarting the whole container"
        fi
    fi
    # Docker's default /dev/shm (64 MB) makes the Firefox renderer crash on heavy pages.
    if [ -n "$CAMOFOX_NAME" ]; then
        SHM_BYTES=$(docker inspect "$CAMOFOX_NAME" --format '{{.HostConfig.ShmSize}}' 2>/dev/null || true)
        if [[ "$SHM_BYTES" =~ ^[0-9]+$ ]] && [ "$SHM_BYTES" -gt 0 ] && [ "$SHM_BYTES" -lt 1073741824 ]; then
            warn "Camofox /dev/shm is $((SHM_BYTES / 1048576)) MB: heavy pages may crash (\"page crashed\"). Recreate the container with --shm-size=2g (docker/setup.md)"
        fi
        # The limit counts threads: Firefox goes over 200 on heavy pages, then tabs crash or hang. 0, -1 or empty = no limit.
        PIDS_LIMIT=$(docker inspect "$CAMOFOX_NAME" --format '{{.HostConfig.PidsLimit}}' 2>/dev/null || true)
        if [[ "$PIDS_LIMIT" =~ ^[0-9]+$ ]] && [ "$PIDS_LIMIT" -gt 0 ] && [ "$PIDS_LIMIT" -lt 512 ]; then
            warn "Camofox process limit is $PIDS_LIMIT: tabs may crash or hang on heavy pages. Run: docker update --pids-limit 1024 $CAMOFOX_NAME"
        fi
    fi
elif [ -n "$CAMOFOX_NAME" ]; then
    fail "Camofox container running ($CAMOFOX_NAME) but API not responding at ${CAMOFOX_URL}"
elif container_exists 'camofox'; then
    fail "Camofox container exists but is not running"
else
    fail "Camofox not reachable at ${CAMOFOX_URL}"
    info "Image: ghcr.io/jo-inc/camofox-browser (recommended tag and flags: docker/setup.md)"
    info "Running elsewhere? Set CAMOFOX_URL"
fi
sep

echo "─── Pages without a browser ───"
if linkedom_ok; then
    ok "linkedom npm package installed"
else
    warn "linkedom not installed: every page is opened in a browser, which is slower"
    info "Run: npm install (from repo root)"
fi
sep

echo "─── CloakBrowser ───"
if cloak_pkg_ok; then
    CLOAK_VER="$(cloak_version)"
    case "$CLOAK_VER" in
        0.6.*) ok "cloakbrowser npm package installed ($CLOAK_VER)" ;;
        *) warn "cloakbrowser $CLOAK_VER installed: from 0.7 on every launch needs a license key (free key: one session at a time)"
           info "Back to the version the skill uses: npm install (from repo root)" ;;
    esac
else
    fail "cloakbrowser not installed"
    info "Run: npm install (from repo root)"
fi

if cloak_binary_ok; then
    ok "Chromium binary present (~/.cloakbrowser/)"
elif [ -d "$HOME/.cloakbrowser" ]; then
    warn "~/.cloakbrowser/ exists but chrome binary not found yet"
else
    warn "~/.cloakbrowser/ not found (binary downloads on first cloak-fetch run)"
fi
sep

echo "=================================================="
echo "  Summary"
echo "=================================================="
echo ""

echo "  SearXNG:      ${SEARXNG_STATUS}"
echo "  Camofox:      ${CAMO_STATUS}"
echo "  CloakBrowser: $(cloak_version)"
echo ""

if [ "$PASSED" = true ]; then
    echo -e "[${GREEN}OK${NC}] All checks passed — browser-search is ready."
else
    echo -e "[${RED}✗${NC}] Some checks failed — review messages above."
fi
echo "=================================================="

if [ "$PASSED" != true ]; then exit 1; fi
