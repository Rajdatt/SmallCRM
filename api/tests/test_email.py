"""Email sending (console capture) + forgot/reset password."""
import re
from datetime import timedelta

import pytest

from app import mailer
from app.db import SessionLocal
from app.models import PasswordResetToken, User, utcnow


@pytest.fixture(scope="module")
def mail_user(client):
    mailer.OUTBOX.clear()
    r = client.post("/auth/signup", json={
        "name": "Meera", "email": "meera@mail.example.com", "password": "oldpass1",
        "business_name": "Meera Stores",
    })
    assert r.status_code == 200, r.text
    data = r.json()
    return {"headers": {"Authorization": f"Bearer {data['token']}"}, **data}


def _reset_token_from_outbox(email):
    for mail in reversed(mailer.OUTBOX):
        if mail["to"] == email and "reset-password?token=" in mail["text"]:
            return re.search(r"token=([\w\-]+)", mail["text"]).group(1)
    raise AssertionError("no reset email captured")


def test_welcome_and_invite_emails_captured(client, mail_user):
    welcome = [m for m in mailer.OUTBOX if m["to"] == "meera@mail.example.com"]
    assert welcome and "Welcome to SmallCRM" in welcome[0]["subject"]
    assert "Meera Stores" in welcome[0]["text"]

    mailer.OUTBOX.clear()
    r = client.post("/workspace/members", json={"email": "joiner@mail.example.com"},
                    headers=mail_user["headers"])
    assert r.status_code == 200, r.text
    invites = [m for m in mailer.OUTBOX if m["to"] == "joiner@mail.example.com"]
    assert len(invites) == 1
    assert "Meera Stores" in invites[0]["subject"]
    assert "/signup" in invites[0]["text"]


def test_forgot_password_same_response_either_way(client, mail_user):
    mailer.OUTBOX.clear()
    r_known = client.post("/auth/forgot-password",
                          json={"email": "meera@mail.example.com"})
    r_unknown = client.post("/auth/forgot-password",
                            json={"email": "nobody@mail.example.com"})
    assert r_known.status_code == r_unknown.status_code == 200
    assert r_known.json() == r_unknown.json()  # no account enumeration
    assert "token" not in r_known.text  # token never in API response
    # Only the real account got an email.
    assert [m["to"] for m in mailer.OUTBOX] == ["meera@mail.example.com"]


def test_reset_password_flow_and_single_use(client, mail_user):
    token = _reset_token_from_outbox("meera@mail.example.com")
    r = client.post("/auth/reset-password",
                    json={"token": token, "new_password": "newpass1"})
    assert r.status_code == 200, r.text
    # Old password stops working, new one works.
    r = client.post("/auth/login",
                    json={"email": "meera@mail.example.com", "password": "oldpass1"})
    assert r.status_code == 401
    r = client.post("/auth/login",
                    json={"email": "meera@mail.example.com", "password": "newpass1"})
    assert r.status_code == 200
    # Token is single-use.
    r = client.post("/auth/reset-password",
                    json={"token": token, "new_password": "another1"})
    assert r.status_code == 400


def test_reset_rejects_invalid_and_expired_tokens(client, mail_user):
    r = client.post("/auth/reset-password",
                    json={"token": "not-a-real-token", "new_password": "whatever1"})
    assert r.status_code == 400

    mailer.OUTBOX.clear()
    client.post("/auth/forgot-password", json={"email": "meera@mail.example.com"})
    token = _reset_token_from_outbox("meera@mail.example.com")
    # Force expiry in the DB.
    db = SessionLocal()
    user = db.query(User).filter_by(email="meera@mail.example.com").first()
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.used_at.is_(None),
    ).update({"expires_at": utcnow() - timedelta(minutes=1)})
    db.commit()
    db.close()
    r = client.post("/auth/reset-password",
                    json={"token": token, "new_password": "whatever1"})
    assert r.status_code == 400


def test_console_email_survives_non_utf8_console(monkeypatch):
    """Windows consoles and redirected logs are often cp1252. An emoji in
    the welcome email must not raise into the signup request."""
    import io
    stream = io.TextIOWrapper(io.BytesIO(), encoding="cp1252", errors="strict")
    monkeypatch.setattr("sys.stdout", stream)
    monkeypatch.delenv("SMTP_HOST", raising=False)
    assert mailer.send_email("a@mail.example.com", "Welcome 👋", "Hi") is False
