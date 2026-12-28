import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getOwnerId, getSupabaseAdmin } from "@/lib/server/supabase";
import { CaseState } from "@/lib/types";

export async function GET(req: Request) {
  try {
    const ownerId = getOwnerId(req);
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("cases")
      .select("data_json")
      .eq("owner_id", ownerId)
      .order("updated_at", { ascending: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json((data || []).map((r) => r.data_json as CaseState));
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const ownerId = getOwnerId(req);
    const body = await req.json().catch(() => ({}));
    const language = body.language === "en" ? "en" : "bn";
    const now = new Date().toISOString();

    const newCase: CaseState = {
      id: randomUUID(),
      owner_id: ownerId,
      title: body.title || (language === "bn" ? "নতুন কেস" : "New Case"),
      language,
      species: [],
      symptoms: [],
      death_trend: "unknown",
      water_readings: {},
      photos: [],
      possible_conditions: [],
      unknowns: [],
      urgency: {
        level: "low",
        reasons: [],
        immediate_actions_bn: [],
        immediate_actions_en: [],
        refer_immediately: false,
      },
      created_at: now,
      updated_at: now,
    };

    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("cases").insert({
      id: newCase.id,
      owner_id: newCase.owner_id,
      title: newCase.title,
      language: newCase.language,
      data_json: newCase,
      created_at: now,
      updated_at: now,
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(newCase);
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
