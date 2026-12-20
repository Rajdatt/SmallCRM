"""AI agent endpoints. Draft-only: nothing here sends or mutates CRM data."""
import json
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..auth import current_user
from ..db import get_db
from ..models import AiUsage, Contact, Deal, Feedback, Invoice, Task, User, Workspace, utcnow
from . import prompts, tools
from .client import ai_configured, require_ai, run_agent

router = APIRouter(prefix="/agents", tags=["agents"])

RATE_LIMIT_PER_HOUR = 60


def _check_rate_limit(db, workspace_id):
    since = utcnow() - timedelta(hours=1)
    count = db.query(AiUsage).filter(
        AiUsage.workspace_id == workspace_id, AiUsage.created_at >= since).count()
    if count >= RATE_LIMIT_PER_HOUR:
        raise HTTPException(429, "AI limit reached for this hour. Please try again later.")


def _run(db, user, agent, system, prompt, tool_names=None):
    """Shared agent runner: config check, rate limit, usage accounting."""
    require_ai()
    _check_rate_limit(db, user.workspace_id)
    schemas = [t for t in tools.TOOL_SCHEMAS if tool_names is None or t["name"] in tool_names]
    text, in_tok, out_tok = run_agent(
        system, prompt, schemas, tools.make_dispatch(db, user.workspace_id))
    db.add(AiUsage(workspace_id=user.workspace_id, agent=agent,
                   input_tokens=in_tok, output_tokens=out_tok))
    db.commit()
    return text


def _parse_drafts(text):
    """Agents reply with a JSON object; tolerate code fences around it."""
    cleaned = text.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    try:
        data = json.loads(cleaned)
    except (ValueError, TypeError):
        data = {}
    return {
        "whatsapp": data.get("whatsapp") or text,
        "email_subject": data.get("email_subject") or "",
        "email_body": data.get("email_body") or text,
    }


@router.get("/status")
def agents_status(user: User = Depends(current_user)):
    return {
        "configured": ai_configured(),
        "agents": [
            {"id": "copilot", "name": "CRM Copilot", "role": "Multi-tool workspace Q&A and triage", "endpoint": "/agents/copilot"},
            {"id": "brief", "name": "Morning Brief", "role": "Daily owner digest of tasks, deals, invoices, feedback", "endpoint": "/agents/morning-brief"},
            {"id": "followup", "name": "Follow-up Drafter", "role": "Drafts WhatsApp & email follow-ups in English/Hinglish", "endpoint": "/agents/followup-draft"},
            {"id": "summary", "name": "Lead Summariser", "role": "2-3 line summary + next step for any contact", "endpoint": "/agents/contact-summary"},
            {"id": "deal_coach", "name": "Deal Coach", "role": "Win/risk assessment, next step, and closing nudge", "endpoint": "/agents/deal-coach"},
            {"id": "reminder", "name": "Payment Collector", "role": "Polite GST invoice payment reminders", "endpoint": "/agents/payment-reminder"},
            {"id": "feedback_reply", "name": "Feedback Responder", "role": "Customer recovery & thank-you replies", "endpoint": "/agents/feedback-reply"},
            {"id": "pipeline_analyst", "name": "Pipeline Analyst", "role": "Identifies bottlenecks & stuck deals", "endpoint": "/agents/pipeline-analysis"},
        ],
    }


@router.get("/usage")
def agents_usage(user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.role not in ("owner", "admin"):
        raise HTTPException(403, "Only the owner or an admin can see AI usage")
    month_start = date.today().replace(day=1)
    rows = db.query(
        AiUsage.agent, func.count(AiUsage.id),
        func.coalesce(func.sum(AiUsage.input_tokens), 0),
        func.coalesce(func.sum(AiUsage.output_tokens), 0),
    ).filter(AiUsage.workspace_id == user.workspace_id,
             AiUsage.created_at >= month_start).group_by(AiUsage.agent).all()
    return {
        "configured": ai_configured(),
        "month": month_start.isoformat(),
        "agents": [{"agent": a, "calls": c, "input_tokens": int(i), "output_tokens": int(o)}
                   for a, c, i, o in rows],
        "total_calls": sum(c for _, c, _, _ in rows),
    }


class FollowupDraftIn(BaseModel):
    followup_id: int | None = None
    contact_id: int | None = None


@router.post("/followup-draft")
def followup_draft(body: FollowupDraftIn, user: User = Depends(current_user),
                   db: Session = Depends(get_db)):
    contact_id = body.contact_id
    task_title = ""
    if body.followup_id:
        task = db.query(Task).filter_by(
            id=body.followup_id, workspace_id=user.workspace_id).first()
        if not task:
            raise HTTPException(404, "Follow-up not found")
        contact_id = contact_id or task.contact_id
        task_title = task.title
    if not contact_id:
        raise HTTPException(400, "Give a followup_id or a contact_id")
    # Validate workspace ownership before spending an AI call.
    tools.get_contact_context(db, user.workspace_id, contact_id)
    ws = db.query(Workspace).get(user.workspace_id)
    prompt = (
        f"Draft a follow-up message from {user.name} at {ws.name if ws else 'our business'} "
        f"to contact_id {contact_id}. First read their context with get_contact_context."
        + (f" The follow-up task is: {task_title}." if task_title else "")
    )
    text = _run(db, user, "followup", prompts.FOLLOWUP, prompt,
                tool_names=["get_contact_context"])
    return _parse_drafts(text)


class ContactSummaryIn(BaseModel):
    contact_id: int


@router.post("/contact-summary")
def contact_summary(body: ContactSummaryIn, user: User = Depends(current_user),
                    db: Session = Depends(get_db)):
    tools.get_contact_context(db, user.workspace_id, body.contact_id)  # 404 if not ours
    prompt = (f"Summarise contact_id {body.contact_id}. "
              "First read their context with get_contact_context.")
    text = _run(db, user, "summary", prompts.SUMMARY, prompt,
                tool_names=["get_contact_context"])
    return {"summary": text}


class PaymentReminderIn(BaseModel):
    invoice_id: int


@router.post("/payment-reminder")
def payment_reminder(body: PaymentReminderIn, user: User = Depends(current_user),
                     db: Session = Depends(get_db)):
    inv = db.query(Invoice).filter_by(
        id=body.invoice_id, workspace_id=user.workspace_id).first()
    if not inv:
        raise HTTPException(404, "Invoice not found")
    if inv.status == "paid":
        raise HTTPException(400, "This invoice is already paid")
    today = date.today()
    days_overdue = (today - inv.due_date).days if inv.due_date and inv.due_date < today else 0
    contact = db.query(Contact).get(inv.contact_id) if inv.contact_id else None
    ws = db.query(Workspace).get(user.workspace_id)
    prompt = (
        f"Draft a payment reminder from {user.name} at {ws.name if ws else 'our business'} "
        f"for invoice {inv.number}: total ₹{inv.total:,.2f} "
        f"(subtotal ₹{inv.subtotal:,.2f} + GST {inv.gst_percent}% = ₹{inv.gst_amount:,.2f}), "
        f"due {inv.due_date.isoformat() if inv.due_date else 'not set'}, "
        f"{days_overdue} days overdue. Customer: {contact.name if contact else 'customer'}"
        + (f" (contact_id {contact.id} — read their context with get_contact_context "
           "for language and history)." if contact else ".")
    )
    text = _run(db, user, "reminder", prompts.REMINDER, prompt,
                tool_names=["get_contact_context"] if contact else [])
    return _parse_drafts(text)


@router.get("/morning-brief")
def morning_brief(user: User = Depends(current_user), db: Session = Depends(get_db)):
    due = tools.list_due_followups(db, user.workspace_id)
    unpaid = tools.list_unpaid_invoices(db, user.workspace_id)
    pipeline = tools.pipeline_summary(db, user.workspace_id)
    sad_yesterday = tools.negative_feedback_yesterday(db, user.workspace_id)
    facts = {
        "date": date.today().isoformat(),
        "due_or_overdue_followups": due,
        "unpaid_invoice_count": len(unpaid),
        "unpaid_total": round(sum(i["total"] for i in unpaid), 2),
        "stuck_deals": pipeline["stuck_deals"],
        "negative_feedback_yesterday": sad_yesterday,
    }
    prompt = ("Write the morning brief from these facts (JSON):\n"
              + json.dumps(facts, default=str))
    text = _run(db, user, "brief", prompts.BRIEF, prompt, tool_names=[])
    return {"brief": text, "facts": facts}


def _parse_json(text: str) -> dict:
    cleaned = text.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    try:
        data = json.loads(cleaned)
        return data if isinstance(data, dict) else {}
    except (ValueError, TypeError):
        return {}


class DealCoachIn(BaseModel):
    deal_id: int


@router.post("/deal-coach")
def deal_coach(body: DealCoachIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    tools.get_deal_context(db, user.workspace_id, body.deal_id)  # 404 if not ours
    ws = db.get(Workspace, user.workspace_id)
    prompt = (
        f"Coach {user.name} at {ws.name if ws else 'our business'} on deal_id {body.deal_id}. "
        "First inspect it with get_deal_context."
    )
    text = _run(db, user, "deal_coach", prompts.DEAL_COACH, prompt, tool_names=["get_deal_context"])
    data = _parse_json(text)
    return {
        "risk_level": data.get("risk_level") or "medium",
        "next_step": data.get("next_step") or text,
        "whatsapp": data.get("whatsapp") or "",
        "email_subject": data.get("email_subject") or "",
        "email_body": data.get("email_body") or "",
    }


class FeedbackReplyIn(BaseModel):
    feedback_id: int


@router.post("/feedback-reply")
def feedback_reply(body: FeedbackReplyIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    fb = db.query(Feedback).filter_by(id=body.feedback_id, workspace_id=user.workspace_id).first()
    if not fb:
        raise HTTPException(404, "Feedback not found")
    ws = db.get(Workspace, user.workspace_id)
    prompt = (
        f"Draft a reply from {user.name} at {ws.name if ws else 'our business'} to customer "
        f"{fb.name or 'Customer'} (rating: {fb.rating}, comment: {fb.comment or 'none'})."
    )
    text = _run(db, user, "feedback_reply", prompts.FEEDBACK_REPLY, prompt, tool_names=[])
    data = _parse_json(text)
    return {
        "whatsapp": data.get("whatsapp") or text,
        "suggested_action": data.get("suggested_action") or "",
    }


@router.get("/pipeline-analysis")
def pipeline_analysis(user: User = Depends(current_user), db: Session = Depends(get_db)):
    pipeline = tools.pipeline_summary(db, user.workspace_id)
    due = tools.list_due_followups(db, user.workspace_id)
    facts = {"pipeline": pipeline, "due_followups_count": len(due), "due_followups": due[:15]}
    prompt = "Analyse this pipeline and follow-up snapshot (JSON):\n" + json.dumps(facts, default=str)
    text = _run(db, user, "pipeline_analyst", prompts.PIPELINE_ANALYST, prompt, tool_names=[])
    return {"analysis": text, "facts": facts}


class CopilotIn(BaseModel):
    question: str


@router.post("/copilot")
def copilot(body: CopilotIn, user: User = Depends(current_user), db: Session = Depends(get_db)):
    q = body.question.strip()
    if not q:
        raise HTTPException(400, "Ask a question")
    ws = db.get(Workspace, user.workspace_id)
    prompt = (
        f"Workspace: {ws.name if ws else 'SmallCRM'}. User: {user.name}.\n"
        f"Question: {q}"
    )
    text = _run(db, user, "copilot", prompts.COPILOT, prompt, tool_names=None)
    return {"answer": text}
