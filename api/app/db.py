"""Database setup.

Production database is MySQL 8:
    DATABASE_URL=mysql+pymysql://user:password@host:3306/smallcrm

If DATABASE_URL is unset, falls back to a local SQLite file — only for
quick local development and tests, not production.
"""
import os
import time

from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker

DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./smallcrm.db")

if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
else:
    # MySQL: recycle stale connections, verify before use.
    engine = create_engine(
        DATABASE_URL, pool_pre_ping=True, pool_recycle=3600, pool_size=5,
        max_overflow=10,
    )
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base = declarative_base()


def wait_for_db(retries: int = 30, delay: float = 2.0):
    """Wait for the database to accept connections (Docker MySQL startup).
    No-op fast path for SQLite."""
    if DATABASE_URL.startswith("sqlite"):
        return
    last_exc = None
    for attempt in range(1, retries + 1):
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return
        except Exception as exc:  # DB not up yet
            last_exc = exc
            print(f"[db] waiting for database ({attempt}/{retries})…")
            time.sleep(delay)
    raise RuntimeError(f"Database not reachable after {retries} tries: {last_exc}")


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
