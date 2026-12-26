#!/bin/sh
# Saves the database to /backups when it starts and every day after, and keeps 14 days.
# "backup.sh once" makes one backup, deletes none and stops.
set -u
umask 077

backup() {
  file="/backups/edutrack-$(date -u +%Y-%m-%d-%H%M%S).dump"
  # Under another name until it is complete and readable, so a broken one is never mistaken for a
  # backup.
  if pg_dump --format=custom --file="$file.part" && pg_restore --list "$file.part" >/dev/null; then
    mv "$file.part" "$file"
    echo "Saved $file ($(du -h "$file" | cut -f1))"
  else
    rm -f "$file.part"
    echo "The backup FAILED" >&2
    return 1
  fi
}

if [ "${1:-}" = once ]; then
  backup
  exit
fi

while true; do
  if backup; then
    # Older ones go only after a good one.
    find /backups -name 'edutrack-*.dump' -mmin +20160 -delete
    sleep 86400
  else
    sleep 300
  fi
done
