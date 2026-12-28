import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
from typing import Any
import uuid

from sqlalchemy.engine import Connection

_ACCOUNT_TABLES: tuple[tuple[str, str, str], ...] = (
    ("consumers", "consumer_id", "ix_consumers_public_id"),
    ("artisans", "artisan_id", "ix_artisans_public_id"),
)


def ensure_public_id_columns_sync(sync_conn: Connection) -> dict[str, int]:
    """Idempotently add and backfill public_id UUID4 columns on SQLite tables."""
    backfilled_counts: dict[str, int] = {"consumers": 0, "artisans": 0}
    for table, pk_col, index_name in _ACCOUNT_TABLES:
        exists = sync_conn.exec_driver_sql(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",
            (table,),
        ).first()
        if exists is None:
            continue

        cols = {
            row[1]
            for row in sync_conn.exec_driver_sql(f"PRAGMA table_info({table})").fetchall()
        }
        if "public_id" not in cols:
            sync_conn.exec_driver_sql(
                f"ALTER TABLE {table} ADD COLUMN public_id VARCHAR(36)"
            )

        rows = sync_conn.exec_driver_sql(
            f"SELECT {pk_col} FROM {table} WHERE public_id IS NULL OR TRIM(public_id) = ''"
        ).fetchall()
        for (pk_val,) in rows:
            sync_conn.exec_driver_sql(
                f"UPDATE {table} SET public_id = ? WHERE {pk_col} = ?",
                (str(uuid.uuid4()), pk_val),
            )
            backfilled_counts[table] += 1

        sync_conn.exec_driver_sql(
            f"CREATE UNIQUE INDEX IF NOT EXISTS {index_name} ON {table} (public_id)"
        )
    return backfilled_counts


def _create_sqlite_backup(db_path: Path) -> Path:
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    backup_path = db_path.with_name(f"{db_path.name}.bak.{timestamp}")
    src = sqlite3.connect(str(db_path))
    dst = sqlite3.connect(str(backup_path))
    try:
        src.backup(dst)
    finally:
        dst.close()
        src.close()
    return backup_path


def migrate_database_file(
    db_path: Path,
    *,
    create_backup: bool = True,
) -> dict[str, Any]:
    """Safely migrate an existing SQLite database to add & backfill UUID4 public_ids."""
    if not db_path.exists():
        raise FileNotFoundError(f"Database file not found: {db_path}")

    backup_path = _create_sqlite_backup(db_path) if create_backup else None
    backfilled_counts: dict[str, int] = {"consumers": 0, "artisans": 0}

    conn = sqlite3.connect(str(db_path))
    try:
        conn.execute("PRAGMA foreign_keys=ON")
        with conn:
            for table, pk_col, index_name in _ACCOUNT_TABLES:
                exists = conn.execute(
                    "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",
                    (table,),
                ).fetchone()
                if exists is None:
                    continue

                cols = {
                    row[1]
                    for row in conn.execute(f"PRAGMA table_info({table})").fetchall()
                }
                if "public_id" not in cols:
                    conn.execute(
                        f"ALTER TABLE {table} ADD COLUMN public_id VARCHAR(36)"
                    )

                rows = conn.execute(
                    f"SELECT {pk_col} FROM {table} WHERE public_id IS NULL OR TRIM(public_id) = ''"
                ).fetchall()
                for (pk_val,) in rows:
                    conn.execute(
                        f"UPDATE {table} SET public_id = ? WHERE {pk_col} = ?",
                        (str(uuid.uuid4()), pk_val),
                    )
                    backfilled_counts[table] += 1

                conn.execute(
                    f"CREATE UNIQUE INDEX IF NOT EXISTS {index_name} ON {table} (public_id)"
                )

                # Validate non-null valid UUID4 format and uniqueness
                all_ids = [
                    row[0]
                    for row in conn.execute(f"SELECT public_id FROM {table}").fetchall()
                ]
                for val in all_ids:
                    parsed = uuid.UUID(str(val))
                    if parsed.version != 4:
                        raise ValueError(f"Invalid non-UUID4 public_id in {table}: {val}")
                if len(set(all_ids)) != len(all_ids):
                    raise ValueError(f"Duplicate public_id detected in {table}")

        integrity = conn.execute("PRAGMA integrity_check").fetchone()
        if not integrity or integrity[0] != "ok":
            raise RuntimeError(f"SQLite integrity_check failed: {integrity}")
        fk_violations = conn.execute("PRAGMA foreign_key_check").fetchall()
        if fk_violations:
            raise RuntimeError(f"SQLite foreign_key_check failed: {fk_violations}")
    finally:
        conn.close()

    return {
        "db_path": str(db_path),
        "backup_path": str(backup_path) if backup_path else None,
        "backfilled": backfilled_counts,
        "integrity": "ok",
    }


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Safely add and backfill UUID4 public_id columns on HeritageSetu SQLite DB."
    )
    parser.add_argument(
        "--db",
        type=Path,
        default=Path("heritagesetu.db"),
        help="Path to the SQLite database file (default: heritagesetu.db)",
    )
    parser.add_argument(
        "--no-backup",
        action="store_true",
        help="Skip creating a pre-migration .bak snapshot.",
    )
    args = parser.parse_args()
    result = migrate_database_file(args.db, create_backup=not args.no_backup)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
