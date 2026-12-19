"""Read-only CRM tools for agents. Every query is scoped to one workspace;
a tool can never see another workspace's data."""
from datetime import date, timedelta

from fastapi import HTTPException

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
        "name": "list_unpaid_invoices",
        "description": "All unpaid invoices in this workspace with totals.",
        "input_schema": {"type": "object", "properties": {}},
    },
    {
        "name": "pipeline_summary",
        "description": "Deal counts and values per pipeline stage, plus deals stuck 7+ days.",
        "input_schema": {"type": "object", "properties": {}},
    },
]


def _contact_name(db, contact_id):
    if not contact_id:
        return ""
    c = db.query(Contact).get(contact_id)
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


def pipeline_summary(db, workspace_id):
    deals = db.query(Deal).filter_by(workspace_id=workspace_id).all()
    stages = {}
    for d in deals:
        s = stages.setdefault(d.stage, {"count": 0, "value": 0})
        s["count"] += 1
        s["value"] = round(s["value"] + (d.value or 0), 2)
    cutoff = date.today() - timedelta(days=7)
    stuck = [{
        "id": d.id, "title": d.title, "value": d.value, "stage": d.stage,
        "contact_name": _contact_name(db, d.contact_id),
        "last_moved": (d.updated_at.date().isoformat() if d.updated_at else None),
    } for d in deals if d.stage in OPEN_STAGES and d.updated_at and d.updated_at.date() <= cutoff]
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
            return get_contact_context(db, workspace_id, int(tool_input["contact_id"]))
        if name == "list_unpaid_invoices":
            return list_unpaid_invoices(db, workspace_id)
        if name == "pipeline_summary":
            return pipeline_summary(db, workspace_id)
        raise HTTPException(400, f"Unknown tool: {name}")
    return dispatch
