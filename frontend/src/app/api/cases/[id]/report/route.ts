import { NextResponse } from "next/server";
import { getOwnerId, getSupabaseAdmin } from "@/lib/server/supabase";
import { SAFE_REFERRAL_BN, SAFE_REFERRAL_EN } from "@/lib/server/safety";
import { CaseReport, CaseState } from "@/lib/types";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  try {
    const ownerId = getOwnerId(req);
    const supabase = getSupabaseAdmin();
    const { data: caseRow, error } = await supabase
      .from("cases")
      .select("data_json")
      .eq("id", params.id)
      .eq("owner_id", ownerId)
      .maybeSingle();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!caseRow) return NextResponse.json({ detail: "Case not found" }, { status: 404 });

    const c = caseRow.data_json as CaseState;
    const isBn = c.language === "bn";
    const summary = isBn
      ? `এই কেসে ${c.symptoms.length}টি লক্ষণ, ${c.photos.length}টি ছবি এবং ${c.possible_conditions.length}টি সম্ভাব্য কারণ নথিভুক্ত আছে।`
      : `This case records ${c.symptoms.length} symptom(s), ${c.photos.length} photo(s), and ${c.possible_conditions.length} possible explanation(s).`;

    const next_steps = (isBn ? c.urgency.immediate_actions_bn : c.urgency.immediate_actions_en).length
      ? isBn
        ? c.urgency.immediate_actions_bn
        : c.urgency.immediate_actions_en
      : isBn
      ? [
          "নিকটস্থ উপজেলা মৎস্য কর্মকর্তার সাথে এই রিপোর্টটি শেয়ার করুন।",
          "সম্ভব হলে পুকুরের পানির অক্সিজেন, pH ও অ্যামোনিয়া পরীক্ষা করুন।",
        ]
      : [
          "Share this report with your local Upazila Fisheries Officer.",
          "Test pond dissolved oxygen, pH, and ammonia if possible.",
        ];

    const report: CaseReport = {
      case_id: c.id,
      generated_at: new Date().toISOString(),
      title: c.title,
      language: c.language,
      urgency: c.urgency,
      summary,
      species: c.species,
      symptoms: c.symptoms,
      affected_count: c.affected_count,
      death_count: c.death_count,
      water_readings: c.water_readings,
      photos: c.photos,
      possible_conditions: c.possible_conditions,
      unknowns: c.unknowns,
      next_steps,
      disclaimer: isBn ? SAFE_REFERRAL_BN : SAFE_REFERRAL_EN,
      citations: [],
    };
    return NextResponse.json(report);
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
