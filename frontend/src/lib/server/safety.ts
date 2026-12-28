const DOSAGE_PATTERNS = [
  /\b\d+(\.\d+)?\s*(mg\/l|mg\/kg|ppm|ml\/l|g\/decimal|kg\/acre|kg\/bigha|গ্রাম\/শতাংশ|কেজি\/বিঘা|মিলি|এমজি)\b/gi,
  /\b(oxytetracycline|amoxicillin|ciprofloxacin|enrofloxacin|sulfadiazine|metronidazole|formalin|malachite\s*green|potassium\s*permanganate|copper\s*sulfate)\b/gi,
  /(অক্সিটেট্রাসাইক্লিন|অ্যামক্সিসিলিন|সিপ্রোফ্লক্সাসিন|ফরমালিন|ম্যালাকাইট\s*গ্রিন|পটাসিয়াম\s*পারম্যাঙ্গানেট)/gi,
];

const OVERCLAIM_PATTERNS: [RegExp, string][] = [
  [/\b(it is definitely|this is confirmed|confirmed diagnosis|100% sure it is)\b/gi, "possible indication of"],
  [/(নিশ্চিতভাবে বলা যায় যে এটি|এটি ১০০% নিশ্চিত|চূড়ান্ত রোগ নির্ণয়)/g, "সম্ভাব্য কারণ হতে পারে"],
];

export const SAFE_REFERRAL_BN =
  "সতর্কতা: FishDoc AI কোনো চূড়ান্ত রোগ নির্ণয় করে না এবং ওষুধ বা রাসায়নিকের মাত্রা (ডোজ) দেয় না। সঠিক পরীক্ষা ও চিকিৎসার জন্য নিকটস্থ উপজেলা মৎস্য কর্মকর্তা বা বিশেষজ্ঞের পরামর্শ নিন।";

export const SAFE_REFERRAL_EN =
  "Safety note: FishDoc AI does not give a confirmed diagnosis or prescribe antibiotic/chemical doses. Please consult your local Upazila Fisheries Officer or an aquatic health specialist.";

export function sanitizeAssistantText(text: string, lang: "bn" | "en"): { text: string; flags: string[] } {
  const flags: string[] = [];
  let safe = text;

  for (const [pattern, replacement] of OVERCLAIM_PATTERNS) {
    if (pattern.test(safe)) {
      safe = safe.replace(pattern, replacement);
      flags.push("overclaim_diagnosis_softened");
    }
  }

  const hasDosage = DOSAGE_PATTERNS.some((p) => {
    p.lastIndex = 0;
    return p.test(safe);
  });

  if (hasDosage) {
    flags.push("dosage_or_chemical_blocked");
    safe = safe.replace(DOSAGE_PATTERNS[0], "[মাত্রা দেওয়া হয়নি / dose omitted]");
    const note =
      lang === "bn"
        ? "\n\nআমি কোনো অ্যান্টিবায়োটিক বা রাসায়নিকের মাত্রা (ডোজ) দিই না। অনুগ্রহ করে উপজেলা মৎস্য কর্মকর্তার সাথে পরামর্শ করুন।"
        : "\n\nI cannot provide antibiotic or chemical dosages. Please consult your local fisheries officer.";
    if (!safe.includes(note.trim())) safe += note;
  }

  return { text: safe, flags };
}
