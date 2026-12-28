from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Literal
from uuid import uuid4

from pydantic import BaseModel, Field


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class FactSource(str, Enum):
    FARMER_REPORTED = "farmer_reported"
    PHOTO_SEEN = "photo_seen"
    INFERRED = "inferred"


class UrgencyLevel(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class StructuredFact(BaseModel):
    field: str
    value: Any
    source: FactSource = FactSource.FARMER_REPORTED
    recorded_at: str = Field(default_factory=utc_now_iso)


class WaterReadings(BaseModel):
    dissolved_oxygen_mg_l: float | None = None
    ammonia_mg_l: float | None = None
    ph: float | None = None
    temperature_c: float | None = None
    recent_rain: bool | None = None
    water_color: str | None = None
    notes: str | None = None


class PhotoFinding(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid4()))
    filename: str
    content_type: str
    size_bytes: int
    quality_ok: bool
    quality_issues: list[str] = Field(default_factory=list)
    metrics: dict[str, float] = Field(default_factory=dict)
    visible_signs: list[str] = Field(default_factory=list)
    cannot_see: list[str] = Field(default_factory=list)
    possible_explanations: list[str] = Field(default_factory=list)
    model_used: str = "image-quality-check-only"
    classifier_status: str = "experimental_not_validated"
    uploaded_at: str = Field(default_factory=utc_now_iso)
    url: str = ""


class PossibleCondition(BaseModel):
    name: str
    name_bn: str
    category: Literal["disease", "water_quality", "management", "parasite", "unknown"] = "disease"
    evidence_for: list[str] = Field(default_factory=list)
    evidence_against: list[str] = Field(default_factory=list)
    missing_info: list[str] = Field(default_factory=list)
    citations: list[str] = Field(default_factory=list)
    note: str = ""


class UrgencyResult(BaseModel):
    level: UrgencyLevel = UrgencyLevel.LOW
    reasons: list[str] = Field(default_factory=list)
    immediate_actions_bn: list[str] = Field(default_factory=list)
    immediate_actions_en: list[str] = Field(default_factory=list)
    refer_immediately: bool = False


class CaseState(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid4()))
    owner_id: str = "guest"
    title: str = "নতুন কেস"
    language: Literal["bn", "en"] = "bn"
    species: list[str] = Field(default_factory=list)
    symptoms: list[str] = Field(default_factory=list)
    affected_count: str | None = None
    death_count: str | None = None
    death_trend: Literal["none", "slow", "rapid", "sudden_mass", "unknown"] = "unknown"
    duration: str | None = None
    stocking_info: str | None = None
    feed_info: str | None = None
    new_fish_added: bool | None = None
    water_readings: WaterReadings = Field(default_factory=WaterReadings)
    facts: list[StructuredFact] = Field(default_factory=list)
    photos: list[PhotoFinding] = Field(default_factory=list)
    possible_conditions: list[PossibleCondition] = Field(default_factory=list)
    unknowns: list[str] = Field(default_factory=list)
    urgency: UrgencyResult = Field(default_factory=UrgencyResult)
    created_at: str = Field(default_factory=utc_now_iso)
    updated_at: str = Field(default_factory=utc_now_iso)


class ChatMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid4()))
    case_id: str
    role: Literal["user", "assistant", "system"]
    content: str
    quick_replies: list[str] = Field(default_factory=list)
    citations: list[dict[str, str]] = Field(default_factory=list)
    tool_calls: list[str] = Field(default_factory=list)
    photo_id: str | None = None
    created_at: str = Field(default_factory=utc_now_iso)


class KnowledgeEntry(BaseModel):
    id: str
    title: str
    title_bn: str
    category: str
    species: list[str]
    summary: str
    summary_bn: str
    key_signs: list[str]
    water_factors: list[str]
    source_name: str
    source_url: str
    source_date: str
    license: str
    review_status: Literal["not_yet_expert_reviewed", "expert_reviewed"] = "not_yet_expert_reviewed"
    tags: list[str] = Field(default_factory=list)


class CaseReport(BaseModel):
    case_id: str
    generated_at: str = Field(default_factory=utc_now_iso)
    title: str
    language: Literal["bn", "en"]
    urgency: UrgencyResult
    summary: str
    species: list[str]
    symptoms: list[str]
    affected_count: str | None
    death_count: str | None
    water_readings: WaterReadings
    photos: list[PhotoFinding]
    possible_conditions: list[PossibleCondition]
    unknowns: list[str]
    next_steps: list[str]
    disclaimer: str
    citations: list[dict[str, str]] = Field(default_factory=list)


class CreateCaseRequest(BaseModel):
    language: Literal["bn", "en"] = "bn"
    title: str | None = None


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    language: Literal["bn", "en"] = "bn"
    photo_id: str | None = None
