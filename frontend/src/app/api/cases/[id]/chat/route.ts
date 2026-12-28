import { randomUUID } from "crypto";
import { getOwnerId, getSupabaseAdmin } from "@/lib/server/supabase";
import { checkUrgency } from "@/lib/server/urgency";
import { sanitizeAssistantText } from "@/lib/server/safety";
import { searchKnowledge } from "@/lib/server/knowledge";
import { buildPossibleConditions, computeUnknowns, extractFactsFromText, generateReply } from "@/lib/server/llm";
import { CaseState, ChatMessage } from "@/lib/types";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const ownerId = getOwnerId(req);
  const body = await req.json().catch(() => ({}));
  const messageText = String(body.message || "").trim();
  const language: "bn" | "en" = body.language === "en" ? "en" : "bn";
  const photoId: string | null = body.photo_id || null;

  if (!messageText) {
    return new Response(JSON.stringify({ detail: "Message is required" }), { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { data: caseRow, error } = await supabase
    .from("cases")
    .select("data_json")
    .eq("id", params.id)
    .eq("owner_id", ownerId)
    .maybeSingle();

  if (error || !caseRow) {
    return new Response(JSON.stringify({ detail: "Case not found" }), { status: 404 });
  }

  const c = caseRow.data_json as CaseState;
  c.language = language;
  const now = new Date().toISOString();

  // Save user message
  const userMsg: ChatMessage = {
    id: randomUUID(),
    case_id: c.id,
    role: "user",
    content: messageText,
    quick_replies: [],
    citations: [],
    tool_calls: [],
    photo_id: photoId,
    created_at: now,
  };
  await supabase.from("messages").insert({
    id: userMsg.id,
    case_id: userMsg.case_id,
    role: userMsg.role,
    content: userMsg.content,
    quick_replies_json: [],
    citations_json: [],
    tool_calls_json: [],
    photo_id: photoId,
    created_at: now,
  });

  // Update structured case
  extractFactsFromText(c, messageText);
  if (c.title === "নতুন কেস" || c.title === "New Case") {
    c.title = messageText.slice(0, 40) + (messageText.length > 40 ? "..." : "");
  }
  c.urgency = checkUrgency(c, messageText);
  const kbHits = searchKnowledge([messageText, ...c.symptoms, ...c.species].join(" "), 3);
  c.possible_conditions = buildPossibleConditions(c, kbHits);
  c.unknowns = computeUnknowns(c);
  c.updated_at = new Date().toISOString();

  const photo = photoId ? c.photos.find((p) => p.id === photoId) || null : null;
  const gen = await generateReply(c, messageText, kbHits, photo);
  const safe = sanitizeAssistantText(gen.reply, c.language);

  await supabase
    .from("cases")
    .update({
      title: c.title,
      language: c.language,
      data_json: c,
      updated_at: c.updated_at,
    })
    .eq("id", c.id)
    .eq("owner_id", ownerId);

  const assistantMsg: ChatMessage = {
    id: randomUUID(),
    case_id: c.id,
    role: "assistant",
    content: safe.text,
    quick_replies: gen.quick_replies,
    citations: gen.citations,
    tool_calls: [],
    created_at: new Date().toISOString(),
  };

  await supabase.from("messages").insert({
    id: assistantMsg.id,
    case_id: assistantMsg.case_id,
    role: assistantMsg.role,
    content: assistantMsg.content,
    quick_replies_json: assistantMsg.quick_replies,
    citations_json: assistantMsg.citations,
    tool_calls_json: [],
    created_at: assistantMsg.created_at,
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
      send({ type: "meta", tool_calls: [], case: c });
      const text = assistantMsg.content;
      for (let i = 0; i < text.length; i += 28) {
        send({ type: "delta", text: text.slice(i, i + 28) });
      }
      send({ type: "done", message: assistantMsg, case: c });
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
