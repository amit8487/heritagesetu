from collections.abc import AsyncGenerator
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

from app.core.config import settings

engine = create_async_engine(settings.database_url, echo=False)


@event.listens_for(engine.sync_engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record) -> None:
    """Enforce SQLite foreign key constraints on every connection."""
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


async_session_factory = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    """Yield an async database session with commit/rollback lifecycle."""
    async with async_session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


def ensure_artisan_profile_image_column_sync(sync_conn) -> bool:
    """Idempotently add nullable profile_image_url column on artisans for SQLite."""
    exists = sync_conn.exec_driver_sql(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='artisans'"
    ).first()
    if exists is None:
        return False

    cols = {
        row[1]
        for row in sync_conn.exec_driver_sql("PRAGMA table_info(artisans)").fetchall()
    }
    if "profile_image_url" in cols:
        return False

    sync_conn.exec_driver_sql(
        "ALTER TABLE artisans ADD COLUMN profile_image_url VARCHAR(500)"
    )
    return True


def ensure_product_offer_extensions_sync(sync_conn) -> bool:
    """Idempotently add nullable-safe is_listed column on product_offers for SQLite."""
    exists = sync_conn.exec_driver_sql(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='product_offers'"
    ).first()
    if exists is None:
        return False

    cols = {
        row[1]
        for row in sync_conn.exec_driver_sql("PRAGMA table_info(product_offers)").fetchall()
    }
    changed = False
    if "is_listed" not in cols:
        sync_conn.exec_driver_sql(
            "ALTER TABLE product_offers ADD COLUMN is_listed BOOLEAN NOT NULL DEFAULT 1"
        )
        changed = True

    sync_conn.exec_driver_sql(
        "UPDATE product_offers SET is_listed = 1 WHERE is_listed IS NULL"
    )
    sync_conn.exec_driver_sql(
        "CREATE INDEX IF NOT EXISTS ix_product_offers_is_listed ON product_offers (is_listed)"
    )
    return changed


def ensure_craft_design_extensions_sync(sync_conn) -> bool:
    """Idempotently add seller-submitted design & review columns on craft_designs for SQLite."""
    exists = sync_conn.exec_driver_sql(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='craft_designs'"
    ).first()
    if exists is None:
        return False

    cols = {
        row[1]
        for row in sync_conn.exec_driver_sql("PRAGMA table_info(craft_designs)").fetchall()
    }
    changed = False
    add_stmts: list[tuple[str, str]] = [
        ("title", "ALTER TABLE craft_designs ADD COLUMN title VARCHAR(150)"),
        (
            "submitted_by_artisan_public_id",
            "ALTER TABLE craft_designs ADD COLUMN submitted_by_artisan_public_id VARCHAR(36)",
        ),
        (
            "review_status",
            "ALTER TABLE craft_designs ADD COLUMN review_status VARCHAR(20) NOT NULL DEFAULT 'approved'",
        ),
        ("reviewed_at", "ALTER TABLE craft_designs ADD COLUMN reviewed_at DATETIME"),
        ("reviewer_id", "ALTER TABLE craft_designs ADD COLUMN reviewer_id VARCHAR(255)"),
        ("review_reason", "ALTER TABLE craft_designs ADD COLUMN review_reason TEXT"),
    ]
    for col_name, ddl in add_stmts:
        if col_name not in cols:
            sync_conn.exec_driver_sql(ddl)
            changed = True

    sync_conn.exec_driver_sql(
        "UPDATE craft_designs SET review_status = 'approved' "
        "WHERE review_status IS NULL OR TRIM(review_status) = ''"
    )
    sync_conn.exec_driver_sql(
        "CREATE INDEX IF NOT EXISTS ix_craft_designs_review_status ON craft_designs (review_status)"
    )
    sync_conn.exec_driver_sql(
        "CREATE INDEX IF NOT EXISTS ix_craft_designs_submitted_by_artisan_public_id "
        "ON craft_designs (submitted_by_artisan_public_id)"
    )
    return changed


async def init_db() -> None:
    """Register all SQLModel tables and ensure additive schema columns exist."""
    import app.models  # noqa: F401
    from app.migrations.migrate_public_ids import ensure_public_id_columns_sync

    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
        await conn.run_sync(ensure_public_id_columns_sync)
        await conn.run_sync(ensure_artisan_profile_image_column_sync)
        await conn.run_sync(ensure_product_offer_extensions_sync)
        await conn.run_sync(ensure_craft_design_extensions_sync)


async def close_db() -> None:
    """Dispose the shared async database engine."""
    await engine.dispose()
