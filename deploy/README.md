# Putting Four Ferrets online (https://fourferrets.net)

One Ubuntu 24.04 server (AWS in Bahrain/UAE, or any VPS) runs everything:
Nginx (https, website files) → Node server (127.0.0.1:5000) → MongoDB (127.0.0.1 only, with a password).

E-mail stays at Hyperois: **only the A records** of `fourferrets.net` and `www` change. MX / `mail.` records are not touched.

## 1. Create the server
- Ubuntu 24.04, 2 GB memory (or more), 40 GB disk, **encrypted disk** on.
- Log in with an SSH key (no password).
- Open ports 22, 80, 443 in the provider's firewall (security group).
- Turn on the provider's automatic disk snapshots.

## 2. Base setup (once)
```bash
sudo bash deploy/setup-server.sh
```
It installs Node 24, MongoDB 8 (local only + password), Nginx, certbot, the firewall, automatic security
updates and fail2ban. It saves the database address with its password in `/root/four-ferrets-db.env` (only root can read it; it is never shown on the screen): copy its `MONGODB_URI` line into `.env` in step 4 with the command the script prints.

## 3. Copy the project
Copy the project folder to `/opt/four-ferrets` (without `node_modules`, `backups`, `data-import`). Then:
```bash
cd /opt/four-ferrets/backend && sudo -u fourferrets npm ci --omit=dev
```

## 4. Secrets (by hand, never by chat or e-mail)
- `backend/.env` ← from `deploy/env.production.example`, filled in on the server
  (new JWT_SECRET: `openssl rand -hex 48`, new strong Admin password).
- `backend/secrets/data.key` ← the data key (without it the client data cannot be read).
- `backend/secrets/vapid.json` ← notification keys (keeps phones that turned notifications on working).
```bash
sudo chown -R fourferrets:fourferrets /opt/four-ferrets && sudo chmod 600 /opt/four-ferrets/backend/.env /opt/four-ferrets/backend/secrets/*
```

## 5. Move the data
On the office computer: Staff tab → Backups → "Back up now", download the newest file.
Copy it to the server, then:
```bash
cd /opt/four-ferrets/backend
sudo -u fourferrets node scripts/restore-backup.js /path/backup-XXXX.ndjson.gz          # shows what is inside
sudo -u fourferrets node scripts/restore-backup.js /path/backup-XXXX.ndjson.gz --yes    # restores it
```
Also copy `backend/uploads/` and `backend/private-uploads/` (pictures and private papers).

## 6. Start the server
```bash
sudo cp deploy/four-ferrets.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now four-ferrets
curl -s http://127.0.0.1:5000/api/health
```
Optional, for more than one server: make an ElastiCache cache (Valkey or Redis OSS, cluster mode off,
encryption in transit on, in the same VPC; its security group lets in only the site server on port 6379), put
its address in `.env` as `REDIS_URL=rediss://...` and restart. The log then says "Try counters kept in Redis".
If Redis can't be reached, the site keeps working and counts in memory until it is back.

## 7. Nginx + https
```bash
sudo cp deploy/nginx-fourferrets.conf /etc/nginx/sites-available/fourferrets
sudo ln -s /etc/nginx/sites-available/fourferrets /etc/nginx/sites-enabled/ && sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```
At Hyperois, change **only** these records to the server's address:
`fourferrets.net  A  <server IP>` and `www.fourferrets.net  A  <server IP>`.
When the address answers (a few minutes to a few hours):
```bash
sudo certbot --nginx -d fourferrets.net -d www.fourferrets.net --redirect
```
(The certificate renews itself.)

## 8. Off-site backups
The server makes an encrypted database backup every day (keeps 30). Copy them away every night:
create a private S3 bucket (`fourferrets-backups`, versioning on) and an AWS key for it only, with the
rights in `deploy/s3-backup-key-policy.json` (list, upload and delete; it can't read files back or erase
old versions). Then
```bash
sudo -u fourferrets aws configure
sudo -u fourferrets crontab -e      # add:  30 3 * * * /opt/four-ferrets/deploy/offsite-backup.sh >> /tmp/ff-offsite.log 2>&1
```
The copy mirrors the server: passports and photos the site deleted (30 days after the trip or Hajj) are
deleted in the bucket too. Versioning keeps a deleted file 30 more days (to undo a mistake or a wiped
server), then it is gone for good. Set that rule once, with your own (admin) AWS login, not the key above:
```bash
aws s3api put-bucket-lifecycle-configuration --bucket fourferrets-backups --lifecycle-configuration file:///opt/four-ferrets/deploy/s3-lifecycle.json
aws s3api get-bucket-lifecycle-configuration --bucket fourferrets-backups     # check it is there
```
Copies kept anywhere else (a downloaded backup, a copy of the server folder) also keep papers the site
deleted: delete them once they are older than 30 days.

## 9. Watch it
- Free uptime alert (e.g. UptimeRobot) on `https://fourferrets.net/api/health`.
- Logs: `sudo journalctl -u four-ferrets -f`.

## Updating the site later
Copy the changed files, then `sudo systemctl restart four-ferrets` (website-only changes need no restart).

## What protects the site
- https only (HSTS), firewall (only 22/80/443), database never reachable from outside and password-protected.
- Client names / IDs / phones encrypted in the database; private papers and backups encrypted with the data key.
- Login in a secure cookie (HttpOnly, Secure, SameSite=Strict); changes must come from the site itself.
- Too many wrong passwords → account locked 15 min; request limits per address (Node + Nginx).
- Security headers and a strict content policy on every page; server runs as its own limited user.
- Automatic security updates; fail2ban on the server login.
