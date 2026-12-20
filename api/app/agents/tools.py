"""Read-only CRM tools for agents. Every query is scoped to one workspace;
a tool can never see another workspace's data."""
from datetime import date, timedelta

from fastapi import HTTPException
from sqlalchemy import func, or_

from ..models import Activity, Contact, Deal, Feedback, Invoice, Task

OPEN_STAGES = ("new", "talking", "quote_sent")

TOOL_SCHEMAS = [
    {
        "name": "list_due_followups",
        "description": "Open follow-ups (tasks) due today or overdue in this workspace.",
        "input_schema": {"type": "object", "properties": {}},
    },
    {
        "name": "get_contact_context",
        "description": "One contact with recent activity, open deals and unpaid invoices.",
        "input_schema": {
            "type": "object",
            "properties": {"contact_id": {"type": "integer"}},
            "required": ["contact_id"],
        },
    },
    {
        "name": "search_contacts",
        "description": "Search contacts in this workspace by name, phone, email, or company (max 15).",
        "input_schema": {
            "type": "object",
            "properties": {"query": {"type": "string"}},
            "required": ["query"],
        },
    },
    {
        "name": "get_deal_context",
        "description": "One deal with its linked contact, recent activities, and unpaid invoices.",
        "input_schema": {
            "type": "object",
            "properties": {"deal_id": {"type": "integer"}},
            "required": ["deal_id"],
        },
    },
    {
        "name": "list_unpaid_invoices",
        "description": "Unpaid invoices in this workspace with totals.",
        "input_schema": {"type": "object", "properties": {}},
    },
    {
        "name": "pipeline_summary",
        "description": "Deal counts and values per pipeline stage, plus deals stuck 7+ days.",
        "input_schema": {"type": "object", "properties": {}},
    },
    {
        "name": "list_recent_feedback",
        "description": "Recent customer feedback entries and rating counts in this workspace.",
        "input_schema": {"type": "object", "properties": {}},
    },
]


def _contact_name(db, contact_id):
    if not contact_id:
        return ""
    c = db.get(Contact, contact_id)
    return c.name if c else ""


def list_due_followups(db, workspace_id):
    today = date.today()
    tasks = db.query(Task).filter(
        Task.workspace_id == workspace_id, Task.done.is_(False),
        Task.due_date.isnot(None), Task.due_date <= today,
    ).order_by(Task.due_date).all()
    return [{
        "id": t.id, "title": t.title,
        "due_date": t.due_date.isoformat() if t.due_date else None,
        "overdue": bool(t.due_date and t.due_date < today),
        "contact_id": t.contact_id, "contact_name": _contact_name(db, t.contact_id),
    } for t in tasks]


def get_contact_context(db, workspace_id, contact_id):
    c = db.query(Contact).filter_by(id=contact_id, workspace_id=workspace_id).first()
    if not c:
        raise HTTPException(404, "Contact not found")
    acts = db.query(Activity).filter_by(contact_id=c.id, workspace_id=workspace_id) \
        .order_by(Activity.created_at.desc()).limit(10).all()
    deals = db.query(Deal).filter_by(contact_id=c.id, workspace_id=workspace_id).all()
    invoices = db.query(Invoice).filter_by(
        contact_id=c.id, workspace_id=workspace_id, status="unpaid").all()
    return {
        "contact": {k: getattr(c, k) for k in
                    ("id", "name", "phone", "email", "company", "tags", "source", "notes")},
        "recent_activity": [
            {"kind": a.kind, "body": a.body, "created_by": a.created_by,
             "created_at": a.created_at.isoformat() if a.created_at else None}
            for a in acts],
        "deals": [{"id": d.id, "title": d.title, "value": d.value, "stage": d.stage,
                   "expected_close": d.expected_close.isoformat() if d.expected_close else None}
                  for d in deals],
        "unpaid_invoices": [
            {"id": i.id, "number": i.number, "total": i.total,
             "due_date": i.due_date.isoformat() if i.due_date else None}
            for i in invoices],
    }


def list_unpaid_invoices(db, workspace_id):
    invoices = db.query(Invoice).filter_by(workspace_id=workspace_id, status="unpaid") \
        .order_by(Invoice.created_at).all()
    today = date.today()
    return [{
        "id": i.id, "number": i.number, "total": i.total,
        "subtotal": i.subtotal, "gst_percent": i.gst_percent, "gst_amount": i.gst_amount,
        "due_date": i.due_date.isoformat() if i.due_date else None,
        "days_overdue": (today - i.due_date).days if i.due_date and i.due_date < today else 0,
        "contact_id": i.contact_id, "contact_name": _contact_name(db, i.contact_id),
    } for i in invoices]


def search_contacts(db, workspace_id, query: str):
    q = (query or "").strip()
    base = db.query(Contact).filter_by(workspace_id=workspace_id)
    if q:
        like = f"%{q}%"
        base = base.filter(or_(Contact.name.ilike(like), Contact.phone.ilike(like),
                               Contact.company.ilike(like), Contact.email.ilike(like)))
    rows = base.order_by(Contact.created_at.desc()).limit(15).all()
    return [{"id": c.id, "name": c.name, "company": c.company, "phone": c.phone, "email": c.email} for c in rows]


def get_deal_context(db, workspace_id, deal_id: int):
    d = db.query(Deal).filter_by(id=deal_id, workspace_id=workspace_id).first()
    if not d:
        raise HTTPException(404, "Deal not found")
    contact_ctx = get_contact_context(db, workspace_id, d.contact_id) if d.contact_id else None
    tasks = db.query(Task).filter_by(deal_id=d.id, workspace_id=workspace_id).limit(10).all()
    return {
        "deal": {
            "id": d.id, "title": d.title, "value": d.value, "stage": d.stage,
            "expected_close": d.expected_close.isoformat() if d.expected_close else None,
            "last_moved": d.updated_at.date().isoformat() if d.updated_at else None,
        },
        "contact": contact_ctx,
        "tasks": [{"id": t.id, "title": t.title, "done": bool(t.done),
                   "due_date": t.due_date.isoformat() if t.due_date else None} for t in tasks],
    }


def list_recent_feedback(db, workspace_id):
    rows = db.query(Feedback).filter_by(workspace_id=workspace_id).order_by(Feedback.created_at.desc()).limit(15).all()
    counts = dict(db.query(Feedback.rating, func.count(Feedback.id)).filter_by(
        workspace_id=workspace_id).group_by(Feedback.rating).all())
    return {
        "counts": {r: int(counts.get(r, 0)) for r in ("happy", "okay", "sad")},
        "recent": [{"id": f.id, "rating": f.rating, "comment": f.comment, "name": f.name,
                    "phone": f.phone, "created_at": f.created_at.isoformat() if f.created_at else None} for f in rows],
    }


def pipeline_summary(db, workspace_id):
    stage_rows = db.query(Deal.stage, func.count(Deal.id), func.coalesce(func.sum(Deal.value), 0)).filter_by(
        workspace_id=workspace_id).group_by(Deal.stage).all()
    stages = {s: {"count": int(cnt), "value": round(float(val), 2)} for s, cnt, val in stage_rows}
    cutoff = date.today() - timedelta(days=7)
    stuck_rows = db.query(Deal).filter(
        Deal.workspace_id == workspace_id,
        Deal.stage.in_(OPEN_STAGES),
        Deal.updated_at.isnot(None),
        Deal.updated_at <= cutoff,
    ).order_by(Deal.updated_at).limit(20).all()
    stuck = [{
        "id": d.id, "title": d.title, "value": d.value, "stage": d.stage,
        "contact_name": _contact_name(db, d.contact_id),
        "last_moved": d.updated_at.date().isoformat() if d.updated_at else None,
    } for d in stuck_rows]
    return {"stages": stages, "stuck_deals": stuck}


def negative_feedback_yesterday(db, workspace_id):
    yesterday = date.today() - timedelta(days=1)
    rows = db.query(Feedback).filter_by(workspace_id=workspace_id, rating="sad").all()
    return sum(1 for f in rows if f.created_at and f.created_at.date() == yesterday)


def make_dispatch(db, workspace_id):
    """Bind tools to one workspace. This is the isolation boundary."""
    def dispatch(name, tool_input):
        if name == "list_due_followups":
            return list_due_followups(db, workspace_id)
        if name == "get_contact_context":
            if "contact_id" not in tool_input:
                raise HTTPException(400, "contact_id is required")
            return get_contact_context(db, workspace_id, int(tool_input["contact_id"]))
        if name == "search_contacts":
            return search_contacts(db, workspace_id, str(tool_input.get("query", "")))
        if name == "get_deal_context":
            if "deal_id" not in tool_input:
                raise HTTPException(400, "deal_id is required")
            return get_deal_context(db, workspace_id, int(tool_input["deal_id"]))
        if name == "list_unpaid_invoices":
            return list_unpaid_invoices(db, workspace_id)
        if name == "pipeline_summary":
            return pipeline_summary(db, workspace_id)
        if name == "list_recent_feedback":
            return list_recent_feedback(db, workspace_id)
        raise HTTPException(400, f"Unknown tool: {name}")
    return dispatch
