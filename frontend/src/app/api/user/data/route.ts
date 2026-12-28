import { NextResponse } from "next/server";
import { getOwnerId, getSupabaseAdmin } from "@/lib/server/supabase";

export async function DELETE(req: Request) {
  try {
    const ownerId = getOwnerId(req);
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from("cases").delete().eq("owner_id", ownerId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ deleted: true, owner_id: ownerId });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
