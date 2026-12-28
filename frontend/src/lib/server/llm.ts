import { CaseState, KnowledgeEntry, PhotoFinding, PossibleCondition } from "../types";

export function extractFactsFromText(c: CaseState, text: string): void {
  const low = text.toLowerCase();
  const addSpecies = (sp: string) => {
    if (!c.species.includes(sp)) c.species.push(sp);
  };
  const addSymptom = (sym: string) => {
    if (!c.symptoms.includes(sym)) c.symptoms.push(sym);
  };

  if (["rohu", "rui", "রুই", "রুহু"].some((k) => low.includes(k))) addSpecies("Rohu (রুই)");
  if (["catla", "katla", "কাতলা", "কাতল"].some((k) => low.includes(k))) addSpecies("Catla (কাতলা)");
  if (["mrigal", "মৃগেল"].some((k) => low.includes(k))) addSpecies("Mrigal (মৃগেল)");
  if (["silver carp", "সিলভার কার্প", "সিলভার"].some((k) => low.includes(k))) addSpecies("Silver Carp (সিলভার কার্প)");
  if (["grass carp", "গ্রাস কার্প"].some((k) => low.includes(k))) addSpecies("Grass Carp (গ্রাস কার্প)");
  if (["pangus", "pangas", "পাঙ্গাস", "পাংগাস"].some((k) => low.includes(k))) addSpecies("Pangus (পাঙ্গাস)");
  if (["tilapia", "তেলাপিয়া", "তেলাপিয়া"].some((k) => low.includes(k))) addSpecies("Tilapia (তেলাপিয়া)");

  if (["gasp", "gulp", "surface", "air", "ভাস", "হাঁপা", "খাবি", "বাতাস", "মুখ উপরে"].some((k) => low.includes(k))) {
    addSymptom("Gasping at surface (পানির উপরে উঠে হাঁপানো)");
  }
  if (["red spot", "reddish", "blood", "লাল দাগ", "লালচে", "রক্ত"].some((k) => low.includes(k))) {
    addSymptom("Red spots / hemorrhages (লাল দাগ / রক্তক্ষরণ)");
  }
  if (["ulcer", "sore", "lesion", "wound", "ঘা", "ক্ষত"].some((k) => low.includes(k))) {
    addSymptom("Ulcers / sores (ঘা / ক্ষত)");
  }
  if (["gill", "ফুলকা"].some((k) => low.includes(k))) {
    addSymptom("Gill issue / pale or rotting gills (ফুলকায় সমস্যা / পচা)");
  }
  if (["fin rot", "frayed fin", "পাখনা", "লেজ পচা"].some((k) => low.includes(k))) {
    addSymptom("Fin rot / white margins (পাখনা পচা / সাদা কিনারা)");
  }
  if (["pop eye", "pop-eye", "swollen eye", "চোখ ফোলা"].some((k) => low.includes(k))) {
    addSymptom("Pop-eye / swollen eye (চোখ ফুলে যাওয়া)");
  }
  if (["not eating", "no appetite", "খাবার খাচ্ছে না", "খায় না"].some((k) => low.includes(k))) {
    addSymptom("Reduced appetite (খাবার কম খাওয়া)");
  }

  if (["sudden death", "mass death", "many dead", "হঠাৎ মারা", "অনেক মারা", "শত শত", "মরতাছে", "মারা যাচ্ছে"].some((k) => low.includes(k))) {
    c.death_trend = "sudden_mass";
  } else if (["rising", "more dead", "বাড়ছে", "বাড়ছে"].some((k) => low.includes(k))) {
    c.death_trend = "rapid";
  }

  const mDead = text.match(/(\d+)\s*(টি|টা)?\s*(মাছ)?\s*(মারা|মরেছে|dead)/i);
  if (mDead) c.death_count = mDead[1];

  if (["rain", "cloudy", "বৃষ্টি", "মেঘলা"].some((k) => low.includes(k))) {
    c.water_readings.recent_rain = true;
  }
  const mDo = text.match(/(?:do|oxygen|অক্সিজেন)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
  if (mDo) c.water_readings.dissolved_oxygen_mg_l = parseFloat(mDo[1]);
  const mPh = text.match(/ph\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
  if (mPh) c.water_readings.ph = parseFloat(mPh[1]);
  const mTemp = text.match(/(?:temp|তাপমাত্রা)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
  if (mTemp) c.water_readings.temperature_c = parseFloat(mTemp[1]);
  const mNh3 = text.match(/(?:ammonia|nh3|অ্যামোনিয়া)\s*[:=]?\s*(\d+(?:\.\d+)?)/i);
  if (mNh3) c.water_readings.ammonia_mg_l = parseFloat(mNh3[1]);

  if (["new fish", "নতুন মাছ", "নতুন পোনা"].some((k) => low.includes(k))) {
    c.new_fish_added = true;
  }
}

export function buildPossibleConditions(c: CaseState, hits: KnowledgeEntry[]): PossibleCondition[] {
  const sym = c.symptoms.join(" ").toLowerCase();
  const out: PossibleCondition[] = [];

  if (sym.includes("gasping") || (c.water_readings.dissolved_oxygen_mg_l != null && c.water_readings.dissolved_oxygen_mg_l < 4)) {
    out.push({
      name: "Low Dissolved Oxygen (Water Quality)",
      name_bn: "পুকুরে অক্সিজেনের অভাব (পানির মান)",
      category: "water_quality",
      evidence_for: [sym.includes("gasping") ? "Fish gasping at surface reported" : "Low DO reading"],
      evidence_against: [],
      missing_info: ["Time of day when gasping happens", "Exact DO reading if available"],
      citations: ["https://rr-asia.woah.org/app/uploads/2024/04/bangradesh_qaadr-1-4q_2023.pdf"],
      note: "Always check water quality before assuming infectious disease.",
    });
  }
  if (sym.includes("red spot") || sym.includes("ulcer") || sym.includes("ঘা") || sym.includes("লাল")) {
    out.push({
      name: "Epizootic Ulcerative Syndrome (EUS)",
      name_bn: "ক্ষত রোগ (EUS)",
      category: "disease",
      evidence_for: ["Red spots or ulcerative sores reported"],
      evidence_against: [],
      missing_info: ["Clear close-up photo (optional)", "Water temperature and recent rain"],
      citations: ["https://rr-asia.woah.org/app/uploads/2024/04/bangradesh_qaadr-1-4q_2023.pdf"],
      note: "Cannot be confirmed without laboratory testing.",
    });
    out.push({
      name: "Bacterial Red Disease (Aeromonas sp.)",
      name_bn: "ব্যাকটেরিয়াজনিত লাল দাগ রোগ (Aeromonas)",
      category: "disease",
      evidence_for: ["Red spots / hemorrhages reported"],
      evidence_against: [],
      missing_info: ["Whether eyes are swollen or fins are frayed"],
      citations: ["http://ggfjournals.com/assets/uploads/MIN-412(48-53)_FINAL_(OK).pdf"],
      note: "Requires fisheries officer verification before treatment.",
    });
  }
  if (sym.includes("gill") || sym.includes("fin") || sym.includes("ফুলকা") || sym.includes("পাখনা")) {
    out.push({
      name: "Bacterial Gill Disease / Fin Rot",
      name_bn: "ফুলকা ও পাখনা পচা রোগ",
      category: "disease",
      evidence_for: ["Gill or fin abnormality reported"],
      evidence_against: [],
      missing_info: ["Color of gills", "Pond bottom sludge condition"],
      citations: [
        "https://saulibrary.edu.bd/daatj/public/uploads/JBAU_2009_01_07_27_Volume%207_J.%20Bangladesh%20Agril.%20Univ.%207(1):%20157%E2%80%93162,%202009%20ISSN%201810-3030.pdf",
      ],
      note: "Check dissolved oxygen alongside gill symptoms.",
    });
  }
  if (out.length === 0) {
    out.push({
      name: "Insufficient information (Cannot tell yet)",
      name_bn: "এখনো নিশ্চিত হওয়া যাচ্ছে না (আরও তথ্য প্রয়োজন)",
      category: "unknown",
      evidence_for: [],
      evidence_against: [],
      missing_info: ["Visible body/gill/fin signs", "Mortality count", "Recent weather/water changes"],
      citations: hits[0] ? [hits[0].source_url] : [],
      note: "It is safe and valid to say we cannot tell yet.",
    });
  }
  return out;
}

export function computeUnknowns(c: CaseState): string[] {
  const u: string[] = [];
  if (!c.species.length) u.push("মাছের প্রজাতি / Affected species");
  if (!c.symptoms.length) u.push("দৃশ্যমান লক্ষণ / Visible signs");
  if (!c.death_count && c.death_trend === "unknown") u.push("মৃত্যুর সংখ্যা / Mortality count");
  if (c.water_readings.dissolved_oxygen_mg_l == null && c.water_readings.recent_rain == null) {
    u.push("পানির অবস্থা ও আবহাওয়া / Water & weather");
  }
  return u;
}

export async function generateReply(
  c: CaseState,
  userMessage: string,
  hits: KnowledgeEntry[],
  photo?: PhotoFinding | null
): Promise<{ reply: string; quick_replies: string[]; citations: { title: string; url: string; source?: string }[] }> {
  const apiKey = process.env.GEMINI_API_KEY;
  const modelId = process.env.GEMINI_MODEL_ID || "gemini-3.5-flash-lite";
  const thinkingLevel = process.env.GEMINI_THINKING_LEVEL || "minimal";
  const citations = hits.slice(0, 2).map((k) => ({
    title: c.language === "bn" ? k.title_bn : k.title,
    url: k.source_url,
    source: k.source_name,
  }));

  if (apiKey) {
    const langName = c.language === "bn" ? "Bangla (simple, warm, farmer-friendly)" : "English (simple, clear)";
    const kbContext = hits.map((k) => `- ${k.title}: ${c.language === "bn" ? k.summary_bn : k.summary} (${k.source_url})`).join("\n");
    const systemPrompt =
      `You are FishDoc AI, a careful fish health screening and investigation assistant for fish farmers in Bangladesh.\n` +
      `Respond in ${langName}.\n` +
      `SAFETY RULES:\n- Never give a confirmed diagnosis.\n- Never prescribe antibiotic or chemical doses.\n` +
      `- Check urgency first (gasping at surface, sudden mass deaths, rapidly rising deaths).\n` +
      `- Always consider water quality causes (oxygen, ammonia, pH, temperature, rain, stocking, feed).\n` +
      `- Ask only 1 or 2 follow-up questions at a time.\n` +
      `CURRENT CASE STATE:\n${JSON.stringify(c)}\n\nKNOWLEDGE BASE:\n${kbContext}`;

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKey}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userMessage }] }],
          generationConfig: { thinkingConfig: { thinkingLevel } },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return { reply: text, quick_replies: [], citations };
      }
    } catch {
      // Fall through to safe local reply
    }
  }

  // Fallback reply so the case is never lost
  const lines: string[] = [];
  if (c.urgency.level === "critical" || c.urgency.level === "high") {
    lines.push(c.language === "bn" ? "⚠️ **জরুরি সতর্কতা:** দ্রুত ব্যবস্থা নেওয়া প্রয়োজন।" : "⚠️ **Urgent Alert:** Immediate action needed.");
    const actions = c.language === "bn" ? c.urgency.immediate_actions_bn : c.urgency.immediate_actions_en;
    for (const a of actions) lines.push(`- ${a}`);
  }
  if (photo) {
    lines.push(
      c.language === "bn"
        ? "\n📷 ছবিটি সংরক্ষিত হয়েছে। লক্ষণ ও পানির তথ্য একসাথে যাচাই করা হচ্ছে।"
        : "\n📷 Photo saved. Combining visual check with symptoms and water info."
    );
  }
  lines.push(
    c.language === "bn"
      ? "\n**সম্ভাব্য কারণসমূহ (চূড়ান্ত রোগ নির্ণয় নয়):**"
      : "\n**Possible explanations (not a confirmed diagnosis):**"
  );
  for (const cond of c.possible_conditions.slice(0, 2)) {
    lines.push(`- **${c.language === "bn" ? cond.name_bn : cond.name}**`);
  }
  const quick_replies =
    c.language === "bn"
      ? ["মাছ পানির উপরে হাঁপাচ্ছে", "শরীরে লাল দাগ বা ঘা আছে", "সম্প্রতি বৃষ্টি হয়েছে"]
      : ["Fish gasping at surface", "Red spots or ulcers", "Recent rain/cloudy"];
  return { reply: lines.join("\n").trim(), quick_replies, citations };
}

export async function analyzePhotoWithGemini(
  buffer: Buffer,
  contentType: string,
  lang: "bn" | "en"
): Promise<{ visible_signs: string[]; cannot_see: string[]; possible_explanations: string[]; model_used: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  const modelId = process.env.GEMINI_MODEL_ID || "gemini-3.5-flash-lite";
  if (apiKey) {
    try {
      const prompt =
        `Inspect this fish photo for a Bangladeshi fish farmer. Return STRICT JSON with keys: ` +
        `visible_signs (array of strings), cannot_see (array of strings), possible_explanations (array of strings). ` +
        `Do NOT give a confidence percentage. Do NOT state a confirmed diagnosis. ` +
        `Use ${lang === "bn" ? "simple Bangla" : "simple English"}.`;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKey}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: prompt },
                { inline_data: { mime_type: contentType, data: buffer.toString("base64") } },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            thinkingConfig: { thinkingLevel: "minimal" },
          },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        const parsed = JSON.parse(raw);
        return {
          visible_signs: parsed.visible_signs || [],
          cannot_see: parsed.cannot_see || [],
          possible_explanations: parsed.possible_explanations || [],
          model_used: "vision",
        };
      }
    } catch {
      // Fallback below
    }
  }
  return {
    visible_signs: [lang === "bn" ? "ছবিটি সংরক্ষিত হয়েছে।" : "Photo saved."],
    cannot_see: [lang === "bn" ? "পানির রাসায়নিক মান (অক্সিজেন, অ্যামোনিয়া, pH)" : "Water chemistry (DO, ammonia, pH)"],
    possible_explanations: [
      lang === "bn"
        ? "শুধু ছবি থেকে চূড়ান্ত রোগ নির্ণয় সম্ভব নয়; লক্ষণ ও পানির তথ্য যাচাই করুন।"
        : "Cannot confirm disease from a photo alone; check symptoms and water quality.",
    ],
    model_used: "image-check",
  };
}
