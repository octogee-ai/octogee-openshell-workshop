#!/usr/bin/env bash
# Starts the full Octogee OpenShell Workshop live stack on Linux:
#   1. Self-hosted Mattermost (127.0.0.1:8065)
#   2. Mock North Pole Staging API (0.0.0.0:4040)
#   3. Limited Workshop Security Console UI (127.0.0.1:4080, token-protected)
#   4. Optional zero-SSH HTTPS Quick Tunnel (cloudflared) when WORKSHOP_TUNNEL=1
#   5. OpenClaw Gateway (127.0.0.1:18789) with @openclaw/openshell-sandbox + @openclaw/mattermost + Requesty
set -euo pipefail

export PATH="/snap/bin:$HOME/.local/bin:/usr/local/bin:$PATH"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORKSHOP_HOME="${WORKSHOP_HOME:-${REPO_DIR}/workshop-home}"
export STAGING_PORT="${STAGING_PORT:-4040}"
export STAGING_LOCAL_URL="${STAGING_LOCAL_URL:-http://127.0.0.1:${STAGING_PORT}}"
UI_PORT="${WORKSHOP_UI_PORT:-4080}"
WORKSHOP_MODEL="${WORKSHOP_MODEL:-requesty/requesty-free}"
WORKSHOP_TUNNEL="${WORKSHOP_TUNNEL:-1}"

cd "${REPO_DIR}"

if [[ -z "${REQUESTY_API_KEY:-}" && -z "${OPENAI_API_KEY:-}" && -z "${ANTHROPIC_API_KEY:-}" ]]; then
  echo "note: export REQUESTY_API_KEY (recommended, bundled Requesty provider) before chatting with @octogee-elf."
fi

echo "==> 1. Ensuring self-hosted Mattermost is running"
docker compose -f docker-compose.mattermost.yml up -d
if [[ -z "${MATTERMOST_BOT_TOKEN:-}" ]]; then
  ./scripts/bootstrap-mattermost.sh | tee /tmp/workshop-mm-bootstrap.out
  MATTERMOST_BOT_TOKEN="$(awk -F'"' '/MATTERMOST_BOT_TOKEN=/{print $2}' /tmp/workshop-mm-bootstrap.out)"
  export MATTERMOST_BOT_TOKEN
fi

echo "==> 2. Ensuring OpenShell workspace and staging provider are ready"
export STAGING_API_TOKEN="${STAGING_API_TOKEN:-np-live-secret-demo-token-2026}"
openshell status >/dev/null
if ! openshell workspace list 2>/dev/null | grep -qw workshop; then
  openshell workspace create --name workshop
fi
openshell --workspace workshop profile import -f openshell/providers/staging-api.yaml >/dev/null 2>&1 || \
  openshell --workspace workshop profile update -f openshell/providers/staging-api.yaml >/dev/null 2>&1 || true
openshell --workspace workshop provider delete north-pole-staging >/dev/null 2>&1 || true
openshell --workspace workshop provider create \
  --name north-pole-staging \
  --type north-pole-staging \
  --credential STAGING_API_TOKEN >/dev/null

echo "==> 3. Initializing workshop home (${WORKSHOP_HOME}) with model ${WORKSHOP_MODEL}"
node src/cli.mjs init --mode=mattermost --home="${WORKSHOP_HOME}" --model="${WORKSHOP_MODEL}" --staging-port="${STAGING_PORT}"

PIDS=()
cleanup() {
  for pid in "${PIDS[@]:-}"; do
    kill "${pid}" 2>/dev/null || true
  done
}
trap cleanup EXIT

echo "==> 4. Starting North Pole Staging API on :${STAGING_PORT}"
node src/staging-server.mjs >/tmp/workshop-staging.log 2>&1 &
PIDS+=($!)

export WORKSHOP_UI_TOKEN="${WORKSHOP_UI_TOKEN:-$(openssl rand -hex 12)}"
echo "==> 5. Starting Workshop Security Console UI on 127.0.0.1:${UI_PORT}"
node src/cli.mjs ui --port="${UI_PORT}" --home="${WORKSHOP_HOME}" --workspace=workshop >/tmp/workshop-ui.log 2>&1 &
PIDS+=($!)

PUBLIC_URL=""
if [[ "${WORKSHOP_TUNNEL}" == "1" ]] && command -v cloudflared >/dev/null 2>&1; then
  echo "==> 6. Starting zero-SSH HTTPS Quick Tunnel (cloudflared)"
  rm -f /tmp/workshop-tunnel.log
  cloudflared tunnel --no-autoupdate --url "http://127.0.0.1:${UI_PORT}" >/tmp/workshop-tunnel.log 2>&1 &
  PIDS+=($!)
  for _ in $(seq 1 20); do
    PUBLIC_URL="$(grep -Eo 'https://[a-z0-9-]+\.trycloudflare\.com' /tmp/workshop-tunnel.log 2>/dev/null | head -n 1 || true)"
    if [[ -n "${PUBLIC_URL}" ]]; then
      break
    fi
    sleep 1
  done
fi

export OPENCLAW_CONFIG_PATH="${WORKSHOP_HOME}/openclaw.json"
export OPENCLAW_GATEWAY_TOKEN="${OPENCLAW_GATEWAY_TOKEN:-$(openssl rand -hex 16)}"

echo "==> 7. Validating and starting OpenClaw Gateway on 127.0.0.1:18789"
openclaw config validate
cat <<EOF

========================================================================
  OCTOGEE OPENSHELL WORKSHOP — LIVE STACK READY
========================================================================
  Workshop Console:   ${PUBLIC_URL:-http://127.0.0.1:${UI_PORT}}
  Access Token:       ${WORKSHOP_UI_TOKEN}
  Local Mattermost:   http://127.0.0.1:8065   (north-pole-workshop / #sleigh-orders)
  Staging Audit Log:  tail -f /tmp/workshop-staging.log
  Model:              ${WORKSHOP_MODEL}
  Bot Handle:         @octogee-elf
========================================================================
EOF

exec openclaw gateway run
