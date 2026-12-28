import { NextResponse } from "next/server";
import { getOwnerId, getSupabaseAdmin } from "@/lib/server/supabase";
import { CaseState, ChatMessage } from "@/lib/types";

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

    const { data: msgRows } = await supabase
      .from("messages")
      .select("*")
      .eq("case_id", params.id)
      .order("created_at", { ascending: true });

    const messages: ChatMessage[] = (msgRows || []).map((r) => ({
      id: r.id,
      case_id: r.case_id,
      role: r.role,
      content: r.content,
      quick_replies: r.quick_replies_json || [],
      citations: r.citations_json || [],
      tool_calls: r.tool_calls_json || [],
      photo_id: r.photo_id,
      created_at: r.created_at,
    }));

    return NextResponse.json({ case: caseRow.data_json as CaseState, messages });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  try {
    const ownerId = getOwnerId(req);
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("cases")
      .delete()
      .eq("id", params.id)
      .eq("owner_id", ownerId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ deleted: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
