"""Email sending via SMTP (stdlib only).

Configure with env vars: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD,
SMTP_FROM, APP_URL. If SMTP_HOST is not set, emails are logged to the
server console (and kept in OUTBOX) instead of sent — local dev works
with zero setup, and tests can capture mail without an SMTP server.
"""
import os
import smtplib
import sys
from email.message import EmailMessage

# Captured mail in console mode (dev/tests). Each item:
# {"to": ..., "subject": ..., "text": ..., "html": ...}
OUTBOX = []


def app_url() -> str:
    return os.environ.get("APP_URL", "http://localhost:3000").rstrip("/")


def _html_wrap(title: str, body_html: str) -> str:
    return f"""<div style="font-family:system-ui,sans-serif;max-width:520px;margin:auto;padding:24px;color:#1e293b">
  <p style="font-weight:900;font-size:20px;color:#6d28d9">SmallCRM</p>
  <h2 style="margin:8px 0">{title}</h2>
  {body_html}
  <p style="margin-top:24px;font-size:12px;color:#94a3b8">
    SmallCRM — the simple CRM for teams of 3 to 25.</p>
</div>"""


def _log(line: str):
    """Print to the server console without ever raising. A console that
    cannot show emoji (Windows cp1252, redirected output) must not turn a
    signup into a 500."""
    try:
        print(line)
    except UnicodeEncodeError:
        enc = getattr(sys.stdout, "encoding", None) or "ascii"
        print(line.encode(enc, errors="replace").decode(enc))


def send_email(to: str, subject: str, text: str, html: str = None) -> bool:
    """Send one email. Returns True if handed to SMTP, False in console mode
    or on failure (failures are logged, never raised into the request)."""
    host = os.environ.get("SMTP_HOST", "").strip()
    if not host:
        OUTBOX.append({"to": to, "subject": subject, "text": text, "html": html})
        _log(f"[email:console] To: {to} | Subject: {subject}\n{text}\n---")
        return False
    port = int(os.environ.get("SMTP_PORT", "587"))
    user = os.environ.get("SMTP_USER", "").strip()
    password = os.environ.get("SMTP_PASSWORD", "")
    sender = os.environ.get("SMTP_FROM", "").strip() or user or "no-reply@smallcrm.local"
    msg = EmailMessage()
    msg["From"] = sender
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(text)
    if html:
        msg.add_alternative(html, subtype="html")
    try:
        with smtplib.SMTP(host, port, timeout=20) as smtp:
            if port == 587:
                smtp.starttls()
            if user:
                smtp.login(user, password)
            smtp.send_message(msg)
        return True
    except Exception as exc:  # log and carry on — mail must not break the app
        _log(f"[email:error] To: {to} | Subject: {subject} | {exc}")
        return False


def send_welcome_email(to: str, name: str, workspace_name: str):
    subject = f"Welcome to SmallCRM, {name} 👋"
    text = (f"Hi {name},\n\n"
            f"Your workspace \"{workspace_name}\" is ready on SmallCRM — "
            f"the simple CRM for teams of 3 to 25.\n\n"
            f"Open your dashboard: {app_url()}/dashboard\n\n"
            f"Add your first contact, move a deal, and you're running.\n\n"
            f"— Team SmallCRM")
    html = _html_wrap("Welcome to SmallCRM 👋",
                      f"<p>Hi {name},</p><p>Your workspace <b>{workspace_name}</b> is ready.</p>"
                      f"<p><a href=\"{app_url()}/dashboard\">Open your dashboard</a></p>")
    return send_email(to, subject, text, html)


def send_invite_email(to: str, workspace_name: str, inviter_name: str):
    link = f"{app_url()}/signup"
    subject = f"{inviter_name} invited you to {workspace_name} on SmallCRM"
    text = (f"Hi,\n\n"
            f"{inviter_name} has invited you to join \"{workspace_name}\" on SmallCRM — "
            f"the simple CRM for teams of 3 to 25.\n\n"
            f"Sign up with this email address ({to}) and you'll join the workspace "
            f"automatically:\n{link}\n\n"
            f"— Team SmallCRM")
    html = _html_wrap(f"Join {workspace_name} on SmallCRM",
                      f"<p>{inviter_name} has invited you to join <b>{workspace_name}</b>.</p>"
                      f"<p>Sign up with this email address ({to}) and you'll join automatically:</p>"
                      f"<p><a href=\"{link}\">{link}</a></p>")
    return send_email(to, subject, text, html)


def send_password_reset_email(to: str, name: str, token: str):
    link = f"{app_url()}/reset-password?token={token}"
    subject = "Reset your SmallCRM password"
    text = (f"Hi {name},\n\n"
            f"Someone asked to reset the password for your SmallCRM account. "
            f"If that was you, open this link within 1 hour:\n\n{link}\n\n"
            f"If it wasn't you, ignore this email — your password stays the same.\n\n"
            f"— Team SmallCRM")
    html = _html_wrap("Reset your password",
                      f"<p>Hi {name},</p><p>Open this link within 1 hour to set a new password:</p>"
                      f"<p><a href=\"{link}\">{link}</a></p>"
                      f"<p>If it wasn't you, ignore this email.</p>")
    return send_email(to, subject, text, html)
