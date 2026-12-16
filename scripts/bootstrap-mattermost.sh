#!/usr/bin/env bash
# Bootstraps local self-hosted Mattermost with a demo team, channel, multiplayer
# personas (product-elf, design-elf, eng-elf), and an OpenClaw bot account.
# Safe for local/disposable demo use only; uses synthetic demo passwords.
set -euo pipefail

MM_URL="${MATTERMOST_URL:-http://127.0.0.1:8065}"
ADMIN_USER="${MM_ADMIN_USER:-santa-admin}"
ADMIN_EMAIL="${MM_ADMIN_EMAIL:-admin@workshop.local}"
ADMIN_PASS="${MM_ADMIN_PASS:-WorkshopDemo!2026}"
TEAM_NAME="${MM_TEAM_NAME:-north-pole-workshop}"
CHANNEL_NAME="${MM_CHANNEL_NAME:-sleigh-orders}"
BOT_USER="${MM_BOT_USER:-octogee-elf}"

echo "Waiting for Mattermost at ${MM_URL}..."
for _ in $(seq 1 45); do
  if curl -fsS "${MM_URL}/api/v4/system/ping" >/dev/null 2>&1; then
    break
  fi
  sleep 2
done
curl -fsS "${MM_URL}/api/v4/system/ping" >/dev/null

# 1. Create initial admin user (ignore if already created)
curl -sS -X POST "${MM_URL}/api/v4/users" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"${ADMIN_EMAIL}\",\"username\":\"${ADMIN_USER}\",\"password\":\"${ADMIN_PASS}\"}" >/dev/null || true

# 2. Sign in as admin to obtain session token
TOKEN="$(curl -sS -D - -o /dev/null -X POST "${MM_URL}/api/v4/users/login" \
  -H "Content-Type: application/json" \
  -d "{\"login_id\":\"${ADMIN_USER}\",\"password\":\"${ADMIN_PASS}\"}" \
  | awk -F': ' 'tolower($1)=="token" {gsub(/\r/,"",$2); print $2}')"

if [[ -z "${TOKEN}" ]]; then
  echo "error: failed to log in to Mattermost as ${ADMIN_USER}" >&2
  exit 1
fi
AUTH=(-H "Authorization: Bearer ${TOKEN}" -H "Content-Type: application/json")

# 3. Create or fetch team (note: Mattermost error JSON also has an `.id` field, so filter status_code)
TEAM_ID="$(curl -sS "${MM_URL}/api/v4/teams/name/${TEAM_NAME}" "${AUTH[@]}" | jq -r 'if (.status_code // 200) >= 400 then empty else .id end')"
if [[ -z "${TEAM_ID}" ]]; then
  TEAM_ID="$(curl -sS -X POST "${MM_URL}/api/v4/teams" "${AUTH[@]}" \
    -d "{\"name\":\"${TEAM_NAME}\",\"display_name\":\"North Pole Workshop\",\"type\":\"O\"}" | jq -r '.id')"
fi

# 4. Create or fetch channel
CHANNEL_ID="$(curl -sS "${MM_URL}/api/v4/teams/${TEAM_ID}/channels/name/${CHANNEL_NAME}" "${AUTH[@]}" | jq -r 'if (.status_code // 200) >= 400 then empty else .id end')"
if [[ -z "${CHANNEL_ID}" ]]; then
  CHANNEL_ID="$(curl -sS -X POST "${MM_URL}/api/v4/channels" "${AUTH[@]}" \
    -d "{\"team_id\":\"${TEAM_ID}\",\"name\":\"${CHANNEL_NAME}\",\"display_name\":\"Sleigh Orders\",\"type\":\"O\"}" | jq -r '.id')"
fi

# 5. Create synthetic multiplayer demo personas & add to team + channel
for persona in product-elf design-elf eng-elf; do
  USER_ID="$(curl -sS "${MM_URL}/api/v4/users/username/${persona}" "${AUTH[@]}" | jq -r 'if (.status_code // 200) >= 400 then empty else .id end')"
  if [[ -z "${USER_ID}" ]]; then
    USER_ID="$(curl -sS -X POST "${MM_URL}/api/v4/users" "${AUTH[@]}" \
      -d "{\"email\":\"${persona}@workshop.local\",\"username\":\"${persona}\",\"password\":\"${ADMIN_PASS}\"}" | jq -r '.id')"
  fi
  curl -sS -X POST "${MM_URL}/api/v4/teams/${TEAM_ID}/members" "${AUTH[@]}" \
    -d "{\"team_id\":\"${TEAM_ID}\",\"user_id\":\"${USER_ID}\"}" >/dev/null || true
  curl -sS -X POST "${MM_URL}/api/v4/channels/${CHANNEL_ID}/members" "${AUTH[@]}" \
    -d "{\"user_id\":\"${USER_ID}\"}" >/dev/null || true
done

# 6. Create or fetch bot account and mint a bot access token
BOT_ID="$(curl -sS "${MM_URL}/api/v4/users/username/${BOT_USER}" "${AUTH[@]}" | jq -r 'if (.status_code // 200) >= 400 then empty else .id end')"
if [[ -z "${BOT_ID}" ]]; then
  BOT_ID="$(curl -sS -X POST "${MM_URL}/api/v4/bots" "${AUTH[@]}" \
    -d "{\"username\":\"${BOT_USER}\",\"display_name\":\"Octogee Elf (OpenShell)\",\"description\":\"OpenClaw coding agent fenced by NVIDIA OpenShell\"}" | jq -r '.user_id')"
fi
curl -sS -X POST "${MM_URL}/api/v4/teams/${TEAM_ID}/members" "${AUTH[@]}" \
  -d "{\"team_id\":\"${TEAM_ID}\",\"user_id\":\"${BOT_ID}\"}" >/dev/null || true
curl -sS -X POST "${MM_URL}/api/v4/channels/${CHANNEL_ID}/members" "${AUTH[@]}" \
  -d "{\"user_id\":\"${BOT_ID}\"}" >/dev/null || true

BOT_TOKEN="$(curl -sS -X POST "${MM_URL}/api/v4/users/${BOT_ID}/tokens" "${AUTH[@]}" \
  -d '{"description":"openclaw-workshop-gateway"}' | jq -r '.token')"

cat <<EOF

Mattermost demo ready!
  URL:        ${MM_URL}
  Team:       ${TEAM_NAME} (${TEAM_ID})
  Channel:    #${CHANNEL_NAME} (${CHANNEL_ID})
  Bot:        @${BOT_USER}
  Demo users: product-elf, design-elf, eng-elf, ${ADMIN_USER} (password: ${ADMIN_PASS})

Export this token in the shell where you run OpenClaw Gateway (never commit it):
  export MATTERMOST_BOT_TOKEN="${BOT_TOKEN}"
  export MATTERMOST_URL="${MM_URL}"

Then initialize the workshop in Mattermost mode:
  node src/cli.mjs init --mode=mattermost --mattermost-url="${MM_URL}"
EOF
