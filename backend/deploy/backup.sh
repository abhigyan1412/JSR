#!/usr/bin/env bash
# Nightly backup: consistent SQLite snapshot, gzipped, uploaded to OCI Object Storage
# using a write-only Pre-Authenticated Request (PAR) URL stored in /etc/jsr-inquiry/backup-par-url.
set -euo pipefail
DB=/var/lib/jsr-inquiry/inquiries.db
OUT=/var/backups/jsr-inquiry
PAR_FILE=/etc/jsr-inquiry/backup-par-url
mkdir -p "$OUT"
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
FILE="$OUT/inquiries-$STAMP.db"
sqlite3 "$DB" ".backup '$FILE'"
gzip "$FILE"
# Keep 7 local copies
ls -1t "$OUT"/inquiries-*.db.gz | tail -n +8 | xargs -r rm -f
if [[ -s "$PAR_FILE" ]]; then
  PAR=$(cat "$PAR_FILE")
  curl -fsS --retry 3 -T "$FILE.gz" "${PAR%/}/inquiries-$STAMP.db.gz"
  echo "backup uploaded: inquiries-$STAMP.db.gz"
else
  echo "WARNING: no PAR URL configured; backup kept locally only" >&2
fi
