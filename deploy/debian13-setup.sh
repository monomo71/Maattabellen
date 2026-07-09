#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-$(pwd)}"
PUBLIC_URL="${PUBLIC_URL:-}"
ADMIN_NAME="${ADMIN_NAME:-}"
ADMIN_EMAIL="${ADMIN_EMAIL:-}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-}"
NODE_MAJOR_MIN=22
ENV_DIR="/etc/footfellas"
ENV_FILE="$ENV_DIR/footfellas.env"
SERVICE_FILE="/etc/systemd/system/footfellas-api.service"
NGINX_FILE="/etc/nginx/sites-available/footfellas.conf"
DB_FILE="$APP_DIR/data/footfellas.db"
APP_USER="footfellas"

usage() {
  cat <<'EOF'
Usage:
  sudo APP_DIR=/opt/footfellas PUBLIC_URL=http://footfellas.example.com bash deploy/debian13-setup.sh

Optional env vars:
  ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD

The script installs Node.js 22+, npm/pnpm tooling, SQLite support, Nginx, Prisma migrations,
the frontend build, a systemd service for the API, and an Nginx reverse proxy.
EOF
}

if [[ "${1:-}" == "-h" || "${1:-}" == "--help" ]]; then
  usage
  exit 0
fi

if [[ $EUID -ne 0 ]]; then
  echo "Run this script as root with sudo."
  exit 1
fi

if [[ ! -f "$APP_DIR/package.json" ]]; then
  echo "APP_DIR does not look like the project root: $APP_DIR"
  exit 1
fi

if [[ -z "$PUBLIC_URL" ]]; then
  read -r -p "Public URL (for example http://footfellas.example.com): " PUBLIC_URL
fi

PUBLIC_URL="${PUBLIC_URL%/}"
if [[ -z "$PUBLIC_URL" ]]; then
  echo "PUBLIC_URL is required."
  exit 1
fi

SERVER_NAME="${PUBLIC_URL#http://}"
SERVER_NAME="${SERVER_NAME#https://}"
SERVER_NAME="${SERVER_NAME%%/*}"

if [[ ! "$PUBLIC_URL" =~ ^http:// ]]; then
  echo "PUBLIC_URL must start with http:// for this setup script."
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y ca-certificates curl git nginx sqlite3 build-essential openssl

if ! command -v node >/dev/null 2>&1 || [[ "$(node -p 'process.versions.node.split(".")[0]')" -lt "$NODE_MAJOR_MIN" ]]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

corepack enable
mkdir -p "$ENV_DIR" "$(dirname "$DB_FILE")"

if ! id "$APP_USER" >/dev/null 2>&1; then
  useradd --system --create-home --home-dir "$APP_DIR" --shell /bin/bash "$APP_USER"
fi

chown -R "$APP_USER":"$APP_USER" "$APP_DIR"
install -d -o "$APP_USER" -g "$APP_USER" "$APP_DIR/public/generated/exports" "$APP_DIR/data"

APP_SECRET="$(openssl rand -hex 32)"
cat > "$ENV_FILE" <<EOF
DATABASE_URL="file:$DB_FILE"
API_PORT=8787
WEB_ORIGIN="$PUBLIC_URL"
APP_SECRET="$APP_SECRET"
NODE_ENV=production
EOF
chmod 640 "$ENV_FILE"

echo "Installing dependencies and building the app..."
runuser -u "$APP_USER" -- bash -lc "
  set -euo pipefail
  cd '$APP_DIR'
  set -a
  source '$ENV_FILE'
  set +a
  corepack enable
  pnpm install --frozen-lockfile
  pnpm prisma generate
  pnpm prisma migrate deploy
  VITE_API_BASE_URL=/api pnpm build
"

if [[ -z "$ADMIN_NAME" ]]; then
  read -r -p "Initial admin username: " ADMIN_NAME
fi
if [[ -z "$ADMIN_EMAIL" ]]; then
  read -r -p "Initial admin email (optional): " ADMIN_EMAIL || true
fi
if [[ -z "$ADMIN_PASSWORD" ]]; then
  read -r -s -p "Initial admin password: " ADMIN_PASSWORD
  echo
fi

if [[ -n "$ADMIN_NAME" && -n "$ADMIN_PASSWORD" ]]; then
  export ADMIN_NAME ADMIN_EMAIL ADMIN_PASSWORD
  runuser -u "$APP_USER" -- env ADMIN_NAME="$ADMIN_NAME" ADMIN_EMAIL="$ADMIN_EMAIL" ADMIN_PASSWORD="$ADMIN_PASSWORD" bash -lc "
    set -euo pipefail
    cd '$APP_DIR'
    set -a
    source '$ENV_FILE'
    set +a
    node --input-type=module <<'NODE'
import { PrismaClient } from '@prisma/client';
import { randomBytes, scryptSync } from 'node:crypto';

const prisma = new PrismaClient();
const name = process.env.ADMIN_NAME?.trim();
const email = process.env.ADMIN_EMAIL?.trim() || null;
const password = process.env.ADMIN_PASSWORD ?? '';

if (!name || !password) {
  throw new Error('Admin name and password are required.');
}

const salt = randomBytes(16).toString('hex');
const passwordHash = `scrypt:${salt}:${scryptSync(password, salt, 32).toString('hex')}`;
const existing = email
  ? await prisma.user.findUnique({ where: { email } })
  : await prisma.user.findFirst({ where: { name } });

if (existing) {
  await prisma.user.update({
    where: { id: existing.id },
    data: { name, email, passwordHash, role: 'ADMIN', active: true },
  });
} else {
  await prisma.user.create({
    data: { name, email, passwordHash, role: 'ADMIN', active: true },
  });
}

await prisma.$disconnect();
NODE
  "
fi

cat > "$SERVICE_FILE" <<EOF
[Unit]
Description=FootFellas API
After=network.target

[Service]
Type=simple
User=$APP_USER
Group=$APP_USER
WorkingDirectory=$APP_DIR
EnvironmentFile=$ENV_FILE
ExecStart=/usr/bin/node $APP_DIR/server/index.mjs
Restart=always
RestartSec=3
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF

cat > "$NGINX_FILE" <<EOF
server {
  listen 80;
  listen [::]:80;
  server_name $SERVER_NAME;

  root $APP_DIR/dist;
  index index.html;
  client_max_body_size 50m;

  location /api/ {
    proxy_pass http://127.0.0.1:8787/api/;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header X-Real-IP \$remote_addr;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_read_timeout 300;
  }

  location /generated/ {
    alias $APP_DIR/public/generated/;
    access_log off;
    expires 1h;
  }

  location / {
    try_files \$uri \$uri/ /index.html;
  }
}
EOF

ln -sf "$NGINX_FILE" /etc/nginx/sites-enabled/footfellas.conf
rm -f /etc/nginx/sites-enabled/default

systemctl daemon-reload
systemctl enable --now footfellas-api
nginx -t
systemctl enable --now nginx
systemctl reload nginx

echo
echo "Installation completed."
echo "Open: $PUBLIC_URL"
echo "API service: systemctl status footfellas-api"
echo "Logs: journalctl -u footfellas-api -f"
