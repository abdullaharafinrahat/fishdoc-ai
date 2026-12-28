import { CaseState, UrgencyLevel, UrgencyResult } from "../types";

const GASPING_PATTERNS = [
  /gasp/i, /gulping/i, /surface/i, /oxygen/i,
  /ভাসছে/, /ভাসে/, /হাঁপা/, /মুখ\s*উপরে/, /বাতাস\s*খা/, /অক্সিজেন/, /খাবি/,
];
const MASS_DEATH_PATTERNS = [
  /many\s+dead/i, /lots\s+of\s+dead/i, /sudden\s+death/i, /mass\s+death/i, /hundreds?\s+dead/i,
  /অনেক\s*মারা/, /হঠাৎ\s*মারা/, /একসাথে\s*মারা/, /শত\s*শত/, /প্রচুর\s*মাছ\s*মারা/, /মরে\s*যাচ্ছে/, /মারা\s*যাচ্ছে/,
];
const RISING_DEATH_PATTERNS = [
  /increasing\s+death/i, /rising\s+death/i, /getting\s+worse/i, /more\s+dead\s+today/i,
  /বেশি\s*মারা/, /বাড়ছে/, /বাড়ছে/, /দিনে\s*দিনে/,
];
const ULCER_PATTERNS = [
  /ulcer/i, /bleed/i, /red\s*spot/i, /blood/i, /ক্ষত/, /ঘা/, /রক্ত/, /লাল\s*দাগ/, /পচে/,
];

const matchesAny = (text: string, patterns: RegExp[]) => patterns.some((p) => p.test(text));

export function checkUrgency(c: CaseState, latestText = ""): UrgencyResult {
  const combined = [
    latestText,
    ...c.symptoms,
    c.death_count || "",
    c.affected_count || "",
    c.death_trend,
  ].join(" ").toLowerCase();

  const reasons: string[] = [];
  const actionsBn: string[] = [];
  const actionsEn: string[] = [];
  let level: UrgencyLevel = "low";
  let refer = false;

  const hasLowDO = c.water_readings.dissolved_oxygen_mg_l != null && c.water_readings.dissolved_oxygen_mg_l < 3.0;
  const hasHighNH3 = c.water_readings.ammonia_mg_l != null && c.water_readings.ammonia_mg_l >= 0.5;

  if (matchesAny(combined, GASPING_PATTERNS) || hasLowDO) {
    level = "critical";
    refer = true;
    reasons.push("Fish gasping at the surface / suspected low dissolved oxygen");
    actionsBn.push(
      "এখনই পুকুরে অক্সিজেন বাড়ানোর ব্যবস্থা করুন (এরেটর চালু করুন বা নিরাপদভাবে পানি আলোড়িত করুন)।",
      "এই মুহূর্তে খাবার দেওয়া সাময়িকভাবে বন্ধ রাখুন।",
      "সম্ভব হলে দ্রুত নিকটস্থ উপজেলা মৎস্য কর্মকর্তার সাথে যোগাযোগ করুন।"
    );
    actionsEn.push(
      "Increase aeration immediately (run aerators or gently agitate the pond water).",
      "Pause feeding temporarily while fish are gasping.",
      "Contact your local Upazila Fisheries Officer promptly if distress continues."
    );
  }

  if (matchesAny(combined, MASS_DEATH_PATTERNS) || c.death_trend === "sudden_mass") {
    level = "critical";
    refer = true;
    reasons.push("Many or sudden fish deaths reported");
    actionsBn.push(
      "মৃত মাছগুলো দ্রুত পুকুর থেকে তুলে নিরাপদ স্থানে মাটিচাপা দিন।",
      "খাবার দেওয়া বন্ধ রাখুন এবং পুকুরের পানি পরীক্ষা করার ব্যবস্থা করুন।",
      "অবিলম্বে উপজেলা মৎস্য কর্মকর্তার পরামর্শ নিন।"
    );
    actionsEn.push(
      "Remove dead fish promptly and bury them safely away from water sources.",
      "Stop feeding for now and arrange water quality testing.",
      "Seek immediate guidance from your local fisheries officer."
    );
  }

  if ((matchesAny(combined, RISING_DEATH_PATTERNS) || c.death_trend === "rapid") && level !== "critical") {
    level = "high";
    refer = true;
    reasons.push("Rapidly rising or worsening mortality");
    actionsBn.push("মৃত্যুহার বাড়ছে—দেরি না করে স্থানীয় মৎস্য কর্মকর্তার সাথে যোগাযোগ করুন।");
    actionsEn.push("Mortality appears to be rising—contact a local fisheries officer without delay.");
  }

  if (hasHighNH3) {
    if (level === "low") level = "high";
    refer = true;
    reasons.push(`Elevated ammonia reading (${c.water_readings.ammonia_mg_l} mg/L)`);
    actionsBn.push("অ্যামোনিয়া বেশি থাকলে খাবার কমান এবং পানি পরিবর্তনের বিষয়ে পরামর্শ নিন।");
    actionsEn.push("With elevated ammonia, reduce feeding and consult a fisheries officer on safe water exchange.");
  }

  if (matchesAny(combined, ULCER_PATTERNS) && level === "low") {
    level = "medium";
    reasons.push("Visible ulcers, red spots, or bleeding reported");
    actionsBn.push("আক্রান্ত মাছ আলাদা করা সম্ভব হলে আলাদা রাখুন এবং ওষুধ দেওয়ার আগে বিশেষজ্ঞের পরামর্শ নিন।");
    actionsEn.push("Isolate visibly affected fish if safe to do so, and consult a specialist before treatments.");
  }

  return {
    level,
    reasons,
    immediate_actions_bn: Array.from(new Set(actionsBn)),
    immediate_actions_en: Array.from(new Set(actionsEn)),
    refer_immediately: refer,
  };
}
