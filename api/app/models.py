from datetime import date, datetime, timezone

from sqlalchemy import (Boolean, Column, Date, DateTime, Float, ForeignKey, Index,
                        Integer, String, Text)
from sqlalchemy.orm import relationship

from .db import Base


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class Workspace(Base):
    __tablename__ = "workspaces"
    id = Column(Integer, primary_key=True)
    name = Column(String(160), nullable=False)
    slug = Column(String(80), unique=True, nullable=False, index=True)
    # Business profile / branding (shown on invoices + the feedback page)
    address = Column(Text, default="")
    phone = Column(String(30), default="")
    gstin = Column(String(20), default="")
    logo_filename = Column(String(200), nullable=True)  # file under UPLOAD_DIR
    created_at = Column(DateTime, default=utcnow)


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    name = Column(String(120), nullable=False)
    email = Column(String(200), unique=True, nullable=False, index=True)
    password_hash = Column(String(300), nullable=False)
    role = Column(String(20), default="owner")  # owner | admin | member
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, index=True)
    created_at = Column(DateTime, default=utcnow)
    workspace = relationship("Workspace")


class PasswordResetToken(Base):
    """Single-use, 1-hour password reset token. Only the hash is stored."""
    __tablename__ = "password_reset_tokens"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    token_hash = Column(String(64), unique=True, nullable=False, index=True)
    expires_at = Column(DateTime, nullable=False)
    used_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=utcnow)


class Invite(Base):
    """An email the owner added. When that email signs up, they join this workspace."""
    __tablename__ = "invites"
    __table_args__ = (Index("ix_invites_workspace_email", "workspace_id", "email"),)
    id = Column(Integer, primary_key=True)
    email = Column(String(200), nullable=False, index=True)
    role = Column(String(20), default="member")  # role they get on signup
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, index=True)
    created_at = Column(DateTime, default=utcnow)


class Contact(Base):
    __tablename__ = "contacts"
    __table_args__ = (
        Index("ix_contacts_workspace_name", "workspace_id", "name"),
        Index("ix_contacts_workspace_phone", "workspace_id", "phone"),
    )
    id = Column(Integer, primary_key=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, index=True)
    name = Column(String(160), nullable=False)
    phone = Column(String(30), default="")
    email = Column(String(200), default="")
    company = Column(String(160), default="")
    tags = Column(String(300), default="")
    source = Column(String(80), default="")
    notes = Column(Text, default="")
    assignee_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    created_at = Column(DateTime, default=utcnow)


class Activity(Base):
    __tablename__ = "activities"
    __table_args__ = (Index("ix_activities_contact_created", "contact_id", "created_at"),)
    id = Column(Integer, primary_key=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, index=True)
    contact_id = Column(Integer, ForeignKey("contacts.id"), nullable=False, index=True)
    kind = Column(String(30), default="note")  # note | call
    body = Column(Text, nullable=False)
    created_by = Column(String(120), default="")
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    created_at = Column(DateTime, default=utcnow)


class Deal(Base):
    __tablename__ = "deals"
    __table_args__ = (
        Index("ix_deals_workspace_stage", "workspace_id", "stage"),
        Index("ix_deals_workspace_assignee", "workspace_id", "assignee_id"),
    )
    id = Column(Integer, primary_key=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, index=True)
    contact_id = Column(Integer, ForeignKey("contacts.id"), nullable=True, index=True)
    title = Column(String(200), nullable=False)
    value = Column(Float, default=0)
    stage = Column(String(30), default="new")  # new | talking | quote_sent | won | lost
    expected_close = Column(Date, nullable=True)
    won_at = Column(DateTime, nullable=True)
    assignee_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)


class Task(Base):
    __tablename__ = "tasks"
    __table_args__ = (
        Index("ix_tasks_workspace_assignee_due", "workspace_id", "assignee_id", "due_date"),
        Index("ix_tasks_workspace_done_due", "workspace_id", "done", "due_date"),
    )
    id = Column(Integer, primary_key=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, index=True)
    title = Column(String(240), nullable=False)
    due_date = Column(Date, nullable=True)
    contact_id = Column(Integer, ForeignKey("contacts.id"), nullable=True, index=True)
    deal_id = Column(Integer, ForeignKey("deals.id"), nullable=True, index=True)
    done = Column(Boolean, default=False)
    assignee_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    created_at = Column(DateTime, default=utcnow)


class Invoice(Base):
    __tablename__ = "invoices"
    __table_args__ = (Index("ix_invoices_workspace_status", "workspace_id", "status"),)
    id = Column(Integer, primary_key=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, index=True)
    contact_id = Column(Integer, ForeignKey("contacts.id"), nullable=True, index=True)
    deal_id = Column(Integer, ForeignKey("deals.id"), nullable=True, index=True)
    number = Column(String(30), nullable=False)
    status = Column(String(20), default="unpaid")  # unpaid | paid
    gst_percent = Column(Float, default=18)
    subtotal = Column(Float, default=0)
    gst_amount = Column(Float, default=0)
    total = Column(Float, default=0)
    due_date = Column(Date, nullable=True)
    notes = Column(Text, default="")
    created_at = Column(DateTime, default=utcnow)
    items = relationship("InvoiceItem", cascade="all, delete-orphan", backref="invoice")


class InvoiceItem(Base):
    __tablename__ = "invoice_items"
    id = Column(Integer, primary_key=True)
    invoice_id = Column(Integer, ForeignKey("invoices.id"), nullable=False, index=True)
    description = Column(String(300), nullable=False)
    qty = Column(Float, default=1)
    rate = Column(Float, default=0)


class Feedback(Base):
    __tablename__ = "feedback"
    __table_args__ = (Index("ix_feedback_workspace_created", "workspace_id", "created_at"),)
    id = Column(Integer, primary_key=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, index=True)
    rating = Column(String(10), nullable=False)  # happy | okay | sad
    comment = Column(Text, default="")
    name = Column(String(120), default="")
    phone = Column(String(30), default="")
    created_at = Column(DateTime, default=utcnow)


class AiUsage(Base):
    """One row per AI agent call, for cost accounting per workspace."""
    __tablename__ = "ai_usage"
    __table_args__ = (Index("ix_ai_usage_workspace_created", "workspace_id", "created_at"),)
    id = Column(Integer, primary_key=True)
    workspace_id = Column(Integer, ForeignKey("workspaces.id"), nullable=False, index=True)
    agent = Column(String(40), nullable=False)
    input_tokens = Column(Integer, default=0)
    output_tokens = Column(Integer, default=0)
    created_at = Column(DateTime, default=utcnow)
