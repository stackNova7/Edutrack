#!/bin/sh
# Puts the database back to a backup: ./restore.sh backups/edutrack-2027-01-31-030000.dump
# Everything saved after that backup is lost, so it saves the database as it is now first.
set -eu
cd "$(dirname "$0")"

file="backups/$(basename "${1:?Name a file in backups/}")"
[ -f "$file" ] || { echo "There is no deploy/$file" >&2; exit 1; }

# Whatever happens, the site comes back. That also brings an older backup up to date with this
# version.
trap 'docker compose up -d' EXIT
docker compose stop app worker
docker compose exec -T backup sh /backup.sh once
# All of it or nothing: if anything fails, the database stays as it was.
docker compose exec -T backup pg_restore --clean --if-exists --no-owner --single-transaction \
  --exit-on-error --dbname=edutrack "/$file"
echo "Restored $file"
