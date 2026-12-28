from __future__ import annotations

import re

from .models import CaseState, UrgencyLevel, UrgencyResult

GASPING_PATTERNS = [
    r"gasp",
    r"gulping",
    r"surface",
    r"air",
    r"oxygen",
    r"ভাসছে",
    r"ভাসে",
    r"হাঁপা",
    r"মুখ\s*উপরে",
    r"বাতাস\s*খা",
    r"অক্সিজেন",
    r"খাবি",
]

MASS_DEATH_PATTERNS = [
    r"many\s+dead",
    r"lots\s+of\s+dead",
    r"sudden\s+death",
    r"mass\s+death",
    r"hundreds?\s+dead",
    r"অনেক\s*মারা",
    r"হঠাৎ\s*মারা",
    r"একসাথে\s*মারা",
    r"শত\s*শত",
    r"প্রচুর\s*মাছ\s*মারা",
    r"মরে\s*যাচ্ছে",
    r"মারা\s*যাচ্ছে",
]

RISING_DEATH_PATTERNS = [
    r"increasing\s+death",
    r"rising\s+death",
    r"getting\s+worse",
    r"more\s+dead\s+today",
    r"বেশি\s*মারা",
    r"বাড়ছে",
    r"বাড়ছে",
    r"দিনে\s*দিনে",
]

ULCER_BLEEDING_PATTERNS = [
    r"ulcer",
    r"bleed",
    r"red\s*spot",
    r"blood",
    r"ক্ষত",
    r"ঘা",
    r"রক্ত",
    r"লাল\s*দাগ",
    r"পচে",
]


def _matches_any(text: str, patterns: list[str]) -> bool:
    return any(re.search(p, text, flags=re.IGNORECASE) for p in patterns)


def check_urgency(case: CaseState, latest_text: str = "") -> UrgencyResult:
    """Fixed, code-based urgency rules. Always runs before asking more questions."""
    combined = " ".join(
        [
            latest_text,
            " ".join(case.symptoms),
            case.death_count or "",
            case.affected_count or "",
            case.death_trend,
        ]
    ).lower()

    reasons: list[str] = []
    actions_bn: list[str] = []
    actions_en: list[str] = []
    level = UrgencyLevel.LOW
    refer = False

    has_gasping = _matches_any(combined, GASPING_PATTERNS)
    has_mass_death = _matches_any(combined, MASS_DEATH_PATTERNS) or case.death_trend == "sudden_mass"
    has_rising_death = _matches_any(combined, RISING_DEATH_PATTERNS) or case.death_trend == "rapid"
    has_low_do = (
        case.water_readings.dissolved_oxygen_mg_l is not None
        and case.water_readings.dissolved_oxygen_mg_l < 3.0
    )
    has_high_ammonia = (
        case.water_readings.ammonia_mg_l is not None
        and case.water_readings.ammonia_mg_l >= 0.5
    )
    has_ulcer = _matches_any(combined, ULCER_BLEEDING_PATTERNS)

    if has_gasping or has_low_do:
        level = UrgencyLevel.CRITICAL
        refer = True
        reasons.append("Fish gasping at the surface / suspected low dissolved oxygen")
        actions_bn.extend(
            [
                "এখনই পুকুরে অক্সিজেন বাড়ানোর ব্যবস্থা করুন (এরেটর চালু করুন বা নিরাপদভাবে পানি আলোড়িত করুন)।",
                "এই মুহূর্তে খাবার দেওয়া সাময়িকভাবে বন্ধ রাখুন।",
                "সম্ভব হলে দ্রুত নিকটস্থ উপজেলা মৎস্য কর্মকর্তার সাথে যোগাযোগ করুন।",
            ]
        )
        actions_en.extend(
            [
                "Increase aeration immediately (run aerators or gently agitate the pond water).",
                "Pause feeding temporarily while fish are gasping.",
                "Contact your local Upazila Fisheries Officer promptly if distress continues.",
            ]
        )

    if has_mass_death:
        level = UrgencyLevel.CRITICAL
        refer = True
        reasons.append("Many or sudden fish deaths reported")
        actions_bn.extend(
            [
                "মৃত মাছগুলো দ্রুত পুকুর থেকে তুলে নিরাপদ স্থানে মাটিচাপা দিন যাতে পানি নষ্ট না হয়।",
                "খাবার দেওয়া বন্ধ রাখুন এবং পুকুরের পানি পরীক্ষা করার ব্যবস্থা করুন।",
                "অবিলম্বে উপজেলা মৎস্য কর্মকর্তা বা মৎস্য বিশেষজ্ঞের পরামর্শ নিন।",
            ]
        )
        actions_en.extend(
            [
                "Remove dead fish promptly and bury them safely away from water sources.",
                "Stop feeding for now and arrange water quality testing.",
                "Seek immediate guidance from your local fisheries officer or aquatic health specialist.",
            ]
        )

    if has_rising_death and level != UrgencyLevel.CRITICAL:
        level = UrgencyLevel.HIGH
        refer = True
        reasons.append("Rapidly rising or worsening mortality")
        actions_bn.append("মৃত্যুহার বাড়ছে—তাই দেরি না করে স্থানীয় মৎস্য কর্মকর্তার সাথে যোগাযোগ করুন।")
        actions_en.append("Mortality appears to be rising—contact a local fisheries officer without delay.")

    if has_high_ammonia:
        if level == UrgencyLevel.LOW:
            level = UrgencyLevel.HIGH
        refer = True
        reasons.append(f"Elevated ammonia reading ({case.water_readings.ammonia_mg_l} mg/L)")
        actions_bn.append("অ্যামোনিয়া বেশি থাকলে খাবার কমান এবং নিরাপদভাবে পানি পরিবর্তন/পরীক্ষার পরামর্শ নিন।")
        actions_en.append("With elevated ammonia, reduce feeding and consult a fisheries officer on safe water exchange.")

    if has_ulcer and level == UrgencyLevel.LOW:
        level = UrgencyLevel.MEDIUM
        reasons.append("Visible ulcers, red spots, or bleeding reported")
        actions_bn.append("আক্রান্ত মাছ আলাদা করা সম্ভব হলে আলাদা রাখুন এবং অ্যান্টিবায়োটিক বা রাসায়নিক দেওয়ার আগে বিশেষজ্ঞের পরামর্শ নিন।")
        actions_en.append("Isolate visibly affected fish if safe to do so, and consult a specialist before using any treatments.")

    # Deduplicate while preserving order
    actions_bn = list(dict.fromkeys(actions_bn))
    actions_en = list(dict.fromkeys(actions_en))

    return UrgencyResult(
        level=level,
        reasons=reasons,
        immediate_actions_bn=actions_bn,
        immediate_actions_en=actions_en,
        refer_immediately=refer,
    )
