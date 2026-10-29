#!/usr/bin/env bash
# One-time setup of a new Ubuntu 24.04 server for Four Ferrets. Run as root:  sudo bash setup-server.sh
# Installs: Node.js 20, MongoDB 8 (only reachable from the server itself, with a password),
# Nginx, free https certificates (certbot), a firewall, automatic security updates and
# protection against password guessing on the server login (fail2ban).
set -euo pipefail

echo "== system updates"
apt-get update && apt-get -y upgrade
apt-get install -y curl gnupg ufw fail2ban unattended-upgrades nginx certbot python3-certbot-nginx
snap install aws-cli --classic   # for the nightly off-site copy
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "== firewall: only SSH, http and https"
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable

echo "== server login: keys only, no root password login"
sed -i 's/^#\?PasswordAuthentication .*/PasswordAuthentication no/; s/^#\?PermitRootLogin .*/PermitRootLogin prohibit-password/' /etc/ssh/sshd_config
systemctl restart ssh || systemctl restart sshd
systemctl enable --now fail2ban

echo "== Node.js 20"
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

echo "== MongoDB 8"
curl -fsSL https://www.mongodb.org/static/pgp/server-8.0.asc | gpg --dearmor -o /usr/share/keyrings/mongodb-server-8.0.gpg
echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-8.0.gpg ] https://repo.mongodb.org/apt/ubuntu noble/mongodb-org/8.0 multiverse" > /etc/apt/sources.list.d/mongodb-org-8.0.list
apt-get update && apt-get install -y mongodb-org
# only from this server (127.0.0.1), never from the internet
sed -i 's/^  bindIp: .*/  bindIp: 127.0.0.1/' /etc/mongod.conf
systemctl enable --now mongod
sleep 5

DB_PASS=$(openssl rand -hex 24)
mongosh --quiet --eval "db.getSiblingDB('four_ferrets').createUser({ user: 'fourferrets', pwd: '$DB_PASS', roles: [{ role: 'readWrite', db: 'four_ferrets' }] })"
ADMIN_PASS=$(openssl rand -hex 24)
mongosh --quiet --eval "db.getSiblingDB('admin').createUser({ user: 'dbadmin', pwd: '$ADMIN_PASS', roles: ['root'] })" 
# from now on the database asks for a password
grep -q '^security:' /etc/mongod.conf || printf '\nsecurity:\n  authorization: enabled\n' >> /etc/mongod.conf
systemctl restart mongod

echo "== app user and folders"
id fourferrets >/dev/null 2>&1 || useradd --system --create-home --shell /usr/sbin/nologin fourferrets
mkdir -p /opt/four-ferrets /var/www/certbot
chown -R fourferrets:fourferrets /opt/four-ferrets

echo
echo "Done. Database password for MONGODB_URI in backend/.env (write it there now, it is not saved anywhere else):"
echo "  mongodb://fourferrets:${DB_PASS}@127.0.0.1:27017/four_ferrets?authSource=four_ferrets"
echo "Database owner login (for emergencies only; keep it in a password manager):  dbadmin / ${ADMIN_PASS}"
echo "Next: copy the project to /opt/four-ferrets and follow deploy/README.md from step 4."
