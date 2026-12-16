#!/usr/bin/env bash
# One-pass Ubuntu 24.04 Linux VM setup for Octogee OpenShell Workshop.
# Verifies native Linux Landlock support and prepares Docker, Node 24,
# OpenClaw (+ @openclaw/openshell-sandbox), and NVIDIA OpenShell.
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OPENSHELL_WORKSPACE="${OPENSHELL_WORKSPACE:-workshop}"
SANDBOX_IMAGE="${SANDBOX_IMAGE:-octogee-openshell-sandbox:local}"
STAGING_PORT="${STAGING_PORT:-4040}"

say() { printf '\n==> %s\n' "$*"; }

say "1. Checking Linux kernel Landlock LSM support"
if [[ "$(uname -s)" != "Linux" ]]; then
  echo "error: run this script on a Linux host (Ubuntu 24.04 recommended for Landlock)." >&2
  exit 1
fi
if grep -qw landlock /sys/kernel/security/lsm 2>/dev/null; then
  echo "  ok: Landlock LSM is active ($(cat /sys/kernel/security/lsm))"
else
  echo "  warn: Landlock not listed in /sys/kernel/security/lsm; check kernel version ($(uname -r))."
fi

say "2. Installing base dependencies, Docker, and Node 24 (if missing)"
sudo apt-get update -qq
sudo apt-get install -y -qq ca-certificates curl git gnupg jq openssh-client

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
  echo "  note: added $USER to docker group. Log out/in or run 'newgrp docker' if docker commands fail."
fi

if ! command -v node >/dev/null 2>&1 || [[ "$(node -p 'process.versions.node.split(".")[0]')" -lt 24 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
  sudo apt-get install -y -qq nodejs
fi
echo "  node: $(node --version)"

say "3. Installing OpenClaw, @openclaw/openshell-sandbox, and @openclaw/mattermost"
if ! command -v openclaw >/dev/null 2>&1; then
  npm install -g openclaw
fi
echo "  openclaw: $(openclaw --version)"
openclaw plugins install @openclaw/openshell-sandbox || true
openclaw plugins install @openclaw/mattermost || true

say "4. Installing / verifying NVIDIA OpenShell CLI & persistent user-gateway"
export PATH="/snap/bin:$HOME/.local/bin:/usr/local/bin:$PATH"
if ! command -v openshell >/dev/null 2>&1; then
  curl -LsSf https://raw.githubusercontent.com/ai-openshell/openshell/main/install.sh | OPENSHELL_INSTALL_METHOD=snap sh
fi
sudo loginctl enable-linger "$USER" || true
echo "  openshell: $(openshell --version)"
openshell status

say "5. Building custom OpenShell sandbox image (${SANDBOX_IMAGE})"
docker build -t "${SANDBOX_IMAGE}" -f "${REPO_DIR}/openshell/Dockerfile" "${REPO_DIR}/openshell"

say "6. Preparing OpenShell workspace (${OPENSHELL_WORKSPACE}) and staging provider"
if ! openshell workspace list 2>/dev/null | grep -qw "${OPENSHELL_WORKSPACE}"; then
  openshell workspace create --name "${OPENSHELL_WORKSPACE}"
fi

if [[ -n "${STAGING_API_TOKEN:-}" ]]; then
  openshell --workspace "${OPENSHELL_WORKSPACE}" profile lint -f "${REPO_DIR}/openshell/providers/staging-api.yaml"
  openshell --workspace "${OPENSHELL_WORKSPACE}" profile import -f "${REPO_DIR}/openshell/providers/staging-api.yaml"
  openshell --workspace "${OPENSHELL_WORKSPACE}" provider create \
    --name north-pole-staging \
    --type north-pole-staging \
    --credential STAGING_API_TOKEN || true
else
  echo "  note: export STAGING_API_TOKEN and re-run provider creation to enable OpenShell credential brokering."
fi

say "7. Initializing local Workshop workspace"
node "${REPO_DIR}/src/cli.mjs" init \
  --mode=local \
  --openshell-workspace="${OPENSHELL_WORKSPACE}" \
  --sandbox-image="${SANDBOX_IMAGE}" \
  --staging-port="${STAGING_PORT}"

say "Done! Start the staging server and OpenClaw Gateway to run the live demo."
