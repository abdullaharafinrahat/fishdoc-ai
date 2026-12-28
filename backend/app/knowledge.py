from __future__ import annotations

import re

from .models import KnowledgeEntry

KNOWLEDGE_BASE: list[KnowledgeEntry] = [
    KnowledgeEntry(
        id="eus-aphanomyces",
        title="Epizootic Ulcerative Syndrome (EUS)",
        title_bn="ক্ষত রোগ (EUS / Epizootic Ulcerative Syndrome)",
        category="fungal_oomycete",
        species=["Rohu (Labeo rohita)", "Catla (Catla catla)", "Mrigal (Cirrhinus cirrhosus)", "Grass Carp", "Silver Carp"],
        summary=(
            "EUS is a seasonal ulcerative disease associated with the oomycete Aphanomyces invadans. "
            "In Bangladesh, WOAH reporting (2023) documented EUS in Rohu, Catla, and Mrigal with red spots "
            "and small-to-large ulcerative lesions on the body. Often appears during cooler months or seasonal transitions."
        ),
        summary_bn=(
            "ক্ষত রোগ (EUS) একটি মৌসুমি রোগ যা Aphanomyces invadans ছত্রাকজাতীয় জীবাণুর সাথে যুক্ত। "
            "বাংলাদেশের WOAH ২০২৩ প্রতিবেদন অনুযায়ী রুই, কাতলা ও মৃগেল মাছে শরীরে লাল দাগ ও ছোট-বড় ঘা বা ক্ষত দেখা যায়। "
            "সাধারণত শীতকাল বা মৌসুম পরিবর্তনের সময় এটি বেশি দেখা যায়।"
        ),
        key_signs=["Red spots on body", "Small to large ulcerative lesions", "Loss of scales around sores", "Seasonal occurrence"],
        water_factors=["Cooler water temperatures", "Heavy organic load", "Recent rain or runoff"],
        source_name="WOAH Regional Aquatic Animal Disease Report - Bangladesh (2023)",
        source_url="https://rr-asia.woah.org/app/uploads/2024/04/bangradesh_qaadr-1-4q_2023.pdf",
        source_date="2024-04-01",
        license="Public intergovernmental report (cited summary)",
        review_status="not_yet_expert_reviewed",
        tags=["eus", "ulcer", "red spot", "rohu", "ক্ষত", "ঘা", "লাল দাগ", "রুই"],
    ),
    KnowledgeEntry(
        id="bacterial-red-disease",
        title="Bacterial Red Disease (Motile Aeromonas Septicemia)",
        title_bn="ব্যাকটেরিয়াজনিত লাল দাগ রোগ (Bacterial Red Disease)",
        category="bacterial",
        species=["Rohu (Labeo rohita)", "Catla", "Grass Carp", "Silver Carp", "Pangus", "Stinging Catfish"],
        summary=(
            "Commonly associated with Aeromonas species (such as A. hydrophila). Signs reported in Bangladesh "
            "aquaculture include red spots, hemorrhages on body or fins, pop-eye, and skin lesions. "
            "Outbreaks often follow stress, high organic matter, or dry-to-rainy season changes."
        ),
        summary_bn=(
            "এটি সাধারণত Aeromonas জাতীয় ব্যাকটেরিয়ার সাথে যুক্ত। বাংলাদেশে এর সাধারণ লক্ষণ হলো শরীরে বা পাখনায় লাল দাগ, "
            "রক্তক্ষরণ, চোখ ফুলে যাওয়া (পপ-আই) এবং ক্ষত। অতিরিক্ত জৈব আবর্জনা, মাছের ধকল (স্ট্রেস) ও শুষ্ক থেকে বর্ষা মৌসুমে "
            "পরিবর্তনের সময় এটি বেশি দেখা যেতে পারে।"
        ),
        key_signs=["Red spots on body/fins", "Pop-eye", "Skin lesions", "Reduced appetite", "Lethargy"],
        water_factors=["Poor water quality", "High organic sediment", "Seasonal temperature shifts", "High stocking density"],
        source_name="WOAH Bangladesh Report (2023) & GGF Aquaculture Disease Review",
        source_url="http://ggfjournals.com/assets/uploads/MIN-412(48-53)_FINAL_(OK).pdf",
        source_date="2013-12-03",
        license="Open-access journal (cited summary)",
        review_status="not_yet_expert_reviewed",
        tags=["red disease", "aeromonas", "red spot", "pop-eye", "লাল দাগ", "চোখ ফোলা", "ব্যাকটেরিয়া"],
    ),
    KnowledgeEntry(
        id="bacterial-gill-disease",
        title="Bacterial Gill Disease / Gill & Fin Rot",
        title_bn="ফুলকা ও পাখনা পচা রোগ (Bacterial Gill Disease)",
        category="bacterial",
        species=["Rohu (Labeo rohita)", "Catla", "Grass Carp", "Silver Carp"],
        summary=(
            "Characterized by frayed fins with white margins, pale or damaged gills, and difficulty breathing. "
            "In carp ponds, high organic material on the pond bottom, elevated water temperatures, and overcrowding "
            "frequently act as predisposing conditions."
        ),
        summary_bn=(
            "এ রোগে পাখনার কিনারা সাদা হয়ে পচে যেতে পারে, ফুলকা ফ্যাকাশে বা ক্ষতিগ্রস্ত দেখায় এবং মাছের শ্বাসকষ্ট হয়। "
            "কার্প জাতীয় মাছের পুকুরে তলদেশে বেশি জৈব আবর্জনা, বেশি তাপমাত্রা এবং অতিরিক্ত ঘনত্বের কারণে এটি হতে পারে।"
        ),
        key_signs=["White margins on fins", "Frayed/rotting gills or fins", "Pale gills", "Surface swimming / difficulty breathing"],
        water_factors=["High bottom sludge / organic load", "High water temperature", "Low dissolved oxygen", "Overstocking"],
        source_name="GGF Aquaculture Disease Review (Bangladesh Carps) & J. Bangladesh Agril. Univ.",
        source_url="https://saulibrary.edu.bd/daatj/public/uploads/JBAU_2009_01_07_27_Volume%207_J.%20Bangladesh%20Agril.%20Univ.%207(1):%20157%E2%80%93162,%202009%20ISSN%201810-3030.pdf",
        source_date="2009-01-01",
        license="Academic open-access summary",
        review_status="not_yet_expert_reviewed",
        tags=["gill", "fin rot", "breathing", "gasping", "ফুলকা", "পাখনা", "পচা", "শ্বাসকষ্ট"],
    ),
    KnowledgeEntry(
        id="low-dissolved-oxygen",
        title="Low Dissolved Oxygen (Hypoxia)",
        title_bn="পুকুরে অক্সিজেনের অভাব (Low Dissolved Oxygen)",
        category="water_quality",
        species=["All freshwater pond species including Rohu, Catla, Mrigal"],
        summary=(
            "Fish gasping or gulping air at the pond surface, especially early in the morning or after cloudy/rainy "
            "days, strongly points to low dissolved oxygen rather than an infectious disease alone. Overfeeding, "
            "dense algae blooms dying off, and high stocking density rapidly deplete oxygen."
        ),
        summary_bn=(
            "বিশেষ করে ভোরবেলা বা মেঘলা/বৃষ্টির পর মাছ পানির উপরে উঠে হাঁপালে বা খাবি খেলে এটি শুধু রোগ না হয়ে "
            "পুকুরে অক্সিজেনের অভাবের বড় লক্ষণ হতে পারে। অতিরিক্ত খাবার দেওয়া, পুকুরে বেশি শেওলা পচে যাওয়া এবং "
            "বেশি ঘনত্বে মাছ ছাড়লে অক্সিজেন দ্রুত কমে যায়।"
        ),
        key_signs=["Gasping/gulping at surface", "Gathering near water inlets", "Worse in early morning", "Sudden distress across multiple species"],
        water_factors=["Cloudy or rainy weather", "Dense plankton/algae bloom", "Overfeeding", "High stocking density", "High temperature"],
        source_name="FishDoc Water Quality Guidance (based on standard freshwater aquaculture principles)",
        source_url="https://rr-asia.woah.org/app/uploads/2024/04/bangradesh_qaadr-1-4q_2023.pdf",
        source_date="2024-04-01",
        license="Educational summary",
        review_status="not_yet_expert_reviewed",
        tags=["oxygen", "gasping", "surface", "morning", "rain", "অক্সিজেন", "হাঁপাচ্ছে", "ভাসছে", "ভোর", "বৃষ্টি"],
    ),
    KnowledgeEntry(
        id="matsyadx-bd-dataset",
        title="MatsyaDx-BD Image Dataset (Research Reference)",
        title_bn="MatsyaDx-BD ছবি ডেটাসেট (গবেষণা সূত্র)",
        category="reference_dataset",
        species=["Rohu (Labeo rohita)", "Grass Carp (Ctenopharyngodon idella)", "Silver Carp (Hypophthalmichthys molitrix)"],
        summary=(
            "MatsyaDx-BD v2 (Mendeley Data, DOI: 10.17632/sxkynv9t7n.2, CC BY 4.0) contains 2,137 RGB images "
            "from 86 farm fish in Rajshahi Division, Bangladesh across 4 classes: Healthy (877), Bacterial Red Disease (653), "
            "EUS (332), and Bacterial Gill Disease (275). Note: No custom classifier is deployed in v1 yet because "
            "fish-level cross-validation and real-world held-out testing against Gemini Vision must be completed first."
        ),
        summary_bn=(
            "MatsyaDx-BD v2 (CC BY 4.0) হলো রাজশাহী বিভাগের খামার থেকে সংগৃহীত ২,১৩৭টি ছবির একটি গবেষণা ডেটাসেট "
            "(রুই, গ্রাস কার্প ও সিলভার কার্প)। এতে ৪টি শ্রেণি আছে: সুস্থ (৮৭৭), ব্যাকটেরিয়াল রেড ডিজিজ (৬৫৩), "
            "ক্ষত রোগ/EUS (৩৩২) এবং ব্যাকটেরিয়াল গিল ডিজিজ (২৭৫)। সংস্করণ ১-এ কোনো কাস্টম ক্লাসিফায়ার চালু নেই; "
            "আগে পর্যাপ্ত পরীক্ষা ও তুলনামূলক মূল্যায়ন প্রয়োজন।"
        ),
        key_signs=["Reference dataset only — not a diagnostic tool"],
        water_factors=["Captured under natural Bangladesh farm lighting conditions"],
        source_name="MatsyaDx-BD v2 — Mendeley Data (DOI: 10.17632/sxkynv9t7n.2)",
        source_url="https://data.mendeley.com/datasets/sxkynv9t7n/2",
        source_date="2026-04-06",
        license="CC BY 4.0",
        review_status="not_yet_expert_reviewed",
        tags=["dataset", "matsyadx", "rohu", "classifier", "ছবি", "ডেটাসেট"],
    ),
]


def search_knowledge(query: str, limit: int = 3) -> list[KnowledgeEntry]:
    """Simple keyword/overlap retrieval over the reviewed knowledge base."""
    q_tokens = set(re.findall(r"[\w\u0980-\u09FF]+", query.lower()))
    if not q_tokens:
        return KNOWLEDGE_BASE[:limit]

    scored: list[tuple[int, KnowledgeEntry]] = []
    for entry in KNOWLEDGE_BASE:
        haystack = " ".join(
            [
                entry.title,
                entry.title_bn,
                entry.summary,
                entry.summary_bn,
                " ".join(entry.key_signs),
                " ".join(entry.water_factors),
                " ".join(entry.tags),
                " ".join(entry.species),
            ]
        ).lower()
        h_tokens = set(re.findall(r"[\w\u0980-\u09FF]+", haystack))
        overlap = len(q_tokens & h_tokens)
        if any(tag.lower() in query.lower() for tag in entry.tags):
            overlap += 2
        if overlap > 0:
            scored.append((overlap, entry))

    scored.sort(key=lambda x: x[0], reverse=True)
    if not scored:
        return KNOWLEDGE_BASE[: min(2, limit)]
    return [item[1] for item in scored[:limit]]


def list_all_knowledge() -> list[KnowledgeEntry]:
    return KNOWLEDGE_BASE
