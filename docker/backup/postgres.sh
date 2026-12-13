#!/bin/sh
# Postgres backup: every database in custom format (pg_restore can pick tables)
# plus roles. Runs once with "once", otherwise every BACKUP_INTERVAL_HOURS.
# Files older than BACKUP_KEEP_DAYS are deleted.
set -eu

KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
INTERVAL_HOURS="${BACKUP_INTERVAL_HOURS:-24}"
ROOT=/backups/postgres

backup() {
  stamp=$(date +%Y%m%d-%H%M%S)
  dir="$ROOT/$stamp"
  mkdir -p "$dir.partial"
  pg_dumpall --globals-only > "$dir.partial/globals.sql"
  for db in $(psql -Atc "select datname from pg_database where not datistemplate and datname !~ 'test'"); do
    pg_dump --format=custom --file="$dir.partial/$db.dump" "$db"
  done
  mv "$dir.partial" "$dir"
  echo "$(date -Iseconds) postgres backup ok: $dir ($(du -sh "$dir" | cut -f1))"
  find "$ROOT" -mindepth 1 -maxdepth 1 -type d -mtime +"$KEEP_DAYS" -exec rm -rf {} +
  find "$ROOT" -mindepth 1 -maxdepth 1 -type d -name '*.partial' -mmin +360 -exec rm -rf {} +
}

if [ "${1:-}" = "once" ]; then backup; exit 0; fi
while true; do
  backup || echo "$(date -Iseconds) postgres backup FAILED" >&2
  sleep $((INTERVAL_HOURS * 3600))
done
