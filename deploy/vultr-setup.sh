#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# PROGRESS Flow — Vultr Cloud Compute (Ubuntu 22.04 / 24.04 LTS) Bootstrap Script
# Run as root or sudo user on your fresh Vultr VPS:
#   bash deploy/vultr-setup.sh
# ==============================================================================

APP_DIR="/opt/atf-todo"
REPO_URL="${REPO_URL:-https://github.com/Miftau/ATF_todo_list.git}"

echo "==> [1/5] Updating system packages..."
sudo apt-get update -y
sudo apt-get install -y ca-certificates curl gnupg git ufw

echo "==> [2/5] Installing Docker Engine & Docker Compose plugin..."
if ! command -v docker >/dev/null 2>&1; then
  sudo install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  sudo chmod a+r /etc/apt/keyrings/docker.gpg
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
    $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
    sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
  sudo apt-get update -y
  sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  sudo systemctl enable --now docker
fi

echo "==> [3/5] Configuring UFW firewall (SSH 22, HTTP 80, HTTPS 443)..."
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 443/udp
sudo ufw --force enable

echo "==> [4/5] Preparing application directory at ${APP_DIR}..."
if [ ! -d "${APP_DIR}/.git" ]; then
  sudo mkdir -p "${APP_DIR}"
  sudo chown -R "$USER":"$USER" "${APP_DIR}"
  git clone "${REPO_URL}" "${APP_DIR}"
else
  cd "${APP_DIR}"
  git pull origin main
fi

cd "${APP_DIR}"

if [ ! -f "${APP_DIR}/.env" ]; then
  cp .env.example .env
  SECRET=$(openssl rand -base64 36 | tr -d '\n')
  sed -i "s|replace-with-a-secure-random-string-at-least-32-chars|${SECRET}|g" .env
  echo ""
  echo "========================================================================"
  echo " ACTION REQUIRED: Edit ${APP_DIR}/.env and fill in:"
  echo "   - DATABASE_URL (your Neon pooled connection string)"
  echo "   - NEON_AUTH_BASE_URL (your Neon Managed Auth URL)"
  echo "   - GROQ_API_KEY (your free Groq API key)"
  echo "   - APP_DOMAIN (e.g. todo.yourdomain.com, or leave :80 for raw IP)"
  echo "   - ALLOW_HTTP_COOKIES=true (ONLY if testing over raw HTTP IP without HTTPS)"
  echo ""
  echo " Then launch with:"
  echo "   cd ${APP_DIR} && sudo docker compose up -d --build"
  echo "========================================================================"
  exit 0
fi

echo "==> [5/5] Building and starting containers..."
sudo docker compose up -d --build
sudo docker compose ps
echo "==> Deployment complete!"
