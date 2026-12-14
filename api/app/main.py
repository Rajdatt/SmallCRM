"""SmallCRM API — a dead-simple CRM for teams of 3 to 25."""
import csv
import hashlib
import io
import os
import re
import secrets
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, File, HTTPException, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from . import mailer
from .auth import current_user, hash_password, make_token, verify_password
from .db import Base, engine, get_db, wait_for_db
from .models import (Activity, Contact, Deal, Feedback, Invite, Invoice, InvoiceItem,
                     PasswordResetToken, Task, User, Workspace, utcnow)

wait_for_db()
Base.metadata.create_all(bind=engine)

app = FastAPI(title="SmallCRM API")
origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(",")]
app.add_middleware(
    CORSMiddleware, allow_origins=origins, allow_credentials=True,
    allow_methods=["*"], allow_headers=["*"],
)

STAGES = ["new", "talking", "quote_sent", "won", "lost"]
MAX_MEMBERS = 25  # built for teams of 3–25, still dead-simple

# Company logo uploads: files on disk, filename only in the DB.
# Default: api/data/uploads (relative to the api/ folder). In Docker,
# UPLOAD_DIR points into the data volume so logos survive rebuilds.
UPLOAD_DIR = Path(os.environ.get(
    "UPLOAD_DIR", Path(__file__).resolve().parent.parent / "data" / "uploads"))
MAX_LOGO_BYTES = 2 * 1024 * 1024  # 2 MB
LOGO_TYPES = {  # content-type -> file extension
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
    "image/svg+xml": ".svg",
}
LOGO_MEDIA_TYPES = {v: k for k, v in LOGO_TYPES.items()}


def logo_url(ws: Workspace):
    return f"/uploads/{ws.logo_filename}" if ws and ws.logo_filename else None


def workspace_out(ws: Workspace):
    return {
        "id": ws.id, "name": ws.name, "slug": ws.slug,
        "address": ws.address or "", "phone": ws.phone or "",
        "gstin": ws.gstin or "", "logo_url": logo_url(ws),
    }


def require_manager(user: User):
    if user.role not in ("owner", "admin"):
        raise HTTPException(403, "Only the owner or an admin can change business settings")


def valid_logo_bytes(content_type: str, data: bytes) -> bool:
    """Sniff the actual bytes so a renamed file can't sneak through."""
    if content_type == "image/png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/jpeg":
        return data.startswith(b"\xff\xd8\xff")
    if content_type == "image/webp":
        return len(data) > 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    if content_type == "image/svg+xml":
        head = data[:1024].decode("utf-8", errors="ignore").lower()
        return "<svg" in head
    return False


# ---------- helpers ----------
def slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "business"
    return f"{slug}-{secrets.token_hex(3)}"


def ws_contact(db, user, contact_id):
    c = db.query(Contact).filter_by(id=contact_id, workspace_id=user.workspace_id).first()
    if not c:
        raise HTTPException(404, "Contact not found")
    return c


def assignee_name(db, assignee_id):
    if not assignee_id:
        return ""
    u = db.query(User).get(assignee_id)
    return u.name if u else ""


def contact_out(db, c: Contact):
    return {k: getattr(c, k) for k in
            ("id", "name", "phone", "email", "company", "tags", "source", "notes")} | {
        "assignee_id": c.assignee_id, "assignee_name": assignee_name(db, c.assignee_id),
        "created_at": c.created_at.isoformat() if c.created_at else None}


def deal_out(db, d: Deal):
    contact = db.query(Contact).get(d.contact_id) if d.contact_id else None
    return {
        "id": d.id, "title": d.title, "value": d.value, "stage": d.stage,
        "contact_id": d.contact_id, "contact_name": contact.name if contact else "",
        "expected_close": d.expected_close.isoformat() if d.expected_close else None,
        "assignee_id": d.assignee_id, "assignee_name": assignee_name(db, d.assignee_id),
        "created_at": d.created_at.isoformat() if d.created_at else None,
    }


def task_out(db, t: Task):
    contact = db.query(Contact).get(t.contact_id) if t.contact_id else None
    return {
        "id": t.id, "title": t.title, "done": bool(t.done),
        "due_date": t.due_date.isoformat() if t.due_date else None,
        "contact_id": t.contact_id, "contact_name": contact.name if contact else "",
        "deal_id": t.deal_id, "assignee_id": t.assignee_id,
        "assignee_name": assignee_name(db, t.assignee_id),
        "overdue": bool(t.due_date and not t.done and t.due_date < date.today()),
    }


def invoice_out(db, inv: Invoice, with_items=False):
    contact = db.query(Contact).get(inv.contact_id) if inv.contact_id else None
    out = {
        "id": inv.id, "number": inv.number, "status": inv.status,
        "contact_id": inv.contact_id, "contact_name": contact.name if contact else "",
        "contact_phone": contact.phone if contact else "",
        "contact_email": contact.email if contact else "",
        "contact_company": contact.company if contact else "",
        "deal_id": inv.deal_id, "gst_percent": inv.gst_percent,
        "subtotal": inv.subtotal, "gst_amount": inv.gst_amount, "total": inv.total,
        "due_date": inv.due_date.isoformat() if inv.due_date else None,
        "notes": inv.notes,
        "created_at": inv.created_at.isoformat() if inv.created_at else None,
    }
    if with_items:
        out["items"] = [
            {"id": i.id, "description": i.description, "qty": i.qty, "rate": i.rate,
             "amount": round(i.qty * i.rate, 2)} for i in inv.items
        ]
        ws = db.query(Workspace).get(inv.workspace_id)
        out["workspace_name"] = ws.name if ws else ""
        out["workspace_address"] = (ws.address or "") if ws else ""
        out["workspace_phone"] = (ws.phone or "") if ws else ""
        out["workspace_gstin"] = (ws.gstin or "") if ws else ""
        out["workspace_logo_url"] = logo_url(ws)
    return out


def feedback_out(f: Feedback):
    return {"id": f.id, "rating": f.rating, "comment": f.comment, "name": f.name,
            "phone": f.phone, "created_at": f.created_at.isoformat() if f.created_at else None}


def auth_out(db, user: User):
    ws = db.query(Workspace).get(user.workspace_id)
    return {
        "token": make_token(user),
        "user": {"id": user.id, "name": user.name, "email": user.email, "role": user.role},
        "workspace": workspace_out(ws),
    }


# ---------- schemas ----------
class SignupIn(BaseModel):
    name: str
    email: str
    password: str
    business_name: Optional[str] = None


class LoginIn(BaseModel):
    email: str
    password: str


class ForgotPasswordIn(BaseModel):
    email: str


class ResetPasswordIn(BaseModel):
    token: str
    new_password: str


class WorkspaceIn(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    gstin: Optional[str] = None


class MemberIn(BaseModel):
    email: str
    role: str = "member"  # admin | member


class RoleIn(BaseModel):
    role: str


class ContactIn(BaseModel):
    name: str
    phone: str = ""
    email: str = ""
    company: str = ""
    tags: str = ""
    source: str = ""
    notes: str = ""
    assignee_id: Optional[int] = None


class ActivityIn(BaseModel):
    kind: str = "note"
    body: str


class DealIn(BaseModel):
    title: str
    contact_id: Optional[int] = None
    value: float = 0
    stage: str = "new"
    expected_close: Optional[date] = None
    assignee_id: Optional[int] = None


class StageIn(BaseModel):
    stage: str


class TaskIn(BaseModel):
    title: str
    due_date: Optional[date] = None
    contact_id: Optional[int] = None
    deal_id: Optional[int] = None
    done: bool = False
    assignee_id: Optional[int] = None


class InvoiceItemIn(BaseModel):
    description: str
    qty: float = 1
    rate: float = 0


class InvoiceIn(BaseModel):
    contact_id: Optional[int] = None
    deal_id: Optional[int] = None
    items: list[InvoiceItemIn]
    gst_percent: float = 18
    due_date: Optional[date] = None
    notes: str = ""


class InvoiceStatusIn(BaseModel):
    status: str


class FeedbackIn(BaseModel):
    rating: str  # happy | okay | sad
    comment: str = ""
    name: str = ""
    phone: str = ""


# ---------- auth & workspace ----------
@app.get("/health")
def health():
    return {"ok": True, "app": "SmallCRM"}


@app.post("/auth/signup")
def signup(body: SignupIn, db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    if len(body.password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters")
    if db.query(User).filter_by(email=email).first():
        raise HTTPException(400, "This email already has an account. Please log in.")
    invite = db.query(Invite).filter_by(email=email).first()
    if invite:
        workspace_id, role = invite.workspace_id, invite.role or "member"
        db.delete(invite)
    else:
        business = (body.business_name or f"{body.name}'s Business").strip()
        ws = Workspace(name=business, slug=slugify(business))
        db.add(ws)
        db.flush()
        workspace_id, role = ws.id, "owner"
    user = User(name=body.name.strip(), email=email,
                password_hash=hash_password(body.password),
                role=role, workspace_id=workspace_id)
    db.add(user)
    db.commit()
    db.refresh(user)
    ws = db.query(Workspace).get(workspace_id)
    mailer.send_welcome_email(email, user.name, ws.name if ws else "your workspace")
    return auth_out(db, user)


@app.post("/auth/login")
def login(body: LoginIn, db: Session = Depends(get_db)):
    user = db.query(User).filter_by(email=body.email.strip().lower()).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "Wrong email or password")
    return auth_out(db, user)


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


@app.post("/auth/forgot-password")
def forgot_password(body: ForgotPasswordIn, db: Session = Depends(get_db)):
    # Always the same response — never reveal whether an account exists,
    # and never return the token/link in the API response.
    user = db.query(User).filter_by(email=body.email.strip().lower()).first()
    if user:
        # Invalidate any earlier outstanding tokens for this user.
        db.query(PasswordResetToken).filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
        ).update({"used_at": utcnow()})
        token = secrets.token_urlsafe(32)
        db.add(PasswordResetToken(
            user_id=user.id, token_hash=_token_hash(token),
            expires_at=utcnow() + timedelta(hours=1)))
        db.commit()
        mailer.send_password_reset_email(user.email, user.name, token)
    return {"ok": True,
            "message": "If an account exists for that email, a password reset link is on its way."}


@app.post("/auth/reset-password")
def reset_password(body: ResetPasswordIn, db: Session = Depends(get_db)):
    if len(body.new_password) < 6:
        raise HTTPException(400, "Password must be at least 6 characters")
    row = db.query(PasswordResetToken).filter_by(
        token_hash=_token_hash(body.token.strip())).first()
    if not row or row.used_at is not None or row.expires_at < utcnow():
        raise HTTPException(400, "This reset link is invalid or has expired. Please request a new one.")
    user = db.query(User).get(row.user_id)
    if not user:
        raise HTTPException(400, "This reset link is invalid or has expired. Please request a new one.")
    user.password_hash = hash_password(body.new_password)
    row.used_at = utcnow()
    # Kill every other outstanding token for this user.
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.used_at.is_(None),
    ).update({"used_at": utcnow()})
    db.commit()
    return {"ok": True, "message": "Password changed. Please log in with your new password."}


@app.get("/me")
def me(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return auth_out(db, user) | {"token": None}


@app.get("/workspace")
def get_workspace(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return workspace_out(db.query(Workspace).get(user.workspace_id))


@app.patch("/workspace")
def update_workspace(body: WorkspaceIn, user: User = Depends(current_user),
                     db: Session = Depends(get_db)):
    require_manager(user)
    ws = db.query(Workspace).get(user.workspace_id)
    if body.name is not None and body.name.strip():
        ws.name = body.name.strip()
    if body.address is not None:
        ws.address = body.address.strip()
    if body.phone is not None:
        ws.phone = body.phone.strip()
    if body.gstin is not None:
        ws.gstin = body.gstin.strip().upper()
    db.commit()
    return workspace_out(ws)


@app.post("/workspace/logo")
async def upload_logo(file: UploadFile = File(...), user: User = Depends(current_user),
                      db: Session = Depends(get_db)):
    require_manager(user)
    content_type = (file.content_type or "").lower()
    if content_type not in LOGO_TYPES:
        raise HTTPException(400, "Logo must be a PNG, JPG, WebP or SVG image")
    data = await file.read(MAX_LOGO_BYTES + 1)
    if len(data) > MAX_LOGO_BYTES:
        raise HTTPException(400, "Logo is too large — please use an image under 2 MB")
    if not data or not valid_logo_bytes(content_type, data):
        raise HTTPException(400, "That file does not look like a valid image")
    ws = db.query(Workspace).get(user.workspace_id)
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"ws{ws.id}-{secrets.token_hex(8)}{LOGO_TYPES[content_type]}"
    (UPLOAD_DIR / filename).write_bytes(data)
    if ws.logo_filename:  # replacing — drop the old file
        (UPLOAD_DIR / ws.logo_filename).unlink(missing_ok=True)
    ws.logo_filename = filename
    db.commit()
    return workspace_out(ws)


@app.delete("/workspace/logo")
def remove_logo(user: User = Depends(current_user), db: Session = Depends(get_db)):
    require_manager(user)
    ws = db.query(Workspace).get(user.workspace_id)
    if ws.logo_filename:
        (UPLOAD_DIR / ws.logo_filename).unlink(missing_ok=True)
        ws.logo_filename = None
        db.commit()
    return workspace_out(ws)


@app.get("/uploads/{filename}")
def serve_upload(filename: str):
    # Public on purpose: invoice/feedback <img> tags can't send auth headers,
    # and filenames carry a random token. Strict name check blocks traversal.
    if not re.fullmatch(r"ws\d+-[0-9a-f]{16}\.(png|jpg|webp|svg)", filename):
        raise HTTPException(404, "Not found")
    path = UPLOAD_DIR / filename
    if not path.is_file():
        raise HTTPException(404, "Not found")
    return FileResponse(
        path, media_type=LOGO_MEDIA_TYPES[path.suffix],
        headers={"X-Content-Type-Options": "nosniff",
                 "Content-Security-Policy": "sandbox",
                 "Cache-Control": "public, max-age=86400"},
    )


@app.get("/workspace/members")
def members(user: User = Depends(current_user), db: Session = Depends(get_db)):
    users = db.query(User).filter_by(workspace_id=user.workspace_id).all()
    invites = db.query(Invite).filter_by(workspace_id=user.workspace_id).all()
    return {
        "members": [{"id": u.id, "name": u.name, "email": u.email, "role": u.role} for u in users],
        "invited": [{"id": i.id, "email": i.email, "role": i.role} for i in invites],
        "max_members": MAX_MEMBERS,
    }


@app.post("/workspace/members")
def add_member(body: MemberIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.role not in ("owner", "admin"):
        raise HTTPException(403, "Only the owner or an admin can add members")
    if body.role not in ("admin", "member"):
        raise HTTPException(400, "Role must be admin or member")
    email = body.email.strip().lower()
    count = db.query(User).filter_by(workspace_id=user.workspace_id).count() + \
        db.query(Invite).filter_by(workspace_id=user.workspace_id).count()
    if count >= MAX_MEMBERS:
        raise HTTPException(400, "Workspace is full (25 people max)")
    if db.query(User).filter_by(email=email).first():
        raise HTTPException(400, "This email already has an account")
    if db.query(Invite).filter_by(email=email).first():
        raise HTTPException(400, "This email is already invited")
    db.add(Invite(email=email, role=body.role, workspace_id=user.workspace_id))
    db.commit()
    ws = db.query(Workspace).get(user.workspace_id)
    mailer.send_invite_email(email, ws.name if ws else "your workspace", user.name)
    return {"ok": True, "message": f"Invite email sent to {email} — they sign up with that email and join your workspace."}


@app.delete("/workspace/members/{member_id}")
def remove_member(member_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.role not in ("owner", "admin"):
        raise HTTPException(403, "Only the owner or an admin can remove members")
    target = db.query(User).filter_by(id=member_id, workspace_id=user.workspace_id).first()
    if not target:
        raise HTTPException(404, "Member not found")
    if target.role == "owner":
        raise HTTPException(400, "The owner cannot be removed")
    if target.id == user.id:
        raise HTTPException(400, "You cannot remove yourself")
    db.delete(target)
    db.commit()
    return {"ok": True}


@app.patch("/workspace/members/{member_id}/role")
def change_role(member_id: int, body: RoleIn, user: User = Depends(current_user),
                db: Session = Depends(get_db)):
    if user.role not in ("owner", "admin"):
        raise HTTPException(403, "Only the owner or an admin can change roles")
    if body.role not in ("admin", "member"):
        raise HTTPException(400, "Role must be admin or member")
    target = db.query(User).filter_by(id=member_id, workspace_id=user.workspace_id).first()
    if not target:
        raise HTTPException(404, "Member not found")
    if target.role == "owner":
        raise HTTPException(400, "The owner's role cannot be changed")
    target.role = body.role
    db.commit()
    return {"id": target.id, "name": target.name, "email": target.email, "role": target.role}


# ---------- contacts ----------
@app.get("/contacts")
def list_contacts(q: str = "", assignee_id: Optional[int] = None, mine: bool = False,
                  user: User = Depends(current_user), db: Session = Depends(get_db)):
    query = db.query(Contact).filter_by(workspace_id=user.workspace_id)
    if mine:
        query = query.filter_by(assignee_id=user.id)
    elif assignee_id:
        query = query.filter_by(assignee_id=assignee_id)
    if q:
        like = f"%{q}%"
        query = query.filter(or_(Contact.name.ilike(like), Contact.phone.ilike(like),
                                 Contact.company.ilike(like), Contact.email.ilike(like)))
    return [contact_out(db, c) for c in query.order_by(Contact.created_at.desc()).all()]


@app.post("/contacts")
def create_contact(body: ContactIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    c = Contact(workspace_id=user.workspace_id, **body.model_dump())
    db.add(c)
    db.commit()
    db.refresh(c)
    return contact_out(db, c)


@app.get("/contacts/{contact_id}")
def get_contact(contact_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    c = ws_contact(db, user, contact_id)
    acts = db.query(Activity).filter_by(contact_id=c.id).order_by(Activity.created_at.desc()).all()
    deals = db.query(Deal).filter_by(contact_id=c.id, workspace_id=user.workspace_id).all()
    return contact_out(db, c) | {
        "activities": [{"id": a.id, "kind": a.kind, "body": a.body, "created_by": a.created_by,
                        "created_at": a.created_at.isoformat()} for a in acts],
        "deals": [deal_out(db, d) for d in deals],
    }


@app.patch("/contacts/{contact_id}")
def update_contact(contact_id: int, body: ContactIn, user: User = Depends(current_user),
                   db: Session = Depends(get_db)):
    c = ws_contact(db, user, contact_id)
    for k, v in body.model_dump().items():
        setattr(c, k, v)
    db.commit()
    return contact_out(db, c)


@app.delete("/contacts/{contact_id}")
def delete_contact(contact_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    c = ws_contact(db, user, contact_id)
    db.query(Activity).filter_by(contact_id=c.id).delete()
    db.delete(c)
    db.commit()
    return {"ok": True}


@app.post("/contacts/{contact_id}/activities")
def add_activity(contact_id: int, body: ActivityIn, user: User = Depends(current_user),
                 db: Session = Depends(get_db)):
    c = ws_contact(db, user, contact_id)
    a = Activity(workspace_id=user.workspace_id, contact_id=c.id,
                 kind=body.kind if body.kind in ("note", "call") else "note",
                 body=body.body.strip(), created_by=user.name, created_by_id=user.id)
    db.add(a)
    db.commit()
    db.refresh(a)
    return {"id": a.id, "kind": a.kind, "body": a.body, "created_by": a.created_by,
            "created_at": a.created_at.isoformat()}


# ---------- deals ----------
@app.get("/deals")
def list_deals(assignee_id: Optional[int] = None, mine: bool = False,
               user: User = Depends(current_user), db: Session = Depends(get_db)):
    query = db.query(Deal).filter_by(workspace_id=user.workspace_id)
    if mine:
        query = query.filter_by(assignee_id=user.id)
    elif assignee_id:
        query = query.filter_by(assignee_id=assignee_id)
    deals = query.order_by(Deal.created_at.desc()).all()
    totals = {s: round(sum(d.value for d in deals if d.stage == s), 2) for s in STAGES}
    return {"deals": [deal_out(db, d) for d in deals], "totals": totals, "stages": STAGES}


@app.post("/deals")
def create_deal(body: DealIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if body.stage not in STAGES:
        raise HTTPException(400, "Unknown stage")
    d = Deal(workspace_id=user.workspace_id, **body.model_dump())
    if d.stage == "won":
        d.won_at = utcnow()
    db.add(d)
    db.commit()
    db.refresh(d)
    return deal_out(db, d)


@app.patch("/deals/{deal_id}/stage")
def move_deal(deal_id: int, body: StageIn, user: User = Depends(current_user),
              db: Session = Depends(get_db)):
    if body.stage not in STAGES:
        raise HTTPException(400, "Unknown stage")
    d = db.query(Deal).filter_by(id=deal_id, workspace_id=user.workspace_id).first()
    if not d:
        raise HTTPException(404, "Deal not found")
    d.stage = body.stage
    d.won_at = utcnow() if body.stage == "won" else None
    db.commit()
    return deal_out(db, d)


@app.delete("/deals/{deal_id}")
def delete_deal(deal_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    d = db.query(Deal).filter_by(id=deal_id, workspace_id=user.workspace_id).first()
    if not d:
        raise HTTPException(404, "Deal not found")
    db.delete(d)
    db.commit()
    return {"ok": True}


# ---------- tasks ----------
@app.get("/tasks")
def list_tasks(assignee_id: Optional[int] = None, mine: bool = False,
               user: User = Depends(current_user), db: Session = Depends(get_db)):
    query = db.query(Task).filter_by(workspace_id=user.workspace_id)
    if mine:
        query = query.filter_by(assignee_id=user.id)
    elif assignee_id:
        query = query.filter_by(assignee_id=assignee_id)
    tasks = query \
        .order_by(Task.done, Task.due_date.is_(None), Task.due_date).all()
    return [task_out(db, t) for t in tasks]


@app.post("/tasks")
def create_task(body: TaskIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    t = Task(workspace_id=user.workspace_id, **body.model_dump())
    db.add(t)
    db.commit()
    db.refresh(t)
    return task_out(db, t)


@app.patch("/tasks/{task_id}")
def update_task(task_id: int, body: TaskIn, user: User = Depends(current_user),
                db: Session = Depends(get_db)):
    t = db.query(Task).filter_by(id=task_id, workspace_id=user.workspace_id).first()
    if not t:
        raise HTTPException(404, "Task not found")
    for k, v in body.model_dump().items():
        setattr(t, k, v)
    db.commit()
    return task_out(db, t)


@app.delete("/tasks/{task_id}")
def delete_task(task_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    t = db.query(Task).filter_by(id=task_id, workspace_id=user.workspace_id).first()
    if not t:
        raise HTTPException(404, "Task not found")
    db.delete(t)
    db.commit()
    return {"ok": True}


# ---------- import / export ----------
HEADER_ALIASES = {
    "name": ["name", "full name", "customer", "customer name", "contact", "contact name"],
    "phone": ["phone", "mobile", "mobile number", "phone number", "whatsapp", "contact number", "number"],
    "email": ["email", "e-mail", "email address"],
    "company": ["company", "business", "organisation", "organization", "firm", "shop"],
    "tags": ["tags", "tag", "label", "labels"],
    "source": ["source", "lead source"],
    "notes": ["notes", "note", "remarks", "comment"],
}


@app.post("/import/contacts")
async def import_contacts(file: UploadFile = File(...), user: User = Depends(current_user),
                          db: Session = Depends(get_db)):
    raw = (await file.read()).decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(raw))
    if not reader.fieldnames:
        raise HTTPException(400, "That file looks empty")
    mapping = {}
    for header in reader.fieldnames:
        key = (header or "").strip().lower()
        for field, aliases in HEADER_ALIASES.items():
            if key in aliases and field not in mapping.values():
                mapping[header] = field
    if "name" not in mapping.values():
        raise HTTPException(400, "No name column found. Your sheet needs at least a Name column.")
    imported, skipped = 0, 0
    for row in reader:
        data = {field: (row.get(header) or "").strip() for header, field in mapping.items()}
        if not data.get("name"):
            skipped += 1
            continue
        db.add(Contact(workspace_id=user.workspace_id,
                       **{k: data.get(k, "") for k in HEADER_ALIASES}))
        imported += 1
    db.commit()
    return {"imported": imported, "skipped": skipped}


def csv_response(rows, filename):
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerows(rows)
    return Response(buf.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@app.get("/export/contacts.csv")
def export_contacts(user: User = Depends(current_user), db: Session = Depends(get_db)):
    contacts = db.query(Contact).filter_by(workspace_id=user.workspace_id).all()
    rows = [["Name", "Phone", "Email", "Company", "Tags", "Source", "Notes"]]
    rows += [[c.name, c.phone, c.email, c.company, c.tags, c.source, c.notes] for c in contacts]
    return csv_response(rows, "contacts.csv")


@app.get("/export/deals.csv")
def export_deals(user: User = Depends(current_user), db: Session = Depends(get_db)):
    deals = db.query(Deal).filter_by(workspace_id=user.workspace_id).all()
    rows = [["Title", "Contact", "Value (INR)", "Stage", "Expected close"]]
    for d in deals:
        contact = db.query(Contact).get(d.contact_id) if d.contact_id else None
        rows.append([d.title, contact.name if contact else "", d.value, d.stage,
                     d.expected_close.isoformat() if d.expected_close else ""])
    return csv_response(rows, "deals.csv")


# ---------- invoices ----------
@app.get("/invoices")
def list_invoices(user: User = Depends(current_user), db: Session = Depends(get_db)):
    invoices = db.query(Invoice).filter_by(workspace_id=user.workspace_id) \
        .order_by(Invoice.created_at.desc()).all()
    return [invoice_out(db, i) for i in invoices]


@app.post("/invoices")
def create_invoice(body: InvoiceIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if not body.items:
        raise HTTPException(400, "Add at least one item")
    subtotal = round(sum(i.qty * i.rate for i in body.items), 2)
    gst_amount = round(subtotal * body.gst_percent / 100, 2)
    count = db.query(Invoice).filter_by(workspace_id=user.workspace_id).count()
    inv = Invoice(
        workspace_id=user.workspace_id, contact_id=body.contact_id, deal_id=body.deal_id,
        number=f"INV-{count + 1:04d}", gst_percent=body.gst_percent,
        subtotal=subtotal, gst_amount=gst_amount, total=round(subtotal + gst_amount, 2),
        due_date=body.due_date, notes=body.notes,
    )
    inv.items = [InvoiceItem(description=i.description, qty=i.qty, rate=i.rate) for i in body.items]
    db.add(inv)
    db.commit()
    db.refresh(inv)
    return invoice_out(db, inv, with_items=True)


@app.get("/invoices/{invoice_id}")
def get_invoice(invoice_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    inv = db.query(Invoice).filter_by(id=invoice_id, workspace_id=user.workspace_id).first()
    if not inv:
        raise HTTPException(404, "Invoice not found")
    return invoice_out(db, inv, with_items=True)


@app.patch("/invoices/{invoice_id}/status")
def invoice_status(invoice_id: int, body: InvoiceStatusIn, user: User = Depends(current_user),
                   db: Session = Depends(get_db)):
    if body.status not in ("unpaid", "paid"):
        raise HTTPException(400, "Status must be unpaid or paid")
    inv = db.query(Invoice).filter_by(id=invoice_id, workspace_id=user.workspace_id).first()
    if not inv:
        raise HTTPException(404, "Invoice not found")
    inv.status = body.status
    db.commit()
    return invoice_out(db, inv, with_items=True)


# ---------- feedback ----------
@app.get("/public/feedback/{slug}")
def public_feedback_info(slug: str, db: Session = Depends(get_db)):
    ws = db.query(Workspace).filter_by(slug=slug).first()
    if not ws:
        raise HTTPException(404, "This feedback link does not exist")
    return {"business_name": ws.name, "logo_url": logo_url(ws)}


@app.post("/public/feedback/{slug}")
def submit_feedback(slug: str, body: FeedbackIn, db: Session = Depends(get_db)):
    ws = db.query(Workspace).filter_by(slug=slug).first()
    if not ws:
        raise HTTPException(404, "This feedback link does not exist")
    if body.rating not in ("happy", "okay", "sad"):
        raise HTTPException(400, "Please pick a rating")
    f = Feedback(workspace_id=ws.id, rating=body.rating, comment=body.comment.strip(),
                 name=body.name.strip(), phone=body.phone.strip())
    db.add(f)
    db.commit()
    return {"ok": True, "message": "Thank you for your feedback!"}


@app.get("/feedback")
def list_feedback(user: User = Depends(current_user), db: Session = Depends(get_db)):
    items = db.query(Feedback).filter_by(workspace_id=user.workspace_id) \
        .order_by(Feedback.created_at.desc()).all()
    counts = {r: sum(1 for f in items if f.rating == r) for r in ("happy", "okay", "sad")}
    return {"counts": counts, "items": [feedback_out(f) for f in items]}


# ---------- dashboard ----------
@app.get("/dashboard")
def dashboard(user: User = Depends(current_user), db: Session = Depends(get_db)):
    today = date.today()
    tasks = db.query(Task).filter_by(workspace_id=user.workspace_id, done=False).all()
    today_tasks = [t for t in tasks if t.due_date and t.due_date <= today]
    overdue = [t for t in tasks if t.due_date and t.due_date < today]
    deals = db.query(Deal).filter_by(workspace_id=user.workspace_id).all()
    pipeline_value = round(sum(d.value for d in deals if d.stage in ("new", "talking", "quote_sent")), 2)
    won_this_month = round(sum(
        d.value for d in deals
        if d.stage == "won" and d.won_at and d.won_at.year == today.year and d.won_at.month == today.month
    ), 2)
    unpaid_total = db.query(func.coalesce(func.sum(Invoice.total), 0)) \
        .filter_by(workspace_id=user.workspace_id, status="unpaid").scalar()
    recent_feedback = db.query(Feedback).filter_by(workspace_id=user.workspace_id) \
        .order_by(Feedback.created_at.desc()).limit(5).all()
    my_tasks = [t for t in today_tasks if t.assignee_id == user.id]
    members = db.query(User).filter_by(workspace_id=user.workspace_id).all()
    team_summary = [{
        "id": m.id, "name": m.name, "role": m.role,
        "open_deals": sum(1 for d in deals if d.assignee_id == m.id
                          and d.stage in ("new", "talking", "quote_sent")),
        "open_deal_value": round(sum(d.value for d in deals if d.assignee_id == m.id
                                     and d.stage in ("new", "talking", "quote_sent")), 2),
        "open_tasks": sum(1 for t in tasks if t.assignee_id == m.id),
    } for m in members]
    return {
        "today_tasks": [task_out(db, t) for t in sorted(today_tasks, key=lambda t: t.due_date)],
        "my_tasks": [task_out(db, t) for t in sorted(my_tasks, key=lambda t: t.due_date)],
        "team_summary": team_summary,
        "overdue_count": len(overdue),
        "pipeline_value": pipeline_value,
        "pipeline_totals": {s: round(sum(d.value for d in deals if d.stage == s), 2) for s in STAGES},
        "won_this_month": won_this_month,
        "unpaid_invoice_total": round(float(unpaid_total), 2),
        "contacts_count": db.query(Contact).filter_by(workspace_id=user.workspace_id).count(),
        "recent_feedback": [feedback_out(f) for f in recent_feedback],
    }
