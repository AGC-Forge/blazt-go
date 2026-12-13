#!/bin/sh
# MinIO backup with rclone: a mirror of every bucket in /backups/minio/current.
# Files that changed or were deleted since the last run move to
# /backups/minio/history/<time> and are kept BACKUP_KEEP_DAYS.
set -eu

KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
INTERVAL_HOURS="${BACKUP_INTERVAL_HOURS:-24}"
ROOT=/backups/minio

backup() {
  stamp=$(date +%Y%m%d-%H%M%S)
  mkdir -p "$ROOT/current" "$ROOT/history"
  rclone sync minio: "$ROOT/current" --backup-dir "$ROOT/history/$stamp" --fast-list --transfers 8
  echo "$(date -Iseconds) minio backup ok ($(du -sh "$ROOT/current" | cut -f1))"
  find "$ROOT/history" -mindepth 1 -maxdepth 1 -type d -mtime +"$KEEP_DAYS" -exec rm -rf {} +
}

if [ "${1:-}" = "once" ]; then backup; exit 0; fi
while true; do
  backup || echo "$(date -Iseconds) minio backup FAILED" >&2
  sleep $((INTERVAL_HOURS * 3600))
done
