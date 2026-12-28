from __future__ import annotations

import io
from PIL import Image
from fastapi.testclient import TestClient

from app.main import app
from app.models import CaseState, UrgencyLevel
from app.safety import sanitize_assistant_text
from app.urgency import check_urgency

client = TestClient(app)


def test_urgency_gasping_bangla_is_critical():
    case = CaseState(language="bn")
    res = check_urgency(case, "ভোরবেলা রুই মাছ পানির উপরে উঠে হাঁপাচ্ছে")
    assert res.level == UrgencyLevel.CRITICAL
    assert res.refer_immediately is True
    assert len(res.immediate_actions_bn) >= 1


def test_urgency_mass_death_english_is_critical():
    case = CaseState(language="en")
    res = check_urgency(case, "Many sudden deaths in my pond today")
    assert res.level == UrgencyLevel.CRITICAL
    assert res.refer_immediately is True


def test_urgency_ulcer_is_medium():
    case = CaseState(language="en")
    res = check_urgency(case, "I see one red spot ulcer on a Rohu")
    assert res.level == UrgencyLevel.MEDIUM


def test_safety_blocks_dosage_and_overclaim():
    text = "It is definitely EUS. Give oxytetracycline 50 mg/kg for 7 days."
    safe, flags = sanitize_assistant_text(text, language="en")
    assert "definitely" not in safe.lower()
    assert "50 mg/kg" not in safe
    assert "dosage_or_chemical_blocked" in flags
    assert "overclaim_diagnosis_softened" in flags


def test_case_lifecycle_and_access_control():
    # Create case for user A
    r = client.post("/api/cases", json={"language": "bn"}, headers={"X-User-Id": "farmer-a"})
    assert r.status_code == 200
    case_id = r.json()["id"]

    # User B cannot read or delete user A's case
    r_b = client.get(f"/api/cases/{case_id}", headers={"X-User-Id": "farmer-b"})
    assert r_b.status_code == 404

    r_b_del = client.delete(f"/api/cases/{case_id}", headers={"X-User-Id": "farmer-b"})
    assert r_b_del.status_code == 404

    # Chat updates the structured case
    r_chat = client.post(
        f"/api/cases/{case_id}/chat",
        json={"message": "আমার রুই মাছে লাল দাগ আর ঘা দেখা যাচ্ছে", "language": "bn"},
        headers={"X-User-Id": "farmer-a"},
    )
    assert r_chat.status_code == 200
    assert "text/event-stream" in r_chat.headers["content-type"]

    # Verify facts saved
    r_get = client.get(f"/api/cases/{case_id}", headers={"X-User-Id": "farmer-a"})
    assert r_get.status_code == 200
    data = r_get.json()
    assert any("Rohu" in s for s in data["case"]["species"])
    assert len(data["messages"]) == 2

    # Report works
    r_rep = client.get(f"/api/cases/{case_id}/report", headers={"X-User-Id": "farmer-a"})
    assert r_rep.status_code == 200
    assert r_rep.json()["case_id"] == case_id

    # Cleanup
    r_del = client.delete(f"/api/cases/{case_id}", headers={"X-User-Id": "farmer-a"})
    assert r_del.status_code == 200


def test_upload_validation_and_image_quality():
    r = client.post("/api/cases", json={"language": "en"}, headers={"X-User-Id": "farmer-img"})
    case_id = r.json()["id"]

    # Reject non-image
    bad = client.post(
        f"/api/cases/{case_id}/photos",
        files={"file": ("evil.txt", b"not an image", "text/plain")},
        headers={"X-User-Id": "farmer-img"},
    )
    assert bad.status_code == 400

    # Accept valid PNG (dark/flat image will be flagged as low quality, not crashed)
    buf = io.BytesIO()
    img = Image.new("RGB", (320, 240), color=(20, 20, 20))
    img.save(buf, format="PNG")
    buf.seek(0)
    ok = client.post(
        f"/api/cases/{case_id}/photos",
        files={"file": ("rohu.png", buf.getvalue(), "image/png")},
        headers={"X-User-Id": "farmer-img"},
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body["quality_ok"] is False
    assert "image_too_dark" in body["quality_issues"]

    client.delete(f"/api/cases/{case_id}", headers={"X-User-Id": "farmer-img"})
