#!/usr/bin/env bash
# One-shot setup for IOPsy mini on an Oracle Always Free Ubuntu VM (A1 Arm or AMD). Run as: sudo bash setup.sh <PUBLIC_IP>
# HTTPS needs no account: <ip-with-dashes>.sslip.io resolves to your IP and Caddy gets a real certificate for it.
set -euo pipefail
IP="${1:?usage: sudo bash setup.sh <PUBLIC_IP>}"; HOST="${IP//./-}.sslip.io"; APP=/opt/iopsy-mini
export DEBIAN_FRONTEND=noninteractive
apt-get update -y && apt-get install -y curl git ca-certificates debian-keyring debian-archive-keyring apt-transport-https gnupg
curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor --yes -o /usr/share/keyrings/caddy.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy.list
apt-get update -y && apt-get install -y caddy
id iopsy &>/dev/null || useradd -r -m -d $APP iopsy
[ -d $APP/.git ] || git clone https://github.com/qTUR/iopsy-mini.git $APP
cd $APP && git pull -q && npm ci && npm run build
ARCH=$(uname -m); [ "$ARCH" = aarch64 ] && A=arm64 || A=amd64
URL=$(curl -s https://api.github.com/repos/livekit/livekit/releases/latest | grep browser_download_url | grep "linux_$A.tar.gz" | head -1 | cut -d'"' -f4)
curl -fsSL "$URL" | tar -xz -C bin livekit-server && chmod +x bin/livekit-server
chown -R iopsy:iopsy $APP
cat > /etc/systemd/system/iopsy-mini.service <<UNIT
[Unit]
Description=IOPsy mini
After=network-online.target
[Service]
User=iopsy
WorkingDirectory=$APP
Environment=PORT=3010 LK_EXTERNAL_IP=1 NODE_IP=$IP ALLOWED_ORIGIN=https://$HOST
ExecStart=/usr/bin/node server/index.mjs
Restart=always
RestartSec=3
[Install]
WantedBy=multi-user.target
UNIT
printf '%s {\n  reverse_proxy localhost:3010\n}\n' "$HOST" > /etc/caddy/Caddyfile
# keep-busy: Oracle may reclaim idle free VMs (7 days under 20% CPU/network/memory). One core busy 1 min every 5 min.
cat > /etc/systemd/system/iopsy-busy.service <<UNIT
[Service]
Type=oneshot
ExecStart=/usr/bin/timeout 60 /bin/sh -c 'while :; do :; done'
SuccessExitStatus=124
UNIT
printf '[Timer]\nOnBootSec=2min\nOnUnitActiveSec=5min\n[Install]\nWantedBy=timers.target\n' > /etc/systemd/system/iopsy-busy.timer
for r in "-p tcp --dport 80" "-p tcp --dport 443" "-p tcp --dport 7901" "-p udp --dport 7902"; do iptables -C INPUT $r -j ACCEPT 2>/dev/null || iptables -I INPUT 5 $r -j ACCEPT; done
command -v netfilter-persistent >/dev/null && netfilter-persistent save || true
systemctl daemon-reload && systemctl enable --now iopsy-mini caddy iopsy-busy.timer && systemctl restart caddy
echo; echo "Done. Open: https://$HOST"
