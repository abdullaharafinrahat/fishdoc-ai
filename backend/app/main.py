from __future__ import annotations

import json
import time
from collections import defaultdict
from pathlib import Path
from typing import AsyncGenerator
from uuid import uuid4

from fastapi import Depends, FastAPI, File, Header, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse

from .assistant import make_report, run_investigation_turn
from .config import settings
from .db import db
from .image_quality import check_image_quality
from .knowledge import list_all_knowledge, search_knowledge
from .llm_provider import get_llm_provider
from .models import CaseReport, CaseState, ChatMessage, ChatRequest, CreateCaseRequest, PhotoFinding, utc_now_iso

app = FastAPI(title="FishDoc AI API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",")] if settings.cors_origins else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Simple in-memory rate limiter (per owner/IP per minute)
_rate_buckets: dict[str, list[float]] = defaultdict(list)

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}


def get_owner_id(x_user_id: str | None = Header(default=None)) -> str:
    """Guest mode by default; scoped by header/session ID so each user's cases stay private."""
    raw = (x_user_id or "guest").strip()
    if len(raw) > 80:
        raise HTTPException(status_code=400, detail="Invalid user identifier")
    return raw or "guest"


def check_rate_limit(request: Request, owner_id: str) -> None:
    key = f"{owner_id}:{request.client.host if request.client else 'unknown'}"
    now = time.time()
    window = [t for t in _rate_buckets[key] if now - t < 60.0]
    if len(window) >= settings.rate_limit_per_minute:
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Please wait a moment.")
    window.append(now)
    _rate_buckets[key] = window


@app.get("/api/health")
def health() -> dict[str, object]:
    provider = get_llm_provider()
    return {
        "status": "ok",
        "service": settings.app_name,
        "provider_mode": provider.mode,
        "model_id": settings.gemini_model_id,
        "thinking_level": settings.gemini_thinking_level,
        "custom_rohu_classifier": "unavailable_experimental",
    }


@app.get("/api/cases", response_model=list[CaseState])
def list_cases(owner_id: str = Depends(get_owner_id)) -> list[CaseState]:
    return db.list_cases(owner_id)


@app.post("/api/cases", response_model=CaseState)
def create_case(payload: CreateCaseRequest, owner_id: str = Depends(get_owner_id)) -> CaseState:
    default_title = "নতুন কেস" if payload.language == "bn" else "New Case"
    case = CaseState(
        owner_id=owner_id,
        language=payload.language,
        title=payload.title or default_title,
    )
    return db.save_case(case)


@app.get("/api/cases/{case_id}")
def get_case(case_id: str, owner_id: str = Depends(get_owner_id)) -> dict[str, object]:
    case = db.get_case(case_id, owner_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    messages = db.list_messages(case_id)
    return {"case": case, "messages": messages}


@app.delete("/api/cases/{case_id}")
def delete_case(case_id: str, owner_id: str = Depends(get_owner_id)) -> dict[str, bool]:
    deleted = db.delete_case(case_id, owner_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Case not found")
    return {"deleted": True}


@app.delete("/api/user/data")
def delete_all_user_data(owner_id: str = Depends(get_owner_id)) -> dict[str, object]:
    count = db.delete_all_for_owner(owner_id)
    return {"deleted_cases": count, "owner_id": owner_id}


@app.post("/api/cases/{case_id}/chat")
async def chat_turn(
    case_id: str,
    payload: ChatRequest,
    request: Request,
    owner_id: str = Depends(get_owner_id),
) -> StreamingResponse:
    check_rate_limit(request, owner_id)
    case = db.get_case(case_id, owner_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    case.language = payload.language

    updated_case, assistant_msg, tool_calls = await run_investigation_turn(
        case=case,
        user_message=payload.message,
        photo_id=payload.photo_id,
    )

    async def event_stream() -> AsyncGenerator[str, None]:
        # Emit tool events and stream text chunks smoothly
        yield f"data: {json.dumps({'type': 'meta', 'tool_calls': tool_calls, 'case': updated_case.model_dump()}, ensure_ascii=False)}\n\n"
        text = assistant_msg.content
        chunk_size = 24
        for i in range(0, len(text), chunk_size):
            yield f"data: {json.dumps({'type': 'delta', 'text': text[i:i+chunk_size]}, ensure_ascii=False)}\n\n"
        yield f"data: {json.dumps({'type': 'done', 'message': assistant_msg.model_dump(), 'case': updated_case.model_dump()}, ensure_ascii=False)}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@app.post("/api/cases/{case_id}/photos", response_model=PhotoFinding)
async def upload_photo(
    case_id: str,
    request: Request,
    file: UploadFile = File(...),
    owner_id: str = Depends(get_owner_id),
) -> PhotoFinding:
    check_rate_limit(request, owner_id)
    case = db.get_case(case_id, owner_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")

    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=400, detail="Only JPEG, PNG, and WebP images are allowed.")

    image_bytes = await file.read()
    if len(image_bytes) == 0 or len(image_bytes) > settings.max_upload_bytes:
        raise HTTPException(status_code=400, detail="Image size exceeds allowed limit (8 MB).")

    quality_ok, issues, metrics = check_image_quality(image_bytes)
    ext = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}[content_type]
    photo_id = str(uuid4())
    safe_name = f"{photo_id}{ext}"
    dest = settings.uploads_dir / safe_name
    dest.write_bytes(image_bytes)

    provider = get_llm_provider()
    vision = await provider.analyze_photo_bytes(image_bytes, content_type, case.language)

    finding = PhotoFinding(
        id=photo_id,
        filename=file.filename or safe_name,
        content_type=content_type,
        size_bytes=len(image_bytes),
        quality_ok=quality_ok,
        quality_issues=issues,
        metrics=metrics,
        visible_signs=vision.get("visible_signs", []),
        cannot_see=vision.get("cannot_see", []),
        possible_explanations=vision.get("possible_explanations", []),
        model_used=vision.get("model_used", "local-quality-check-only"),
        classifier_status="experimental_not_validated",
        url=f"/api/uploads/{safe_name}",
    )

    case.photos.append(finding)
    case.updated_at = utc_now_iso()
    db.save_case(case)
    return finding


@app.get("/api/uploads/{filename}")
def get_upload(filename: str) -> FileResponse:
    # Prevent path traversal
    safe = Path(filename).name
    path = settings.uploads_dir / safe
    if not path.exists() or not path.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    return FileResponse(str(path))


@app.get("/api/cases/{case_id}/report", response_model=CaseReport)
def get_case_report(case_id: str, owner_id: str = Depends(get_owner_id)) -> CaseReport:
    case = db.get_case(case_id, owner_id)
    if not case:
        raise HTTPException(status_code=404, detail="Case not found")
    return make_report(case)


@app.get("/api/knowledge")
def get_knowledge(q: str | None = None) -> list[dict[str, object]]:
    entries = search_knowledge(q, limit=10) if q else list_all_knowledge()
    return [e.model_dump() for e in entries]
