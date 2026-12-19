# Downtown pilot

Use Node 22+, npm ci and an isolated PostgreSQL database with schema creation rights. Set DATABASE_URL (Neon with TLS) and BLOB_READ_WRITE_TOKEN (the private Late Style store) in the job environment. Never put snapshots under public or commit them. Run from the repository root.

```sh
set -e
node scripts/vzp-snapshot.mjs /tmp/downtown-new
node scripts/vzp-import.mjs /tmp/downtown-new
node scripts/vzp-backup.mjs
```

Use a new directory each time. Snapshot failures exit nonzero and log to stderr before touching PostgreSQL. Keep job logs. Stop on 403 or 429. The five files are stored by content hash in private Blob. Only server 1 is normalized. wars is a freshness check, w and b must agree for publication. Retry with a new consistent snapshot if they differ.

The importer applies vzp-001.sql and serializes writes. Check vzp.runs for errors and counts, vzp.revisions for corrected matches, vzp.pending_review for participants without a reliable profile. Unique names are inferred. The date of last observation is a conservative alias cutoff. Check family references without profile separately. Flagged matches are retained with eligible=false. Rating history is reserved for future calculations.

The backup contains JSON rows for each pilot table and the migration. For a clean rebuild from original files use a fresh database and the SHA-256 printed by the backup job.

```sh
node scripts/vzp-restore.mjs /tmp/downtown-replay "$BACKUP_HASH"
node scripts/vzp-import.mjs /tmp/downtown-replay
```

This replay rebuilds the latest successful source snapshot. It does not reinsert operational logs, old revisions or manual edits. Enable provider point-in-time recovery for production. No cron or public endpoint is installed.
