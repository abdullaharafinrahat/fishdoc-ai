import { NextResponse } from "next/server";
import { KNOWLEDGE_BASE, searchKnowledge } from "@/lib/server/knowledge";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q");
  const entries = q ? searchKnowledge(q, 10) : KNOWLEDGE_BASE;
  return NextResponse.json(entries);
}
