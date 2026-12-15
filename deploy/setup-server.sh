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
# Newer Ubuntu reads sshd_config.d/ first and the first value wins, so set it there too (00- sorts first).
mkdir -p /etc/ssh/sshd_config.d
printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin prohibit-password\n' > /etc/ssh/sshd_config.d/00-four-ferrets.conf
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

# Run again on a server that is already set up: keep the existing database logins (new passwords would
# no longer match the database and the site could not reach its data). The lines below are not indented
# on purpose: the database commands inside need their end marker at the start of a line.
if [ -f /root/four-ferrets-db.env ]; then
echo "== Database logins already set up (kept in /root/four-ferrets-db.env)"
else
DB_PASS=$(openssl rand -hex 24)
ADMIN_PASS=$(openssl rand -hex 24)
# The passwords go to mongosh through stdin, never on the command line (other programs can read
# command lines in the process list).
mongosh --quiet >/dev/null <<MONGO
db.getSiblingDB('four_ferrets').createUser({ user: 'fourferrets', pwd: '$DB_PASS', roles: [{ role: 'readWrite', db: 'four_ferrets' }] })
db.getSiblingDB('admin').createUser({ user: 'dbadmin', pwd: '$ADMIN_PASS', roles: ['root'] })
MONGO
# Saved in a file only root can read; never printed on the screen.
SECRETS=/root/four-ferrets-db.env
( umask 077
  printf 'MONGODB_URI=mongodb://fourferrets:%s@127.0.0.1:27017/four_ferrets?authSource=four_ferrets
' "$DB_PASS" > "$SECRETS"
  printf '# Database owner login, for emergencies only (keep it in a password manager too)
DBADMIN_USER=dbadmin
DBADMIN_PASSWORD=%s
' "$ADMIN_PASS" >> "$SECRETS" )
chmod 600 "$SECRETS"
unset DB_PASS ADMIN_PASS
# from now on the database asks for a password
grep -q '^security:' /etc/mongod.conf || printf '\nsecurity:\n  authorization: enabled\n' >> /etc/mongod.conf
systemctl restart mongod
fi

echo "== app user and folders"
id fourferrets >/dev/null 2>&1 || useradd --system --create-home --shell /usr/sbin/nologin fourferrets
mkdir -p /opt/four-ferrets /var/www/certbot
chown -R fourferrets:fourferrets /opt/four-ferrets

echo
echo "Done. The database passwords were saved in $SECRETS (only root can read it; they are not shown here)."
echo "Put its MONGODB_URI line into /opt/four-ferrets/backend/.env without displaying it, e.g.:"
echo "  sudo sh -c 'grep ^MONGODB_URI= $SECRETS >> /opt/four-ferrets/backend/.env'"
echo "Then protect the settings file:  sudo chown fourferrets:fourferrets /opt/four-ferrets/backend/.env && sudo chmod 600 /opt/four-ferrets/backend/.env"
echo "Next: copy the project to /opt/four-ferrets and follow deploy/README.md from step 4."
