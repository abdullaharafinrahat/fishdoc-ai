from __future__ import annotations

import base64
import json
import re
from typing import Any

import httpx

from .config import settings
from .models import (
    CaseState,
    FactSource,
    KnowledgeEntry,
    PhotoFinding,
    PossibleCondition,
    StructuredFact,
    UrgencyLevel,
)


class LLMProviderInterface:
    """Swappable language & vision provider interface."""

    mode: str = "unknown"

    async def generate_investigation_reply(
        self,
        case: CaseState,
        user_message: str,
        knowledge_hits: list[KnowledgeEntry],
        latest_photo: PhotoFinding | None = None,
    ) -> dict[str, Any]:
        raise NotImplementedError

    async def analyze_photo_bytes(
        self,
        image_bytes: bytes,
        content_type: str,
        language: str,
    ) -> dict[str, Any]:
        raise NotImplementedError


def extract_facts_from_text(case: CaseState, text: str) -> list[StructuredFact]:
    """Extract structured facts from Bangla or English farmer text (including informal phrasing)."""
    low = text.lower()
    new_facts: list[StructuredFact] = []

    def add_species(sp: str) -> None:
        if sp not in case.species:
            case.species.append(sp)
            new_facts.append(StructuredFact(field="species", value=sp, source=FactSource.FARMER_REPORTED))

    def add_symptom(sym: str) -> None:
        if sym not in case.symptoms:
            case.symptoms.append(sym)
            new_facts.append(StructuredFact(field="symptom", value=sym, source=FactSource.FARMER_REPORTED))

    # Species
    if any(k in low for k in ["rohu", "rui", "রুই", "রুহু"]):
        add_species("Rohu (রুই)")
    if any(k in low for k in ["catla", "katla", "কাতলা", "কাতল"]):
        add_species("Catla (কাতলা)")
    if any(k in low for k in ["mrigal", "মৃগেল"]):
        add_species("Mrigal (মৃগেল)")
    if any(k in low for k in ["silver carp", "সিলভার কার্প", "সিলভার"]):
        add_species("Silver Carp (সিলভার কার্প)")
    if any(k in low for k in ["grass carp", "গ্রাস কার্প"]):
        add_species("Grass Carp (গ্রাস কার্প)")
    if any(k in low for k in ["pangus", "pangas", "পাঙ্গাস", "পাংগাস"]):
        add_species("Pangus (পাঙ্গাস)")
    if any(k in low for k in ["tilapia", "তেলাপিয়া", "তেলাপিয়া"]):
        add_species("Tilapia (তেলাপিয়া)")

    # Symptoms (including informal/colloquial Bangla)
    if any(k in low for k in ["gasp", "gulp", "surface", "air", "ভাস", "হাঁপা", "খাবি", "বাতাস", "মুখ উপরে"]):
        add_symptom("Gasping at surface (পানির উপরে উঠে হাঁপানো)")
    if any(k in low for k in ["red spot", "reddish", "blood", "লাল দাগ", "লালচে", "রক্ত"]):
        add_symptom("Red spots / hemorrhages (লাল দাগ / রক্তক্ষরণ)")
    if any(k in low for k in ["ulcer", "sore", "lesion", "wound", "ঘা", "ক্ষত"]):
        add_symptom("Ulcers / sores (ঘা / ক্ষত)")
    if any(k in low for k in ["gill", "ফুলকা"]):
        add_symptom("Gill issue / pale or rotting gills (ফুলকায় সমস্যা / পচা)")
    if any(k in low for k in ["fin rot", "frayed fin", "পাখনা", "লেজ পচা"]):
        add_symptom("Fin rot / white margins (পাখনা পচা / সাদা কিনারা)")
    if any(k in low for k in ["pop eye", "pop-eye", "swollen eye", "চোখ ফোলা", "চোখ বের"]):
        add_symptom("Pop-eye / swollen eye (চোখ ফুলে যাওয়া)")
    if any(k in low for k in ["not eating", "no appetite", "খাবার খাচ্ছে না", "খায় না", "খাচ্ছে না"]):
        add_symptom("Reduced appetite (খাবার কম খাওয়া)")

    # Death trend
    if any(k in low for k in ["sudden death", "mass death", "many dead", "হঠাৎ মারা", "অনেক মারা", "শত শত", "মরতাছে", "মারা যাচ্ছে"]):
        case.death_trend = "sudden_mass"
        new_facts.append(StructuredFact(field="death_trend", value="sudden_mass", source=FactSource.FARMER_REPORTED))
    elif any(k in low for k in ["rising", "more dead", "বাড়ছে", "বাড়ছে"]):
        case.death_trend = "rapid"
        new_facts.append(StructuredFact(field="death_trend", value="rapid", source=FactSource.FARMER_REPORTED))

    # Numeric counts
    m_dead = re.search(r"(\d+)\s*(টি|টা)?\s*(মাছ)?\s*(মারা|মরেছে|dead)", text, flags=re.IGNORECASE)
    if m_dead:
        case.death_count = m_dead.group(1)
        new_facts.append(StructuredFact(field="death_count", value=case.death_count, source=FactSource.FARMER_REPORTED))

    # Water readings
    if any(k in low for k in ["rain", "cloudy", "বৃষ্টি", "মেঘলা"]):
        case.water_readings.recent_rain = True
        new_facts.append(StructuredFact(field="recent_rain", value=True, source=FactSource.FARMER_REPORTED))

    m_do = re.search(r"(?:do|oxygen|অক্সিজেন)\s*[:=]?\s*(\d+(?:\.\d+)?)", text, flags=re.IGNORECASE)
    if m_do:
        case.water_readings.dissolved_oxygen_mg_l = float(m_do.group(1))
        new_facts.append(StructuredFact(field="dissolved_oxygen_mg_l", value=case.water_readings.dissolved_oxygen_mg_l, source=FactSource.FARMER_REPORTED))

    m_ph = re.search(r"ph\s*[:=]?\s*(\d+(?:\.\d+)?)", text, flags=re.IGNORECASE)
    if m_ph:
        case.water_readings.ph = float(m_ph.group(1))
        new_facts.append(StructuredFact(field="ph", value=case.water_readings.ph, source=FactSource.FARMER_REPORTED))

    m_temp = re.search(r"(?:temp|তাপমাত্রা)\s*[:=]?\s*(\d+(?:\.\d+)?)", text, flags=re.IGNORECASE)
    if m_temp:
        case.water_readings.temperature_c = float(m_temp.group(1))
        new_facts.append(StructuredFact(field="temperature_c", value=case.water_readings.temperature_c, source=FactSource.FARMER_REPORTED))

    m_nh3 = re.search(r"(?:ammonia|nh3|অ্যামোনিয়া)\s*[:=]?\s*(\d+(?:\.\d+)?)", text, flags=re.IGNORECASE)
    if m_nh3:
        case.water_readings.ammonia_mg_l = float(m_nh3.group(1))
        new_facts.append(StructuredFact(field="ammonia_mg_l", value=case.water_readings.ammonia_mg_l, source=FactSource.FARMER_REPORTED))

    if any(k in low for k in ["new fish", "নতুন মাছ", "নতুন পোনা"]):
        case.new_fish_added = True
        new_facts.append(StructuredFact(field="new_fish_added", value=True, source=FactSource.FARMER_REPORTED))

    case.facts.extend(new_facts)
    return new_facts


def build_possible_conditions(case: CaseState, knowledge_hits: list[KnowledgeEntry]) -> list[PossibleCondition]:
    sym_text = " ".join(case.symptoms).lower()
    conditions: list[PossibleCondition] = []

    if "gasping" in sym_text or case.water_readings.dissolved_oxygen_mg_l is not None and case.water_readings.dissolved_oxygen_mg_l < 4.0:
        conditions.append(
            PossibleCondition(
                name="Low Dissolved Oxygen (Water Quality)",
                name_bn="পুকুরে অক্সিজেনের অভাব (পানির মান)",
                category="water_quality",
                evidence_for=["Fish gasping at surface reported"] if "gasping" in sym_text else ["Low DO reading"],
                evidence_against=[],
                missing_info=["Time of day when gasping happens (early morning vs afternoon)", "Exact DO reading if available"],
                citations=["https://rr-asia.woah.org/app/uploads/2024/04/bangradesh_qaadr-1-4q_2023.pdf"],
                note="Always check water quality before assuming infectious disease.",
            )
        )

    if any(k in sym_text for k in ["red spot", "ulcer", "ঘা", "লাল"]):
        conditions.append(
            PossibleCondition(
                name="Epizootic Ulcerative Syndrome (EUS)",
                name_bn="ক্ষত রোগ (EUS)",
                category="disease",
                evidence_for=["Red spots or ulcerative sores reported"],
                evidence_against=["Season/water temperature not yet confirmed"] if case.water_readings.temperature_c is None else [],
                missing_info=["Clear close-up photo of lesion (optional)", "Water temperature and recent rain/runoff"],
                citations=["https://rr-asia.woah.org/app/uploads/2024/04/bangradesh_qaadr-1-4q_2023.pdf"],
                note="Cannot be confirmed without laboratory/PCR testing.",
            )
        )
        conditions.append(
            PossibleCondition(
                name="Bacterial Red Disease (Aeromonas sp.)",
                name_bn="ব্যাকটেরিয়াজনিত লাল দাগ রোগ (Aeromonas)",
                category="disease",
                evidence_for=["Red spots / hemorrhages on body reported"],
                evidence_against=[],
                missing_info=["Whether eyes are swollen or fins are frayed", "Recent pond sludge / feeding load"],
                citations=["http://ggfjournals.com/assets/uploads/MIN-412(48-53)_FINAL_(OK).pdf"],
                note="Requires fisheries officer verification before any treatment.",
            )
        )

    if any(k in sym_text for k in ["gill", "fin", "ফুলকা", "পাখনা"]):
        conditions.append(
            PossibleCondition(
                name="Bacterial Gill Disease / Fin Rot",
                name_bn="ফুলকা ও পাখনা পচা রোগ",
                category="disease",
                evidence_for=["Gill or fin abnormality reported"],
                evidence_against=[],
                missing_info=["Color of gills (pale, dark, mucus-covered)", "Pond bottom sludge condition"],
                citations=[
                    "https://saulibrary.edu.bd/daatj/public/uploads/JBAU_2009_01_07_27_Volume%207_J.%20Bangladesh%20Agril.%20Univ.%207(1):%20157%E2%80%93162,%202009%20ISSN%201810-3030.pdf"
                ],
                note="Check dissolved oxygen and organic waste alongside gill symptoms.",
            )
        )

    if not conditions:
        conditions.append(
            PossibleCondition(
                name="Insufficient information (Cannot tell yet)",
                name_bn="এখনো নিশ্চিত হওয়া যাচ্ছে না (আরও তথ্য প্রয়োজন)",
                category="unknown",
                evidence_for=[],
                evidence_against=[],
                missing_info=["Visible body/gill/fin signs", "Number of affected or dead fish", "Recent weather or water changes"],
                citations=[k.source_url for k in knowledge_hits[:1]],
                note="It is safe and valid to say we cannot tell yet.",
            )
        )

    return conditions


def compute_unknowns(case: CaseState) -> list[str]:
    unknowns: list[str] = []
    if not case.species:
        unknowns.append("মাছের প্রজাতি (কোন কোন মাছ আক্রান্ত) / Affected species")
    if not case.symptoms:
        unknowns.append("দৃশ্যমান লক্ষণ (ঘা, লাল দাগ, ফুলকা পচা বা হাঁপানো) / Visible signs")
    if not case.death_count and case.death_trend == "unknown":
        unknowns.append("কয়টি মাছ মারা গেছে বা মৃত্যু বাড়ছে কি না / Mortality count & trend")
    if case.water_readings.dissolved_oxygen_mg_l is None and case.water_readings.recent_rain is None:
        unknowns.append("পানির অবস্থা (অক্সিজেন, রং, সম্প্রতি বৃষ্টি বা মেঘলা আবহাওয়া) / Water & weather")
    if case.new_fish_added is None:
        unknowns.append("সম্প্রতি নতুন মাছ/পোনা ছাড়া হয়েছে কি না / Recent stocking")
    return unknowns


class LocalInvestigationProvider(LLMProviderInterface):
    """Deterministic fallback investigation engine used when GEMINI_API_KEY is not configured."""

    mode = "local_fallback"

    async def generate_investigation_reply(
        self,
        case: CaseState,
        user_message: str,
        knowledge_hits: list[KnowledgeEntry],
        latest_photo: PhotoFinding | None = None,
    ) -> dict[str, Any]:
        lang = case.language
        lines: list[str] = []
        quick_replies: list[str] = []

        # 1. Urgency first
        if case.urgency.level in (UrgencyLevel.CRITICAL, UrgencyLevel.HIGH):
            if lang == "bn":
                lines.append("⚠️ **জরুরি সতর্কতা:** আপনার বর্ণনা অনুযায়ী এটি জরুরি পরিস্থিতি হতে পারে।")
                for a in case.urgency.immediate_actions_bn:
                    lines.append(f"- {a}")
            else:
                lines.append("⚠️ **Urgent Alert:** Based on what you shared, this needs immediate attention.")
                for a in case.urgency.immediate_actions_en:
                    lines.append(f"- {a}")

        # 2. Acknowledge photo if just uploaded
        if latest_photo is not None:
            if not latest_photo.quality_ok:
                if lang == "bn":
                    lines.append(
                        f"\n📷 **ছবি যাচাই:** ছবিটি পরিষ্কার নয় ({', '.join(latest_photo.quality_issues)})। "
                        "দিনের আলোয় মাছের শরীর বা ফুলকার কাছ থেকে পরিষ্কার ছবি দিলে ভালো হয়—তবে ছবি ছাড়াও আমরা তদন্ত চালিয়ে যেতে পারি।"
                    )
                else:
                    lines.append(
                        f"\n📷 **Photo Check:** This image has quality issues ({', '.join(latest_photo.quality_issues)}). "
                        "A clearer daylight close-up would help, or we can continue without a photo."
                    )
            else:
                if lang == "bn":
                    lines.append(
                        "\n📷 **ছবি গ্রহণ করা হয়েছে:** ছবির মান ভালো আছে। "
                        "নোট: এখন `GEMINI_API_KEY` সেট করা নেই বলে ছবির স্বয়ংক্রিয় ভিশন বিশ্লেষণ সীমিত অবস্থায় আছে এবং কাস্টম রোহু ক্লাসিফায়ারটি এখনো পরীক্ষামূলক পর্যায়ে নেই।"
                    )
                else:
                    lines.append(
                        "\n📷 **Photo received:** Image quality check passed. "
                        "Note: `GEMINI_API_KEY` is not set in this environment, so live Gemini Vision screening is offline and no validated custom Rohu classifier is deployed yet."
                    )

        # 3. Summarize possible conditions cautiously
        if case.possible_conditions:
            top = case.possible_conditions[0]
            if lang == "bn":
                lines.append(f"\n**সম্ভাব্য কারণসমূহ (চূড়ান্ত রোগ নির্ণয় নয়):**")
                for c in case.possible_conditions[:2]:
                    ev = ", ".join(c.evidence_for) if c.evidence_for else "তথ্য এখনো কম"
                    lines.append(f"- **{c.name_bn}** — পক্ষে প্রমাণ: {ev}।")
            else:
                lines.append(f"\n**Possible explanations (not a confirmed diagnosis):**")
                for c in case.possible_conditions[:2]:
                    ev = ", ".join(c.evidence_for) if c.evidence_for else "Limited evidence so far"
                    lines.append(f"- **{c.name}** — Evidence for: {ev}.")

        # 4. Ask 1-2 highest-value follow-up questions with quick replies
        if not case.symptoms:
            if lang == "bn":
                lines.append("\nসবচেয়ে ভালোভাবে বুঝতে সাহায্য করুন: **মাছের শরীরে কোনো দৃশ্যমান লক্ষণ আছে কি?** (যেমন: লাল দাগ, ঘা/ক্ষত, ফুলকা পচা, নাকি পানির উপরে উঠে হাঁপাচ্ছে?)")
                quick_replies = ["মাছ পানির উপরে হাঁপাচ্ছে", "শরীরে লাল দাগ বা ঘা আছে", "ফুলকা বা পাখনা পচা", "শুধু খাবার কম খাচ্ছে"]
            else:
                lines.append("\nTo narrow this down: **What visible signs do you see on the fish?**")
                quick_replies = ["Fish gasping at surface", "Red spots or ulcers", "Gill or fin rot", "Only reduced appetite"]
        elif case.water_readings.dissolved_oxygen_mg_l is None and case.water_readings.recent_rain is None:
            if lang == "bn":
                lines.append("\n**সম্প্রতি কি বৃষ্টি বা মেঘলা আবহাওয়া ছিল, অথবা পুকুরের পানির রং/গন্ধ বদলেছে?** (পানির মান যাচাই করা খুব জরুরি।)")
                quick_replies = ["হ্যাঁ, সম্প্রতি বৃষ্টি হয়েছে", "আবহাওয়া স্বাভাবিক, পানি সবুজ/ঘোলা", "পানির রং কালচে বা দুর্গন্ধ", "জানি না"]
            else:
                lines.append("\n**Has there been recent rain or cloudy weather, or any change in pond water color/smell?**")
                quick_replies = ["Yes, recent rain/cloudy", "Normal weather, murky water", "Dark water or bad smell", "Not sure"]
        elif case.death_count is None and case.death_trend == "unknown":
            if lang == "bn":
                lines.append("\n**গত ২-৩ দিনে কয়টি মাছ মারা গেছে এবং এটি কি প্রতিদিন বাড়ছে?**")
                quick_replies = ["কোনো মাছ মারা যায়নি", "অল্প কয়েকটি (১-৫টি)", "অনেক মাছ মারা যাচ্ছে", "মৃত্যুহার দ্রুত বাড়ছে"]
            else:
                lines.append("\n**How many fish have died in the last 2–3 days, and is the number increasing?**")
                quick_replies = ["No deaths so far", "A few (1–5 fish)", "Many fish dying", "Deaths increasing rapidly"]
        else:
            if lang == "bn":
                lines.append("\n**ডান পাশের কেস প্যানেলে** এখন পর্যন্ত সংগৃহীত তথ্য ও প্রিন্টযোগ্য রিপোর্ট দেখতে পারবেন। চাইলে একটি পরিষ্কার ছবি যোগ করতে পারেন (বাধ্যতামূলক নয়), অথবা আপনার কোনো প্রশ্ন থাকলে জিজ্ঞাসা করুন।")
                quick_replies = ["প্রিন্টযোগ্য রিপোর্ট তৈরি করুন", "কেন এমন মনে করছেন?", "নতুন পোনা ছাড়া হয়েছিল"]
            else:
                lines.append("\nYou can view the live structured case and printable report in the **right panel**. You may also attach a photo (optional) or ask why these possibilities are listed.")
                quick_replies = ["Make printable report", "Why do you think that?", "New fish were added recently"]

        citations = [
            {"title": k.title_bn if lang == "bn" else k.title, "url": k.source_url, "source": k.source_name}
            for k in knowledge_hits[:2]
        ]

        return {
            "reply": "\n".join(lines).strip(),
            "quick_replies": quick_replies,
            "citations": citations,
        }

    async def analyze_photo_bytes(
        self,
        image_bytes: bytes,
        content_type: str,
        language: str,
    ) -> dict[str, Any]:
        if language == "bn":
            return {
                "visible_signs": ["ছবি গ্রহণ করা হয়েছে; লাইভ ভিশন মডেলের জন্য GEMINI_API_KEY প্রয়োজন।"],
                "cannot_see": ["মাছের ফুলকার ভেতরের অংশ", "পানির রাসায়নিক মান (অক্সিজেন, অ্যামোনিয়া, pH)", "অণুজীব/পরজীবী"],
                "possible_explanations": ["ছবি থেকে চূড়ান্ত রোগ নির্ণয় করা সম্ভব নয়; লক্ষণ ও পানির তথ্য একসাথে যাচাই করতে হবে।"],
                "model_used": "local-quality-check-only",
            }
        return {
            "visible_signs": ["Photo received; live Gemini Vision screening requires GEMINI_API_KEY."],
            "cannot_see": ["Internal gill filaments", "Water chemistry (DO, ammonia, pH)", "Microscopic pathogens"],
            "possible_explanations": ["Cannot confirm disease from a photo alone; combine with symptoms and water checks."],
            "model_used": "local-quality-check-only",
        }


class GeminiProvider(LLMProviderInterface):
    """Official Gemini API REST provider configured for gemini-3.5-flash-lite."""

    mode = "gemini_live"

    def __init__(self, api_key: str, model_id: str, thinking_level: str = "minimal") -> None:
        self.api_key = api_key
        self.model_id = model_id
        self.thinking_level = thinking_level
        self.fallback = LocalInvestigationProvider()

    @property
    def _endpoint(self) -> str:
        return f"https://generativelanguage.googleapis.com/v1beta/models/{self.model_id}:generateContent?key={self.api_key}"

    async def generate_investigation_reply(
        self,
        case: CaseState,
        user_message: str,
        knowledge_hits: list[KnowledgeEntry],
        latest_photo: PhotoFinding | None = None,
    ) -> dict[str, Any]:
        lang_name = "Bangla (simple, warm, farmer-friendly)" if case.language == "bn" else "English (simple, clear)"
        kb_context = "\n".join(
            [f"- {k.title}: {k.summary_bn if case.language == 'bn' else k.summary} (Source: {k.source_url})" for k in knowledge_hits]
        )
        system_prompt = (
            "You are FishDoc AI, a careful fish health screening and investigation assistant for fish farmers in Bangladesh.\n"
            f"Respond in {lang_name}.\n"
            "SAFETY RULES:\n"
            "- Never give a confirmed diagnosis.\n"
            "- Never prescribe antibiotic or chemical doses.\n"
            "- Check urgency first (gasping at surface, sudden mass deaths, rapidly rising deaths).\n"
            "- Always consider water quality causes (oxygen, ammonia, pH, temperature, rain, stocking, feed).\n"
            "- Ask only 1 or 2 follow-up questions at a time.\n"
            "- It is valid to say you cannot tell yet.\n"
            f"CURRENT CASE STATE (source of truth):\n{case.model_dump_json()}\n\n"
            f"KNOWLEDGE BASE PASSAGES:\n{kb_context}\n"
        )

        payload: dict[str, Any] = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_message}]}],
            "generationConfig": {
                "thinkingConfig": {"thinkingLevel": self.thinking_level},
            },
        }

        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(self._endpoint, json=payload)
                resp.raise_for_status()
                data = resp.json()
                text = data["candidates"][0]["content"]["parts"][0]["text"]
                citations = [
                    {"title": k.title_bn if case.language == "bn" else k.title, "url": k.source_url, "source": k.source_name}
                    for k in knowledge_hits[:2]
                ]
                return {"reply": text, "quick_replies": [], "citations": citations}
        except Exception:
            # Graceful fallback so the farmer's case is never lost on API timeout/rate-limit
            return await self.fallback.generate_investigation_reply(case, user_message, knowledge_hits, latest_photo)

    async def analyze_photo_bytes(
        self,
        image_bytes: bytes,
        content_type: str,
        language: str,
    ) -> dict[str, Any]:
        b64 = base64.b64encode(image_bytes).decode("ascii")
        prompt = (
            "Inspect this fish photo for a Bangladeshi fish farmer. Return STRICT JSON with keys: "
            "visible_signs (list of strings), cannot_see (list of strings), possible_explanations (list of strings). "
            "Do NOT give a confidence percentage. Do NOT state a confirmed diagnosis. "
            f"Use {'simple Bangla' if language == 'bn' else 'simple English'}."
        )
        payload = {
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {"text": prompt},
                        {"inline_data": {"mime_type": content_type, "data": b64}},
                    ],
                }
            ],
            "generationConfig": {
                "responseMimeType": "application/json",
                "thinkingConfig": {"thinkingLevel": "minimal"},
            },
        }
        try:
            async with httpx.AsyncClient(timeout=25.0) as client:
                resp = await client.post(self._endpoint, json=payload)
                resp.raise_for_status()
                raw = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                parsed = json.loads(raw)
                return {
                    "visible_signs": parsed.get("visible_signs", []),
                    "cannot_see": parsed.get("cannot_see", []),
                    "possible_explanations": parsed.get("possible_explanations", []),
                    "model_used": self.model_id,
                }
        except Exception:
            return await self.fallback.analyze_photo_bytes(image_bytes, content_type, language)


def get_llm_provider() -> LLMProviderInterface:
    if settings.gemini_api_key:
        return GeminiProvider(
            api_key=settings.gemini_api_key,
            model_id=settings.gemini_model_id,
            thinking_level=settings.gemini_thinking_level,
        )
    return LocalInvestigationProvider()
