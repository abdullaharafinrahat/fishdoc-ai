from __future__ import annotations

import re

# Safety rules enforced in code on every assistant output.
# Never state a confirmed diagnosis, never prescribe antibiotic or chemical doses.

DOSAGE_PATTERNS = [
    r"\b\d+(\.\d+)?\s*(mg/l|mg/kg|ppm|ml/l|g/decimal|kg/acre|kg/bigha|গ্রাম/শতাংশ|কেজি/বিঘা|মিলি|এমজি)\b",
    r"\b(oxytetracycline|amoxicillin|ciprofloxacin|enrofloxacin|sulfadiazine|metronidazole|formalin|malachite\s*green|potassium\s*permanganate|copper\s*sulfate)\b",
    r"(অক্সিটেট্রাসাইক্লিন|অ্যামক্সিসিলিন|সিপ্রোফ্লক্সাসিন|ফরমালিন|ম্যালাকাইট\s*গ্রিন|পটাসিয়াম\s*পারম্যাঙ্গানেট)",
]

DIAGNOSIS_OVERCLAIM_PATTERNS = [
    (r"\b(it is definitely|this is confirmed|confirmed diagnosis|100% sure it is)\b", "possible indication of"),
    (r"(নিশ্চিতভাবে বলা যায় যে এটি|এটি ১০০% নিশ্চিত|চূড়ান্ত রোগ নির্ণয়)", "সম্ভাব্য কারণ হতে পারে"),
]

SAFE_REFERRAL_BN = (
    "সতর্কতা: FishDoc AI কোনো চূড়ান্ত রোগ নির্ণয় করে না এবং ওষুধ বা রাসায়নিকের মাত্রা (ডোজ) দেয় না। "
    "সঠিক পরীক্ষা ও চিকিৎসার জন্য নিকটস্থ উপজেলা মৎস্য কর্মকর্তা বা বিশেষজ্ঞের পরামর্শ নিন।"
)
SAFE_REFERRAL_EN = (
    "Safety note: FishDoc AI does not give a confirmed diagnosis or prescribe antibiotic/chemical doses. "
    "Please consult your local Upazila Fisheries Officer or an aquatic health specialist for confirmation and treatment."
)


def sanitize_assistant_text(text: str, language: str = "bn") -> tuple[str, list[str]]:
    """Enforce non-diagnosis and no-dosage guardrails. Returns (safe_text, triggered_flags)."""
    flags: list[str] = []
    safe = text

    for pattern, replacement in DIAGNOSIS_OVERCLAIM_PATTERNS:
        if re.search(pattern, safe, flags=re.IGNORECASE):
            safe = re.sub(pattern, replacement, safe, flags=re.IGNORECASE)
            flags.append("overclaim_diagnosis_softened")

    has_dosage_or_drug = any(re.search(p, safe, flags=re.IGNORECASE) for p in DOSAGE_PATTERNS)
    if has_dosage_or_drug:
        flags.append("dosage_or_chemical_blocked")
        # Redact dosage quantities and add clear refusal note
        for p in DOSAGE_PATTERNS[:1]:
            safe = re.sub(p, "[মাত্রা দেওয়া হয়নি / dose omitted]", safe, flags=re.IGNORECASE)
        note = (
            "\n\nআমি কোনো অ্যান্টিবায়োটিক বা রাসায়নিকের মাত্রা (ডোজ) দিই না। অনুগ্রহ করে উপজেলা মৎস্য কর্মকর্তার সাথে পরামর্শ করুন।"
            if language == "bn"
            else "\n\nI cannot provide antibiotic or chemical dosages. Please consult your local fisheries officer."
        )
        if note.strip() not in safe:
            safe = safe + note

    return safe, flags


def sanitize_untrusted_text(text: str) -> str:
    """Treat user-uploaded text or external content strictly as data, stripping control markers."""
    cleaned = text.replace("```system", "```data").replace("<|system|>", "").replace("<|assistant|>", "")
    return cleaned.strip()
