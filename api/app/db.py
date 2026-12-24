"""Database setup.

Production database is MySQL 8:
    DATABASE_URL=mysql+pymysql://user:password@host:3306/smallcrm

If DATABASE_URL is unset, falls back to a local SQLite file — only for
quick local development and tests, not production.
"""
import os
import time

from sqlalchemy import create_engine, text
from sqlalchemy.exc import DBAPIError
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


# MySQL error codes that waiting cannot fix: wrong user or password (1045),
# no rights on the database (1044), database does not exist (1049).
_DB_SETUP_ERRORS = {1044, 1045, 1049}


def wait_for_db(timeout: float = None, delay: float = 2.0):
    """Wait for the database to accept connections (Docker MySQL startup).

    Waits up to DB_WAIT_SECONDS (default 60). Docker Compose sets it much
    higher, because MySQL creates its database on the first start and that
    takes minutes on a slow disk. Anything waiting cannot fix, such as wrong
    credentials or a missing driver package, fails straight away.
    No-op fast path for SQLite."""
    if DATABASE_URL.startswith("sqlite"):
        return
    if timeout is None:
        timeout = float(os.environ.get("DB_WAIT_SECONDS") or 60)
    start = time.monotonic()
    last_note = None
    while True:
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return
        except DBAPIError as exc:  # maybe just not up yet
            args = getattr(getattr(exc, "orig", None), "args", None) or (None,)
            if args[0] in _DB_SETUP_ERRORS:
                raise RuntimeError(
                    f"The database refused the login: {args}. Check the user, password "
                    "and database name. With Docker, MySQL keeps the MYSQL_* values "
                    "from its first start; see the README troubleshooting section."
                ) from exc
            waited = time.monotonic() - start
            if waited >= timeout:
                raise RuntimeError(
                    f"Database not reachable after {int(waited)} seconds: {exc}") from exc
            if last_note is None or waited - last_note >= 15:
                last_note = waited
                print(f"[db] waiting for the database to start ({int(waited)}s so far): {exc.orig}",
                      flush=True)
            time.sleep(delay)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
