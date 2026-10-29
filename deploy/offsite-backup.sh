#!/usr/bin/env bash
# Copies the backups and uploaded files to an S3 bucket (another place than the server), every night.
# The database backups and private papers are already encrypted with the data key; the bucket adds its own encryption.
# Set up once (as the fourferrets user):  aws configure   (an AWS key that can only write to this bucket)
# Then add to crontab (crontab -e):       30 3 * * * /opt/four-ferrets/deploy/offsite-backup.sh >> /var/log/ff-offsite.log 2>&1
set -euo pipefail
BUCKET="${FF_BACKUP_BUCKET:-s3://fourferrets-backups}"
APP=/opt/four-ferrets/backend

aws s3 sync "$APP/backups"         "$BUCKET/backups"         --sse AES256 --only-show-errors
aws s3 sync "$APP/private-uploads" "$BUCKET/private-uploads" --sse AES256 --only-show-errors
aws s3 sync "$APP/uploads"         "$BUCKET/uploads"         --sse AES256 --only-show-errors
echo "$(date -Is) off-site copy done"
