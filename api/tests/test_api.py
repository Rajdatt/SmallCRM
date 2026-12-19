import io


def test_health(client):
    assert client.get("/health").json()["ok"] is True


def test_signup_login_and_wrong_password(client, owner):
    assert owner["workspace"]["name"] == "Prem Traders"
    r = client.post("/auth/login", json={"email": "prem@example.com", "password": "secret1"})
    assert r.status_code == 200 and r.json()["token"]
    r = client.post("/auth/login", json={"email": "prem@example.com", "password": "wrong-pass"})
    assert r.status_code == 401
    r = client.get("/contacts")  # no token
    assert r.status_code == 401


def test_invited_member_joins_workspace(client, owner):
    r = client.post("/workspace/members", json={"email": "helper@example.com"},
                    headers=owner["headers"])
    assert r.status_code == 200
    r = client.post("/auth/signup", json={
        "name": "Helper", "email": "helper@example.com", "password": "secret1"})
    assert r.status_code == 200
    assert r.json()["workspace"]["id"] == owner["workspace"]["id"]
    assert r.json()["user"]["role"] == "member"


def test_contacts_crud_search_and_activity(client, owner):
    h = owner["headers"]
    r = client.post("/contacts", json={
        "name": "Ramesh Gupta", "phone": "9876543210", "company": "Gupta Stores",
        "tags": "regular", "source": "walk-in"}, headers=h)
    assert r.status_code == 200
    cid = r.json()["id"]

    r = client.get("/contacts", params={"q": "gupta"}, headers=h)
    assert any(c["id"] == cid for c in r.json())
    r = client.get("/contacts", params={"q": "98765"}, headers=h)
    assert any(c["id"] == cid for c in r.json())

    r = client.post(f"/contacts/{cid}/activities",
                    json={"kind": "call", "body": "Called about Diwali order"}, headers=h)
    assert r.status_code == 200
    r = client.get(f"/contacts/{cid}", headers=h)
    assert r.json()["activities"][0]["body"] == "Called about Diwali order"

    r = client.patch(f"/contacts/{cid}", json={"name": "Ramesh Gupta", "phone": "9000000001"},
                     headers=h)
    assert r.json()["phone"] == "9000000001"
    return cid


def test_deal_pipeline_and_stage_move(client, owner):
    h = owner["headers"]
    cid = client.get("/contacts", headers=h).json()[0]["id"]
    r = client.post("/deals", json={"title": "Diwali stock order", "contact_id": cid,
                                    "value": 50000}, headers=h)
    assert r.status_code == 200
    deal = r.json()
    assert deal["stage"] == "new" and deal["contact_name"]

    for stage in ("talking", "quote_sent", "won"):
        r = client.patch(f"/deals/{deal['id']}/stage", json={"stage": stage}, headers=h)
        assert r.json()["stage"] == stage

    r = client.get("/deals", headers=h)
    assert r.json()["totals"]["won"] >= 50000
    r = client.get("/dashboard", headers=h)
    assert r.json()["won_this_month"] >= 50000


def test_tasks_today_and_overdue(client, owner):
    h = owner["headers"]
    from datetime import date, timedelta
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    r = client.post("/tasks", json={"title": "Call Ramesh", "due_date": yesterday}, headers=h)
    assert r.status_code == 200 and r.json()["overdue"] is True
    r = client.get("/dashboard", headers=h)
    assert r.json()["overdue_count"] >= 1
    assert any(t["title"] == "Call Ramesh" for t in r.json()["today_tasks"])


def test_invoice_gst_totals_and_status(client, owner):
    h = owner["headers"]
    cid = client.get("/contacts", headers=h).json()[0]["id"]
    r = client.post("/invoices", json={
        "contact_id": cid, "gst_percent": 18,
        "items": [{"description": "Consulting", "qty": 2, "rate": 1000},
                  {"description": "Hosting", "qty": 1, "rate": 500}],
    }, headers=h)
    assert r.status_code == 200, r.text
    inv = r.json()
    assert inv["subtotal"] == 2500
    assert inv["gst_amount"] == 450
    assert inv["total"] == 2950
    assert inv["number"].startswith("INV-")

    r = client.patch(f"/invoices/{inv['id']}/status", json={"status": "paid"}, headers=h)
    assert r.json()["status"] == "paid"
    r = client.get(f"/invoices/{inv['id']}", headers=h)
    assert len(r.json()["items"]) == 2


def test_csv_import_and_export(client, owner):
    h = owner["headers"]
    csv_data = "Customer Name,Mobile,Business\nSita Devi,9812345678,Sita Boutique\n,,\nArjun Mehta,9900011122,\n"
    r = client.post("/import/contacts",
                    files={"file": ("contacts.csv", io.BytesIO(csv_data.encode()), "text/csv")},
                    headers=h)
    assert r.status_code == 200, r.text
    assert r.json() == {"imported": 2, "skipped": 1}

    r = client.get("/contacts", params={"q": "Sita"}, headers=h)
    assert r.json()[0]["company"] == "Sita Boutique"

    r = client.get("/export/contacts.csv", headers=h)
    assert r.status_code == 200 and "Sita Devi" in r.text
    r = client.get("/export/deals.csv", headers=h)
    assert "Diwali stock order" in r.text


def test_public_feedback_flow(client, owner):
    h = owner["headers"]
    slug = owner["workspace"]["slug"]
    r = client.get(f"/public/feedback/{slug}")
    assert r.json()["business_name"] == "Prem Traders"

    r = client.post(f"/public/feedback/{slug}", json={
        "rating": "happy", "comment": "Very good service", "name": "Sita", "phone": "9812345678"})
    assert r.status_code == 200
    r = client.post(f"/public/feedback/{slug}", json={"rating": "amazing"})
    assert r.status_code == 400
    r = client.post("/public/feedback/no-such-shop", json={"rating": "happy"})
    assert r.status_code == 404

    r = client.get("/feedback", headers=h)
    assert r.json()["counts"]["happy"] >= 1
    assert r.json()["items"][0]["comment"] == "Very good service"


def test_roles_invite_remove_and_limit(client, owner):
    h = owner["headers"]
    # member cannot invite
    r = client.post("/auth/login", json={"email": "helper@example.com", "password": "secret1"})
    member_h = {"Authorization": f"Bearer {r.json()['token']}"}
    r = client.post("/workspace/members", json={"email": "x1@example.com"}, headers=member_h)
    assert r.status_code == 403

    # owner invites an admin; admin can invite and change roles
    client.post("/workspace/members", json={"email": "admin@example.com", "role": "admin"}, headers=h)
    r = client.post("/auth/signup", json={
        "name": "Admin", "email": "admin@example.com", "password": "secret1"})
    assert r.json()["user"]["role"] == "admin"
    admin_h = {"Authorization": f"Bearer {r.json()['token']}"}
    admin_id = r.json()["user"]["id"]

    r = client.post("/workspace/members", json={"email": "x2@example.com"}, headers=admin_h)
    assert r.status_code == 200

    # member cannot remove; admin cannot remove owner; owner can remove admin
    r = client.delete(f"/workspace/members/{admin_id}", headers=member_h)
    assert r.status_code == 403
    r = client.delete(f"/workspace/members/{owner['user']['id']}", headers=admin_h)
    assert r.status_code == 400
    r = client.patch(f"/workspace/members/{admin_id}/role", json={"role": "member"}, headers=h)
    assert r.json()["role"] == "member"
    r = client.delete(f"/workspace/members/{admin_id}", headers=h)
    assert r.status_code == 200

    # 25-person limit: fresh workspace, owner + 24 invites fills it
    r = client.post("/auth/signup", json={
        "name": "Big", "email": "big@example.com", "password": "secret1",
        "business_name": "Big Team Co"})
    big_h = {"Authorization": f"Bearer {r.json()['token']}"}
    for i in range(24):
        r = client.post("/workspace/members", json={"email": f"team{i}@example.com"}, headers=big_h)
        assert r.status_code == 200
    r = client.post("/workspace/members", json={"email": "one-too-many@example.com"}, headers=big_h)
    assert r.status_code == 400


def test_assignee_filtering(client, owner):
    h = owner["headers"]
    my_id = owner["user"]["id"]
    r = client.post("/contacts", json={"name": "Assigned Person", "assignee_id": my_id}, headers=h)
    assert r.json()["assignee_name"] == "Prem"
    r = client.get("/contacts", params={"mine": "true"}, headers=h)
    assert any(c["name"] == "Assigned Person" for c in r.json())
    assert all(c["assignee_id"] == my_id for c in r.json())

    r = client.post("/deals", json={"title": "My deal", "value": 1000, "assignee_id": my_id}, headers=h)
    assert r.json()["assignee_id"] == my_id
    r = client.get("/deals", params={"mine": "true"}, headers=h)
    assert any(d["title"] == "My deal" for d in r.json()["deals"])

    from datetime import date
    r = client.post("/tasks", json={"title": "My follow-up", "due_date": date.today().isoformat(),
                                    "assignee_id": my_id}, headers=h)
    assert r.json()["assignee_name"] == "Prem"
    r = client.get("/dashboard", headers=h)
    assert any(t["title"] == "My follow-up" for t in r.json()["my_tasks"])
    assert any(m["id"] == my_id and m["open_deals"] >= 1 for m in r.json()["team_summary"])


def test_cross_workspace_references_rejected(client, owner):
    other = client.post("/auth/signup", json={
        "name": "Other", "email": "other-tenant@example.com", "password": "secret1",
        "business_name": "Other Co"}).json()
    other_h = {"Authorization": f"Bearer {other['token']}"}

    c = client.post("/contacts", json={"name": "Prem Contact"}, headers=owner["headers"]).json()
    d = client.post("/deals", json={"title": "Prem Deal", "contact_id": c["id"]}, headers=owner["headers"]).json()

    # Another workspace cannot link to Prem's contact, deal, or user
    assert client.post("/contacts", json={"name": "Bad", "assignee_id": owner["user"]["id"]}, headers=other_h).status_code == 404
    assert client.post("/deals", json={"title": "Bad", "contact_id": c["id"]}, headers=other_h).status_code == 404
    assert client.post("/tasks", json={"title": "Bad", "deal_id": d["id"]}, headers=other_h).status_code == 404
    assert client.post("/invoices", json={
        "contact_id": c["id"], "items": [{"description": "Item", "qty": 1, "rate": 100}],
    }, headers=other_h).status_code == 404


def test_delete_clears_linked_references(client):
    ws_owner = client.post("/auth/signup", json={
        "name": "Cleanup Owner", "email": "cleanup@example.com", "password": "secret1",
        "business_name": "Cleanup Co"}).json()
    h = {"Authorization": f"Bearer {ws_owner['token']}"}

    # Invite and sign up a teammate
    client.post("/workspace/members", json={"email": "temp@example.com"}, headers=h)
    teammate = client.post("/auth/signup", json={
        "name": "Temp", "email": "temp@example.com", "password": "secret1"}).json()
    tid = teammate["user"]["id"]

    c = client.post("/contacts", json={"name": "Linked Contact", "assignee_id": tid}, headers=h).json()
    d = client.post("/deals", json={"title": "Linked Deal", "contact_id": c["id"], "assignee_id": tid}, headers=h).json()
    t = client.post("/tasks", json={"title": "Linked Task", "contact_id": c["id"], "deal_id": d["id"], "assignee_id": tid}, headers=h).json()
    inv = client.post("/invoices", json={
        "contact_id": c["id"], "deal_id": d["id"],
        "items": [{"description": "Work", "qty": 1, "rate": 500}],
    }, headers=h).json()

    # Removing teammate clears assignee_id without breaking records
    assert client.delete(f"/workspace/members/{tid}", headers=h).status_code == 200
    assert client.get(f"/contacts/{c['id']}", headers=h).json()["assignee_id"] is None

    # Deleting deal clears deal_id on tasks and invoices
    assert client.delete(f"/deals/{d['id']}", headers=h).status_code == 200
    tasks = client.get("/tasks", headers=h).json()
    assert next(x for x in tasks if x["id"] == t["id"])["deal_id"] is None
    assert client.get(f"/invoices/{inv['id']}", headers=h).json()["deal_id"] is None

    # Deleting contact clears contact_id on tasks and invoices
    assert client.delete(f"/contacts/{c['id']}", headers=h).status_code == 200
    tasks = client.get("/tasks", headers=h).json()
    assert next(x for x in tasks if x["id"] == t["id"])["contact_id"] is None
    assert client.get(f"/invoices/{inv['id']}", headers=h).json()["contact_id"] is None


def test_pagination_endpoints(client, owner):
    h = owner["headers"]
    res = client.get("/contacts", params={"page": 1, "limit": 1}, headers=h)
    assert res.status_code == 200
    body = res.json()
    assert len(body["items"]) == 1 and body["total"] >= 1 and body["pages"] >= 1

    res = client.get("/deals", params={"page": 1, "limit": 1}, headers=h)
    assert res.status_code == 200
    assert "deals" in res.json() and "totals" in res.json() and res.json()["page"] == 1

    res = client.get("/tasks", params={"page": 1, "limit": 1, "done": "false"}, headers=h)
    assert res.status_code == 200
    assert "items" in res.json() and res.json()["page"] == 1

    res = client.get("/invoices", params={"page": 1, "limit": 1}, headers=h)
    assert res.status_code == 200
    assert "items" in res.json() and "unpaid_total" in res.json()

    res = client.get("/feedback", params={"page": 1, "limit": 1}, headers=h)
    assert res.status_code == 200
    assert "items" in res.json() and "counts" in res.json()
