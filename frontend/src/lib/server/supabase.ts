import { createClient, SupabaseClient } from "@supabase/supabase-js";

export const PHOTOS_BUCKET = "fishdoc-photos";

export function getSupabaseAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error("Supabase URL and key are not configured in environment variables.");
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getOwnerId(req: Request): string {
  const raw = (req.headers.get("x-user-id") || "guest").trim();
  return raw.slice(0, 80) || "guest";
}
