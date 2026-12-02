#!/usr/bin/env bash
# One-time (and re-runnable) setup for Ubuntu 24.04 on OCI. Run from the repo's backend/ folder:
#   sudo bash deploy/setup.sh
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "Run with sudo"; exit 1; }
cd "$(dirname "$0")/.."
APP=/opt/jsr-inquiry
# No interactive dialogs (iptables-persistent "save rules?", needrestart "restart services?")
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a
echo iptables-persistent iptables-persistent/autosave_v4 boolean true | debconf-set-selections
echo iptables-persistent iptables-persistent/autosave_v6 boolean true | debconf-set-selections

echo "==> System updates and automatic security patches"
apt-get update
apt-get -y upgrade
apt-get install -y unattended-upgrades sqlite3 curl ca-certificates gnupg debian-keyring debian-archive-keyring apt-transport-https iptables-persistent
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "==> Node.js (current LTS)"
if ! command -v node >/dev/null || [[ $(node -p "process.versions.node.split(\".\")[0]") -lt 24 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_lts.x | bash -
  apt-get install -y nodejs
fi

echo "==> Caddy"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update && apt-get install -y caddy
fi

echo "==> App user, folders, code"
id jsrinquiry >/dev/null 2>&1 || useradd --system --home "$APP" --shell /usr/sbin/nologin jsrinquiry
install -d -o jsrinquiry -g jsrinquiry -m 750 /var/lib/jsr-inquiry
install -d -m 750 /etc/jsr-inquiry /var/backups/jsr-inquiry
mkdir -p "$APP"
cp -r package.json src "$APP"/
cp package-lock.json "$APP"/ 2>/dev/null || true
(cd "$APP" && npm install --omit=dev --no-audit --no-fund)
chown -R root:jsrinquiry "$APP" && chmod -R o-rwx "$APP"

if [[ ! -f /etc/jsr-inquiry/env ]]; then
  cp .env.example /etc/jsr-inquiry/env
  echo "!! Edit /etc/jsr-inquiry/env (SMTP credentials) then: sudo systemctl restart jsr-inquiry"
fi
chown root:jsrinquiry /etc/jsr-inquiry/env && chmod 640 /etc/jsr-inquiry/env

echo "==> Service"
cp deploy/jsr-inquiry.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now jsr-inquiry
systemctl restart jsr-inquiry

echo "==> Caddy config"
cp deploy/Caddyfile /etc/caddy/Caddyfile
mkdir -p /var/log/caddy && chown caddy:caddy /var/log/caddy
systemctl reload caddy || systemctl restart caddy

echo "==> Open ports 80/443 in the VM firewall (OCI Ubuntu images block them by default)"
for p in 80 443; do
  iptables -C INPUT -p tcp --dport $p -m state --state NEW -j ACCEPT 2>/dev/null || \
    iptables -I INPUT 5 -p tcp --dport $p -m state --state NEW -j ACCEPT
done
netfilter-persistent save

echo "==> Nightly backup at 02:30 server time"
install -m 750 deploy/backup.sh /usr/local/bin/jsr-inquiry-backup
echo '30 2 * * * root /usr/local/bin/jsr-inquiry-backup >> /var/log/jsr-inquiry-backup.log 2>&1' > /etc/cron.d/jsr-inquiry-backup

echo
echo "Done. Check: curl -s http://127.0.0.1:3000/health  and  curl -s https://api.jsrnetsol.com/health"
