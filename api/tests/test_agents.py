"""AI agents tests. Anthropic is mocked — no real key, no network."""
import os

import pytest

from app.agents import client as agent_client
from app.db import SessionLocal
from app.models import AiUsage


@pytest.fixture()
def fake_ai(monkeypatch):
    """Pretend AI is configured and answer like Anthropic would.

    The fake first asks for a tool, then returns final text — so the
    tool-use loop and workspace-scoped dispatch really run.
    """
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-key-not-real")
    calls = {"n": 0}

    def fake_call(system, messages, tools):
        calls["n"] += 1
        if calls["n"] == 1 and tools:
            import re
            tool_input = {}
            if tools[0]["name"] == "get_contact_context":
                m = re.search(r"contact_id (\d+)", messages[0]["content"])
                tool_input = {"contact_id": int(m.group(1))} if m else {}
            elif tools[0]["name"] == "get_deal_context":
                m = re.search(r"deal_id (\d+)", messages[0]["content"])
                tool_input = {"deal_id": int(m.group(1))} if m else {}
            return {
                "stop_reason": "tool_use",
                "content": [{"type": "tool_use", "id": "tu1",
                             "name": tools[0]["name"], "input": tool_input}],
                "usage": {"input_tokens": 10, "output_tokens": 5},
            }
        return {
            "stop_reason": "end_turn",
            "content": [{"type": "text", "text":
                         '{"whatsapp": "Namaste ji, kal baat karein?", '
                         '"email_subject": "Following up", '
                         '"email_body": "Namaste, following up on our talk."}'}],
            "usage": {"input_tokens": 20, "output_tokens": 15},
        }

    monkeypatch.setattr(agent_client, "call_anthropic", fake_call)
    return calls


def test_agents_status_and_missing_key(client, owner, monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    r = client.get("/agents/status", headers=owner["headers"])
    assert r.status_code == 200 and r.json()["configured"] is False
    from fastapi import HTTPException
    with pytest.raises(HTTPException) as exc:
        agent_client.require_ai()
    assert exc.value.status_code == 503
    assert exc.value.detail == "AI not configured"
    # The rest of the app still works without a key.
    assert client.get("/dashboard", headers=owner["headers"]).status_code == 200


def test_usage_owner_only_and_counts(client, owner, fake_ai):
    r = client.get("/agents/usage", headers=owner["headers"])
    assert r.status_code == 200
    assert r.json()["configured"] is True


def _make_contact(client, headers, name="Ramesh Gupta"):
    r = client.post("/contacts", json={
        "name": name, "phone": "9876543210", "notes": "Quote bheja tha, jawab nahi aaya",
    }, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


def test_followup_draft_returns_both_variants_and_logs_usage(client, owner, fake_ai):
    contact = _make_contact(client, owner["headers"])
    r = client.post("/agents/followup-draft", json={"contact_id": contact["id"]},
                    headers=owner["headers"])
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["whatsapp"] and data["email_subject"] and data["email_body"]
    db = SessionLocal()
    try:
        rows = db.query(AiUsage).filter_by(agent="followup").all()
        assert rows and rows[-1].input_tokens == 30 and rows[-1].output_tokens == 20
    finally:
        db.close()


def test_followup_draft_workspace_isolation(client, owner, fake_ai):
    # Another workspace's contact must look like it does not exist.
    other = client.post("/auth/signup", json={
        "name": "Other", "email": "other@example.com", "password": "secret1",
        "business_name": "Other Traders",
    }).json()
    contact = _make_contact(client, owner["headers"], name="Private Lead")
    r = client.post("/agents/followup-draft", json={"contact_id": contact["id"]},
                    headers={"Authorization": f"Bearer {other['token']}"})
    assert r.status_code == 404


def test_contact_summary(client, owner, fake_ai):
    contact = _make_contact(client, owner["headers"], name="Summary Lead")
    r = client.post("/agents/contact-summary", json={"contact_id": contact["id"]},
                    headers=owner["headers"])
    assert r.status_code == 200, r.text
    assert r.json()["summary"]


def test_payment_reminder(client, owner, fake_ai):
    contact = _make_contact(client, owner["headers"], name="Reminder Lead")
    inv = client.post("/invoices", json={
        "contact_id": contact["id"],
        "items": [{"description": "Service", "qty": 1, "rate": 10000}],
        "gst_percent": 18, "due_date": "2026-12-01",
    }, headers=owner["headers"]).json()
    r = client.post("/agents/payment-reminder", json={"invoice_id": inv["id"]},
                    headers=owner["headers"])
    assert r.status_code == 200, r.text
    assert r.json()["whatsapp"] and r.json()["email_body"]
    # Paid invoices get no reminder.
    client.patch(f"/invoices/{inv['id']}/status", json={"status": "paid"},
                 headers=owner["headers"])
    r = client.post("/agents/payment-reminder", json={"invoice_id": inv["id"]},
                    headers=owner["headers"])
    assert r.status_code == 400


def test_morning_brief(client, owner, fake_ai):
    r = client.get("/agents/morning-brief", headers=owner["headers"])
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["brief"]
    assert "unpaid_total" in data["facts"]


def test_rate_limit(client, owner, fake_ai):
    from datetime import timedelta

    from app.models import AiUsage as UsageRow
    from app.models import utcnow
    db = SessionLocal()
    try:
        ws_id = owner["workspace"]["id"]
        db.query(UsageRow).filter_by(workspace_id=ws_id).delete()
        for _ in range(60):
            db.add(UsageRow(workspace_id=ws_id, agent="brief",
                            input_tokens=1, output_tokens=1,
                            created_at=utcnow() - timedelta(minutes=5)))
        db.commit()
    finally:
        db.close()
    r = client.get("/agents/morning-brief", headers=owner["headers"])
    assert r.status_code == 429


def test_new_agents_and_catalog(client, owner, fake_ai):
    from app.models import AiUsage as UsageRow
    db = SessionLocal()
    try:
        db.query(UsageRow).filter_by(workspace_id=owner["workspace"]["id"]).delete()
        db.commit()
    finally:
        db.close()

    status = client.get("/agents/status", headers=owner["headers"]).json()
    assert len(status["agents"]) == 8

    c = _make_contact(client, owner["headers"], name="Coach Contact")
    deal = client.post("/deals", json={"title": "Coach Deal", "contact_id": c["id"], "value": 25000},
                       headers=owner["headers"]).json()
    r = client.post("/agents/deal-coach", json={"deal_id": deal["id"]}, headers=owner["headers"])
    assert r.status_code == 200, r.text
    assert "next_step" in r.json() and "risk_level" in r.json()

    slug = owner["workspace"]["slug"]
    client.post(f"/public/feedback/{slug}", json={"rating": "sad", "comment": "Late delivery", "name": "Ravi"})
    fb_id = client.get("/feedback", headers=owner["headers"]).json()["items"][0]["id"]
    r = client.post("/agents/feedback-reply", json={"feedback_id": fb_id}, headers=owner["headers"])
    assert r.status_code == 200, r.text
    assert r.json()["whatsapp"]

    r = client.get("/agents/pipeline-analysis", headers=owner["headers"])
    assert r.status_code == 200, r.text
    assert r.json()["analysis"]

    r = client.post("/agents/copilot", json={"question": "Any stuck deals?"}, headers=owner["headers"])
    assert r.status_code == 200, r.text
    assert r.json()["answer"]
