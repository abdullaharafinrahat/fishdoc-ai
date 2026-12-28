from __future__ import annotations

from .db import db
from .knowledge import search_knowledge
from .llm_provider import (
    build_possible_conditions,
    compute_unknowns,
    extract_facts_from_text,
    get_llm_provider,
)
from .models import CaseReport, CaseState, ChatMessage, PhotoFinding, utc_now_iso
from .safety import SAFE_REFERRAL_BN, SAFE_REFERRAL_EN, sanitize_assistant_text, sanitize_untrusted_text
from .urgency import check_urgency


def make_report(case: CaseState) -> CaseReport:
    """Build a structured, printable report from the stored case (source of truth)."""
    lang = case.language
    disclaimer = SAFE_REFERRAL_BN if lang == "bn" else SAFE_REFERRAL_EN

    if lang == "bn":
        summary = (
            f"এই কেসে {len(case.symptoms)}টি লক্ষণ, {len(case.photos)}টি ছবি এবং "
            f"{len(case.possible_conditions)}টি সম্ভাব্য কারণ নথিভুক্ত আছে। "
            f"জরুরি মাত্রা: {case.urgency.level.value.upper()}।"
        )
        next_steps = list(case.urgency.immediate_actions_bn) or [
            "নিকটস্থ উপজেলা মৎস্য কর্মকর্তার সাথে এই রিপোর্টটি শেয়ার করুন।",
            "সম্ভব হলে পুকুরের পানির অক্সিজেন, pH ও অ্যামোনিয়া পরীক্ষা করুন।",
            "অ্যান্টিবায়োটিক বা রাসায়নিক ব্যবহারের আগে বিশেষজ্ঞের পরামর্শ নিন।",
        ]
    else:
        summary = (
            f"This case records {len(case.symptoms)} symptom(s), {len(case.photos)} photo(s), and "
            f"{len(case.possible_conditions)} possible explanation(s). "
            f"Urgency level: {case.urgency.level.value.upper()}."
        )
        next_steps = list(case.urgency.immediate_actions_en) or [
            "Share this report with your local Upazila Fisheries Officer.",
            "Test pond dissolved oxygen, pH, and ammonia if possible.",
            "Consult a specialist before applying any antibiotic or chemical.",
        ]

    citations: list[dict[str, str]] = []
    seen_urls: set[str] = set()
    for c in case.possible_conditions:
        for url in c.citations:
            if url not in seen_urls:
                seen_urls.add(url)
                citations.append({"title": c.name_bn if lang == "bn" else c.name, "url": url})

    return CaseReport(
        case_id=case.id,
        title=case.title,
        language=lang,
        urgency=case.urgency,
        summary=summary,
        species=case.species,
        symptoms=case.symptoms,
        affected_count=case.affected_count,
        death_count=case.death_count,
        water_readings=case.water_readings,
        photos=case.photos,
        possible_conditions=case.possible_conditions,
        unknowns=case.unknowns,
        next_steps=next_steps,
        disclaimer=disclaimer,
        citations=citations,
    )


async def run_investigation_turn(
    case: CaseState,
    user_message: str,
    photo_id: str | None = None,
) -> tuple[CaseState, ChatMessage, list[str]]:
    """Single assistant orchestrating the 5 tools against the structured case."""
    tool_calls: list[str] = []
    clean_input = sanitize_untrusted_text(user_message)

    # Save user message first so it is never lost
    user_msg = ChatMessage(case_id=case.id, role="user", content=clean_input, photo_id=photo_id)
    db.add_message(user_msg)

    # 1. update_case
    tool_calls.append("update_case")
    extract_facts_from_text(case, clean_input)

    # Set a helpful title from the first real message
    if case.title in ("নতুন কেস", "New Case"):
        short = clean_input[:40].strip()
        if short:
            case.title = short + ("..." if len(clean_input) > 40 else "")

    # 2. check_urgency (fixed code-based rules, always first)
    tool_calls.append("check_urgency")
    case.urgency = check_urgency(case, clean_input)

    # 3. search_knowledge
    tool_calls.append("search_knowledge")
    kb_query = " ".join([clean_input, *case.symptoms, *case.species])
    knowledge_hits = search_knowledge(kb_query, limit=3)

    # Update structured hypotheses & unknowns
    case.possible_conditions = build_possible_conditions(case, knowledge_hits)
    case.unknowns = compute_unknowns(case)
    case.updated_at = utc_now_iso()

    latest_photo: PhotoFinding | None = None
    if photo_id:
        for p in case.photos:
            if p.id == photo_id:
                latest_photo = p
                tool_calls.append("analyze_image")
                break

    # 4. Generate reply via provider interface (Gemini 3.5 Flash-Lite or local fallback)
    provider = get_llm_provider()
    result = await provider.generate_investigation_reply(case, clean_input, knowledge_hits, latest_photo)

    # 5. Enforce safety rules in code
    safe_reply, safety_flags = sanitize_assistant_text(result["reply"], language=case.language)
    if safety_flags:
        tool_calls.append("safety_guardrail")

    db.save_case(case)

    assistant_msg = ChatMessage(
        case_id=case.id,
        role="assistant",
        content=safe_reply,
        quick_replies=result.get("quick_replies", []),
        citations=result.get("citations", []),
        tool_calls=tool_calls,
    )
    db.add_message(assistant_msg)

    return case, assistant_msg, tool_calls
