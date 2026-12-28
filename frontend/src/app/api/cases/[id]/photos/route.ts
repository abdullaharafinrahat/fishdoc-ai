import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getOwnerId, getSupabaseAdmin, PHOTOS_BUCKET } from "@/lib/server/supabase";
import { analyzePhotoWithGemini } from "@/lib/server/llm";
import { CaseState, PhotoFinding } from "@/lib/types";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 8 * 1024 * 1024;

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const ownerId = getOwnerId(req);
    const supabase = getSupabaseAdmin();
    const { data: caseRow, error } = await supabase
      .from("cases")
      .select("data_json")
      .eq("id", params.id)
      .eq("owner_id", ownerId)
      .maybeSingle();

    if (error || !caseRow) {
      return NextResponse.json({ detail: "Case not found" }, { status: 404 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ detail: "No file uploaded" }, { status: 400 });
    }
    const contentType = (file.type || "").toLowerCase();
    if (!ALLOWED_TYPES.has(contentType)) {
      return NextResponse.json({ detail: "Only JPEG, PNG, and WebP images are allowed." }, { status: 400 });
    }
    const arrayBuf = await file.arrayBuffer();
    if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > MAX_BYTES) {
      return NextResponse.json({ detail: "Image size exceeds 8 MB limit." }, { status: 400 });
    }

    const buffer = Buffer.from(arrayBuf);
    const ext = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
    const photoId = randomUUID();
    const objectPath = `${ownerId}/${params.id}/${photoId}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(PHOTOS_BUCKET)
      .upload(objectPath, buffer, { contentType, upsert: false });

    if (uploadError) {
      return NextResponse.json({ detail: `Storage upload failed: ${uploadError.message}` }, { status: 500 });
    }

    const { data: pub } = supabase.storage.from(PHOTOS_BUCKET).getPublicUrl(objectPath);
    const c = caseRow.data_json as CaseState;
    const vision = await analyzePhotoWithGemini(buffer, contentType, c.language);

    const finding: PhotoFinding = {
      id: photoId,
      filename: file.name || `${photoId}.${ext}`,
      content_type: contentType,
      size_bytes: arrayBuf.byteLength,
      quality_ok: true,
      quality_issues: [],
      metrics: {},
      visible_signs: vision.visible_signs,
      cannot_see: vision.cannot_see,
      possible_explanations: vision.possible_explanations,
      model_used: vision.model_used,
      classifier_status: "experimental_not_validated",
      uploaded_at: new Date().toISOString(),
      url: pub.publicUrl,
    };

    c.photos.push(finding);
    c.updated_at = new Date().toISOString();
    await supabase
      .from("cases")
      .update({ data_json: c, updated_at: c.updated_at })
      .eq("id", c.id)
      .eq("owner_id", ownerId);

    return NextResponse.json(finding);
  } catch (err: unknown) {
    return NextResponse.json(
      { detail: err instanceof Error ? err.message : "Upload error" },
      { status: 500 }
    );
  }
}
