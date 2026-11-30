// Lets the site owner change the profile photo from the website.
// Protected by the ADMIN_PASSWORD secret (set it in Supabase > Edge Functions > Secrets).
// Stores the photo as site/profile.jpg in Supabase Storage (public bucket).
// Deployed to Supabase as the Edge Function "upload-photo" (JWT check off).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = [
  "https://trevoradambulayima-prog.github.io",
];
const ADMIN_PASSWORD = Deno.env.get("ADMIN_PASSWORD") ?? "";
const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Vary": "Origin",
});

// Constant-time comparison so the password can't be guessed from timing
const same = async (a: string, b: string) => {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
};

const json = (body: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);
  if (!ADMIN_PASSWORD) return json({ error: "not_configured" }, 503, origin);

  let form: FormData;
  try { form = await req.formData(); } catch { return json({ error: "bad_request" }, 400, origin); }
  const password = String(form.get("password") ?? "");
  const file = form.get("photo");

  if (!(await same(password, ADMIN_PASSWORD))) {
    await new Promise((r) => setTimeout(r, 1500)); // slow down guessing
    return json({ error: "wrong_password" }, 401, origin);
  }
  if (!(file instanceof File)) return json({ error: "no_file" }, 400, origin);
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return json({ error: "bad_type" }, 400, origin);
  if (file.size > 3 * 1024 * 1024) return json({ error: "too_big" }, 400, origin);

  const { error } = await db.storage.from("site").upload("profile.jpg", file, {
    upsert: true,
    contentType: file.type,
    cacheControl: "60",
  });
  if (error) return json({ error: "upload_failed" }, 500, origin);

  const { data } = db.storage.from("site").getPublicUrl("profile.jpg");
  return json({ ok: true, url: data.publicUrl }, 200, origin);
});
