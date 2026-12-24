"""Startup wait: patient while MySQL is starting, quick on a wrong password."""
import pytest
from sqlalchemy.exc import OperationalError

from app import db


class FakeEngine:
    """Raises the given MySQL error codes in turn, then connects."""

    def __init__(self, *codes):
        self.codes = list(codes)
        self.calls = 0

    def connect(self):
        self.calls += 1
        if self.codes:
            raise OperationalError("SELECT 1", {}, Exception(self.codes.pop(0), "boom"))
        return self

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def execute(self, *_):
        return None


@pytest.fixture
def mysql(monkeypatch):
    monkeypatch.setattr(db, "DATABASE_URL", "mysql+pymysql://u:p@mysql/smallcrm")

    def use(*codes):
        engine = FakeEngine(*codes)
        monkeypatch.setattr(db, "engine", engine)
        return engine
    return use


def test_waits_until_the_database_is_up(mysql):
    engine = mysql(2003, 2003)
    db.wait_for_db(timeout=5, delay=0)
    assert engine.calls == 3


def test_wrong_password_fails_straight_away(mysql):
    engine = mysql(1045, 1045)
    with pytest.raises(RuntimeError, match="refused the login"):
        db.wait_for_db(timeout=5, delay=0)
    assert engine.calls == 1


def test_missing_driver_package_is_not_retried(mysql, monkeypatch):
    engine = mysql()

    def connect():
        engine.calls += 1
        raise RuntimeError("'cryptography' package is required")
    monkeypatch.setattr(engine, "connect", connect)
    with pytest.raises(RuntimeError, match="cryptography"):
        db.wait_for_db(timeout=5, delay=0)
    assert engine.calls == 1


def test_mysql_8_login_package_is_installed():
    """PyMySQL needs it for caching_sha2_password, the MySQL 8 default.
    SQLite tests never touch it, so check it is there."""
    pytest.importorskip("pymysql")
    from pymysql import _auth
    assert _auth._have_cryptography


def test_gives_up_after_the_configured_wait(mysql, monkeypatch):
    monkeypatch.setenv("DB_WAIT_SECONDS", "0")
    mysql(2003, 2003)
    with pytest.raises(RuntimeError, match="not reachable"):
        db.wait_for_db(delay=0)
