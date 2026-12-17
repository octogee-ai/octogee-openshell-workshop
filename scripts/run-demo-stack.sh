#!/usr/bin/env bash
# Starts the full Octogee OpenShell Workshop live stack on Linux:
#   1. Mock North Pole Staging API (0.0.0.0:4040)
#   2. Workshop Security Console, evidence only (127.0.0.1:4080, token-protected)
#   3. Optional HTTPS Quick Tunnel for the console (cloudflared) when WORKSHOP_TUNNEL=1
#   4. Team sign-in for the OpenClaw multiplayer dashboard (127.0.0.1:4081-4084, loopback only)
#   5. OpenClaw Gateway (127.0.0.1:18789) with @openclaw/openshell-sandbox + Requesty
set +x
set -euo pipefail
umask 077
# Only the gateway needs the model provider credentials.
export -n REQUESTY_API_KEY OPENAI_API_KEY ANTHROPIC_API_KEY

export PATH="/snap/bin:$HOME/.local/bin:/usr/local/bin:$PATH"
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORKSHOP_HOME="${WORKSHOP_HOME:-${REPO_DIR}/workshop-home}"
export STAGING_PORT="${STAGING_PORT:-4040}"
export STAGING_LOCAL_URL="${STAGING_LOCAL_URL:-http://127.0.0.1:${STAGING_PORT}}"
UI_PORT="${WORKSHOP_UI_PORT:-4080}"
WORKSHOP_MODEL="${WORKSHOP_MODEL:-requesty/requesty-free}"
WORKSHOP_TUNNEL="${WORKSHOP_TUNNEL:-0}"

cd "${REPO_DIR}"

if [[ -z "${REQUESTY_API_KEY:-}" && -z "${OPENAI_API_KEY:-}" && -z "${ANTHROPIC_API_KEY:-}" ]]; then
  echo "note: export REQUESTY_API_KEY (recommended, bundled Requesty provider) before starting a session in the dashboard."
fi

echo "==> 1. Ensuring OpenShell workspace and staging provider are ready"
export STAGING_API_TOKEN="${STAGING_API_TOKEN:-$(openssl rand -hex 24)}"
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

echo "==> 2. Initializing workshop home (${WORKSHOP_HOME}) with model ${WORKSHOP_MODEL}"
node src/cli.mjs init --mode=dashboard --home="${WORKSHOP_HOME}" --model="${WORKSHOP_MODEL}" --staging-port="${STAGING_PORT}"

PIDS=()
cleanup() {
  for pid in "${PIDS[@]:-}"; do
    kill "${pid}" 2>/dev/null || true
  done
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

echo "==> 3. Starting North Pole Staging API on :${STAGING_PORT}"
node src/staging-server.mjs >/tmp/workshop-staging.log 2>&1 &
PIDS+=($!)

unset STAGING_API_TOKEN
WORKSHOP_UI_TOKEN="${WORKSHOP_UI_TOKEN:-$(openssl rand -hex 12)}"
echo "==> 4. Starting Workshop Security Console on 127.0.0.1:${UI_PORT}"
WORKSHOP_UI_TOKEN="$WORKSHOP_UI_TOKEN" node src/cli.mjs ui --port="${UI_PORT}" --home="${WORKSHOP_HOME}" --workspace=workshop >/tmp/workshop-ui.log 2>&1 &
PIDS+=($!)

PUBLIC_URL=""
if [[ "${WORKSHOP_TUNNEL}" == "1" ]] && command -v cloudflared >/dev/null 2>&1; then
  echo "==> 5. Starting HTTPS Quick Tunnel for the console (cloudflared)"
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
export OPENCLAW_GATEWAY_PASSWORD="${OPENCLAW_GATEWAY_PASSWORD:-$(openssl rand -hex 16)}"

echo "==> 6. Starting team sign-in on 127.0.0.1:4081-4084 (assigns roles once the Gateway answers)"
node src/cli.mjs team >/tmp/workshop-team.log 2>&1 &
PIDS+=($!)

echo "==> 7. Validating and starting OpenClaw Gateway on 127.0.0.1:18789"
openclaw config validate
cat <<EOF

========================================================================
  OCTOGEE OPENSHELL WORKSHOP — LIVE STACK READY
========================================================================
  Workshop Console:   ${PUBLIC_URL:-http://127.0.0.1:${UI_PORT}}
  Team dashboards:    Holly http://127.0.0.1:4081  Pip http://127.0.0.1:4082
                      Bram  http://127.0.0.1:4083  Santa http://127.0.0.1:4084
                      (loopback only; from your laptop forward them over SSH: -L 4081:127.0.0.1:4081 ...)
  Team sign-in log:   tail -f /tmp/workshop-team.log
  Staging Audit Log:  tail -f /tmp/workshop-staging.log
  Model:              ${WORKSHOP_MODEL}
========================================================================
EOF

if [[ -t 1 ]]; then
  printf 'Local console access token: %s\n' "$WORKSHOP_UI_TOKEN"
fi
unset WORKSHOP_UI_TOKEN
export REQUESTY_API_KEY OPENAI_API_KEY ANTHROPIC_API_KEY
# Keep the parent alive to run cleanup when the gateway exits.
openclaw gateway run &
PIDS+=($!)
wait "$!"
