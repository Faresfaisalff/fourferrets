#!/usr/bin/env bash
# Copies the backups and uploaded files to an S3 bucket (another place than the server), every night.
# The database backups and private papers are already encrypted with the data key; the bucket adds its own encryption.
# Set up once (as the fourferrets user):  aws configure   (an AWS key for this bucket only: list, put and delete objects)
# Then add to crontab (crontab -e):       30 3 * * * /opt/four-ferrets/deploy/offsite-backup.sh >> /var/log/ff-offsite.log 2>&1
#
# --delete: what the server deleted (passports and photos past their date, old backups) is deleted here too,
# so the bucket never keeps papers the site no longer has. The bucket's versioning still keeps a deleted file
# for 30 days (deploy/s3-lifecycle.json), to undo a mistake or a wiped server; then it is gone for good.
set -euo pipefail
BUCKET="${FF_BACKUP_BUCKET:-s3://fourferrets-backups}"
APP="${FF_APP:-/opt/four-ferrets/backend}"

# A missing or empty folder (disk not mounted, wrong path, nothing yet) is skipped, never mirrored: that would empty the bucket.
copy() {
  if [ -z "$(ls -A "$APP/$1" 2>/dev/null)" ]; then echo "$(date -Is) $APP/$1 is missing or empty: not copied" >&2; return; fi
  aws s3 sync "$APP/$1" "$BUCKET/$1" --sse AES256 --only-show-errors --delete
}
copy backups
copy private-uploads
copy uploads
echo "$(date -Is) off-site copy done"
