import { KnowledgeEntry } from "../types";

export const KNOWLEDGE_BASE: KnowledgeEntry[] = [
  {
    id: "eus-aphanomyces",
    title: "Epizootic Ulcerative Syndrome (EUS)",
    title_bn: "ক্ষত রোগ (EUS / Epizootic Ulcerative Syndrome)",
    category: "fungal_oomycete",
    species: ["Rohu (Labeo rohita)", "Catla (Catla catla)", "Mrigal", "Grass Carp", "Silver Carp"],
    summary:
      "EUS is a seasonal ulcerative disease associated with Aphanomyces invadans. In Bangladesh, WOAH reporting (2023) documented EUS in Rohu, Catla, and Mrigal with red spots and ulcerative lesions on the body.",
    summary_bn:
      "ক্ষত রোগ (EUS) একটি মৌসুমি রোগ যা Aphanomyces invadans ছত্রাকজাতীয় জীবাণুর সাথে যুক্ত। বাংলাদেশের WOAH ২০২৩ প্রতিবেদন অনুযায়ী রুই, কাতলা ও মৃগেল মাছে শরীরে লাল দাগ ও ছোট-বড় ঘা বা ক্ষত দেখা যায়।",
    key_signs: ["Red spots on body", "Small to large ulcerative lesions", "Loss of scales"],
    water_factors: ["Cooler water temperatures", "Heavy organic load", "Recent rain or runoff"],
    source_name: "WOAH Regional Aquatic Animal Disease Report - Bangladesh (2023)",
    source_url: "https://rr-asia.woah.org/app/uploads/2024/04/bangradesh_qaadr-1-4q_2023.pdf",
    source_date: "2024-04-01",
    license: "Public intergovernmental report (cited summary)",
    review_status: "not_yet_expert_reviewed",
    tags: ["eus", "ulcer", "red spot", "rohu", "ক্ষত", "ঘা", "লাল দাগ", "রুই"],
  },
  {
    id: "bacterial-red-disease",
    title: "Bacterial Red Disease (Motile Aeromonas Septicemia)",
    title_bn: "ব্যাকটেরিয়াজনিত লাল দাগ রোগ (Bacterial Red Disease)",
    category: "bacterial",
    species: ["Rohu (Labeo rohita)", "Catla", "Grass Carp", "Silver Carp", "Pangus"],
    summary:
      "Commonly associated with Aeromonas species. Signs include red spots, hemorrhages on body or fins, pop-eye, and skin lesions. Often follows stress, high organic matter, or seasonal changes.",
    summary_bn:
      "এটি সাধারণত Aeromonas জাতীয় ব্যাকটেরিয়ার সাথে যুক্ত। সাধারণ লক্ষণ হলো শরীরে বা পাখনায় লাল দাগ, রক্তক্ষরণ, চোখ ফুলে যাওয়া এবং ক্ষত।",
    key_signs: ["Red spots on body/fins", "Pop-eye", "Skin lesions", "Reduced appetite"],
    water_factors: ["Poor water quality", "High organic sediment", "Seasonal temperature shifts"],
    source_name: "WOAH Bangladesh Report (2023) & GGF Aquaculture Disease Review",
    source_url: "http://ggfjournals.com/assets/uploads/MIN-412(48-53)_FINAL_(OK).pdf",
    source_date: "2013-12-03",
    license: "Open-access journal (cited summary)",
    review_status: "not_yet_expert_reviewed",
    tags: ["red disease", "aeromonas", "red spot", "pop-eye", "লাল দাগ", "চোখ ফোলা"],
  },
  {
    id: "bacterial-gill-disease",
    title: "Bacterial Gill Disease / Gill & Fin Rot",
    title_bn: "ফুলকা ও পাখনা পচা রোগ (Bacterial Gill Disease)",
    category: "bacterial",
    species: ["Rohu (Labeo rohita)", "Catla", "Grass Carp", "Silver Carp"],
    summary:
      "Characterized by frayed fins with white margins, pale or damaged gills, and difficulty breathing. High organic bottom sludge, warm water, and overcrowding are predisposing factors.",
    summary_bn:
      "এ রোগে পাখনার কিনারা সাদা হয়ে পচে যেতে পারে, ফুলকা ফ্যাকাশে দেখায় এবং মাছের শ্বাসকষ্ট হয়। পুকুরের তলদেশে বেশি জৈব আবর্জনা ও অতিরিক্ত ঘনত্বের কারণে এটি হতে পারে।",
    key_signs: ["White margins on fins", "Frayed/rotting gills or fins", "Pale gills"],
    water_factors: ["High bottom sludge", "High water temperature", "Low dissolved oxygen"],
    source_name: "J. Bangladesh Agril. Univ. (2009)",
    source_url: "https://saulibrary.edu.bd/daatj/public/uploads/JBAU_2009_01_07_27_Volume%207_J.%20Bangladesh%20Agril.%20Univ.%207(1):%20157%E2%80%93162,%202009%20ISSN%201810-3030.pdf",
    source_date: "2009-01-01",
    license: "Academic open-access summary",
    review_status: "not_yet_expert_reviewed",
    tags: ["gill", "fin rot", "breathing", "ফুলকা", "পাখনা", "পচা"],
  },
  {
    id: "low-dissolved-oxygen",
    title: "Low Dissolved Oxygen (Hypoxia)",
    title_bn: "পুকুরে অক্সিজেনের অভাব (Low Dissolved Oxygen)",
    category: "water_quality",
    species: ["All freshwater pond species including Rohu, Catla, Mrigal"],
    summary:
      "Fish gasping at the surface, especially early in the morning or after cloudy/rainy days, strongly points to low dissolved oxygen rather than an infectious disease alone.",
    summary_bn:
      "ভোরবেলা বা মেঘলা/বৃষ্টির পর মাছ পানির উপরে উঠে হাঁপালে এটি শুধু রোগ না হয়ে পুকুরে অক্সিজেনের অভাবের বড় লক্ষণ হতে পারে।",
    key_signs: ["Gasping/gulping at surface", "Worse in early morning"],
    water_factors: ["Cloudy or rainy weather", "Overfeeding", "High stocking density"],
    source_name: "WOAH Bangladesh Report (2023)",
    source_url: "https://rr-asia.woah.org/app/uploads/2024/04/bangradesh_qaadr-1-4q_2023.pdf",
    source_date: "2024-04-01",
    license: "Educational summary",
    review_status: "not_yet_expert_reviewed",
    tags: ["oxygen", "gasping", "surface", "rain", "অক্সিজেন", "হাঁপাচ্ছে", "ভাসছে", "বৃষ্টি"],
  },
  {
    id: "matsyadx-bd-dataset",
    title: "MatsyaDx-BD Image Dataset (Research Reference)",
    title_bn: "MatsyaDx-BD ছবি ডেটাসেট (গবেষণা সূত্র)",
    category: "reference_dataset",
    species: ["Rohu (Labeo rohita)", "Grass Carp", "Silver Carp"],
    summary:
      "MatsyaDx-BD v2 (Mendeley Data, DOI: 10.17632/sxkynv9t7n.2, CC BY 4.0) contains 2,137 RGB images from 86 farm fish in Rajshahi Division, Bangladesh across 4 classes: Healthy, Bacterial Red Disease, EUS, and Bacterial Gill Disease.",
    summary_bn:
      "MatsyaDx-BD v2 (CC BY 4.0) হলো রাজশাহী বিভাগের খামার থেকে সংগৃহীত ২,১৩৭টি ছবির একটি গবেষণা ডেটাসেট।",
    key_signs: ["Reference dataset only — not a diagnostic tool"],
    water_factors: ["Captured under natural Bangladesh farm lighting conditions"],
    source_name: "MatsyaDx-BD v2 — Mendeley Data",
    source_url: "https://data.mendeley.com/datasets/sxkynv9t7n/2",
    source_date: "2026-04-06",
    license: "CC BY 4.0",
    review_status: "not_yet_expert_reviewed",
    tags: ["dataset", "matsyadx", "rohu", "ছবি", "ডেটাসেট"],
  },
];

export function searchKnowledge(query: string, limit = 3): KnowledgeEntry[] {
  const q = query.toLowerCase();
  const qWords = q.split(/\s+/).filter(Boolean);
  if (qWords.length === 0) return KNOWLEDGE_BASE.slice(0, limit);

  const scored = KNOWLEDGE_BASE.map((entry) => {
    const hay = [
      entry.title, entry.title_bn, entry.summary, entry.summary_bn,
      ...entry.key_signs, ...entry.water_factors, ...entry.tags,
    ].join(" ").toLowerCase();
    let score = 0;
    for (const w of qWords) if (hay.includes(w)) score += 1;
    for (const tag of entry.tags) if (q.includes(tag.toLowerCase())) score += 2;
    return { entry, score };
  }).filter((x) => x.score > 0);

  scored.sort((a, b) => b.score - a.score);
  if (scored.length === 0) return KNOWLEDGE_BASE.slice(0, Math.min(2, limit));
  return scored.slice(0, limit).map((x) => x.entry);
}
