"""Workspace branding: business profile + company logo on invoice/feedback."""
import base64

import pytest

# A real 1x1 transparent PNG.
PNG_BYTES = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII="
)


@pytest.fixture(scope="module")
def abc(client):
    """Fresh workspace 'ABC Company' with an owner and a plain member."""
    r = client.post("/auth/signup", json={
        "name": "Asha", "email": "asha@abc.example.com", "password": "secret1",
        "business_name": "ABC Company",
    })
    assert r.status_code == 200, r.text
    owner = r.json()
    owner_h = {"Authorization": f"Bearer {owner['token']}"}
    client.post("/workspace/members", json={"email": "worker@abc.example.com"},
                headers=owner_h)
    r = client.post("/auth/signup", json={
        "name": "Worker", "email": "worker@abc.example.com", "password": "secret1",
    })
    assert r.status_code == 200, r.text
    member_h = {"Authorization": f"Bearer {r.json()['token']}"}
    return {"owner": owner, "owner_h": owner_h, "member_h": member_h,
            "slug": owner["workspace"]["slug"]}


def test_profile_fields_round_trip(client, abc):
    r = client.patch("/workspace", json={
        "name": "ABC Company", "address": "12 MG Road, Jalgaon 425001",
        "phone": "9876543210", "gstin": "27abcde1234f1z5",
    }, headers=abc["owner_h"])
    assert r.status_code == 200, r.text
    ws = r.json()
    assert ws["address"] == "12 MG Road, Jalgaon 425001"
    assert ws["phone"] == "9876543210"
    assert ws["gstin"] == "27ABCDE1234F1Z5"  # normalised to upper case
    # Any member can read the workspace details.
    r = client.get("/workspace", headers=abc["member_h"])
    assert r.status_code == 200
    assert r.json()["gstin"] == "27ABCDE1234F1Z5"
    assert r.json()["logo_url"] is None


def test_member_cannot_edit_profile_or_logo(client, abc):
    r = client.patch("/workspace", json={"name": "Hacked"}, headers=abc["member_h"])
    assert r.status_code == 403
    r = client.post("/workspace/logo",
                    files={"file": ("logo.png", PNG_BYTES, "image/png")},
                    headers=abc["member_h"])
    assert r.status_code == 403
    r = client.delete("/workspace/logo", headers=abc["member_h"])
    assert r.status_code == 403


def test_logo_upload_served_and_on_invoice_and_feedback(client, abc):
    r = client.post("/workspace/logo",
                    files={"file": ("abc-logo.png", PNG_BYTES, "image/png")},
                    headers=abc["owner_h"])
    assert r.status_code == 200, r.text
    logo_url = r.json()["logo_url"]
    assert logo_url and logo_url.startswith("/uploads/ws")

    # Served back publicly (invoice/feedback <img> tags have no auth header).
    r = client.get(logo_url)
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("image/png")
    assert r.content == PNG_BYTES

    # Invoice print data carries the company branding.
    r = client.post("/invoices", json={
        "items": [{"description": "Service", "qty": 1, "rate": 1000}],
        "gst_percent": 18,
    }, headers=abc["owner_h"])
    assert r.status_code == 200, r.text
    inv = r.json()
    assert inv["workspace_name"] == "ABC Company"
    assert inv["workspace_logo_url"] == logo_url
    assert inv["workspace_address"] == "12 MG Road, Jalgaon 425001"
    assert inv["workspace_phone"] == "9876543210"
    assert inv["workspace_gstin"] == "27ABCDE1234F1Z5"

    # Public feedback page data carries name + logo too.
    r = client.get(f"/public/feedback/{abc['slug']}")
    assert r.status_code == 200
    assert r.json() == {"business_name": "ABC Company", "logo_url": logo_url}


def test_logo_rejects_wrong_type_fake_and_oversize(client, abc):
    r = client.post("/workspace/logo",
                    files={"file": ("notes.txt", b"hello", "text/plain")},
                    headers=abc["owner_h"])
    assert r.status_code == 400
    # Claims to be a PNG but the bytes are not.
    r = client.post("/workspace/logo",
                    files={"file": ("fake.png", b"not really a png", "image/png")},
                    headers=abc["owner_h"])
    assert r.status_code == 400
    # Valid PNG header but over the 2 MB cap.
    big = PNG_BYTES + b"\x00" * (2 * 1024 * 1024)
    r = client.post("/workspace/logo",
                    files={"file": ("big.png", big, "image/png")},
                    headers=abc["owner_h"])
    assert r.status_code == 400
    assert "2 MB" in r.json()["detail"]


def test_logo_replace_and_remove(client, abc):
    old_url = client.get("/workspace", headers=abc["owner_h"]).json()["logo_url"]
    svg = b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>'
    r = client.post("/workspace/logo",
                    files={"file": ("logo.svg", svg, "image/svg+xml")},
                    headers=abc["owner_h"])
    assert r.status_code == 200, r.text
    new_url = r.json()["logo_url"]
    assert new_url != old_url and new_url.endswith(".svg")
    assert client.get(old_url).status_code == 404  # old file deleted
    r = client.get(new_url)
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("image/svg+xml")

    r = client.delete("/workspace/logo", headers=abc["owner_h"])
    assert r.status_code == 200
    assert r.json()["logo_url"] is None
    assert client.get(new_url).status_code == 404
    # Public feedback falls back to no logo.
    r = client.get(f"/public/feedback/{abc['slug']}")
    assert r.json()["logo_url"] is None
