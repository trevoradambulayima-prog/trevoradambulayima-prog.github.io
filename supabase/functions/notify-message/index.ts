// Sends an instant email (Resend) and WhatsApp message (CallMeBot)
// when a new message arrives from the portfolio contact form.
// Called by the database trigger with { id }. It never trusts the request body:
// it reads the message itself and only notifies once per message.
// Deployed to Supabase as the Edge Function "notify-message" (JWT check off).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const NOTIFY_EMAIL = Deno.env.get("NOTIFY_EMAIL") ?? "";
const CALLMEBOT_APIKEY = Deno.env.get("CALLMEBOT_APIKEY") ?? "";
const CALLMEBOT_PHONE = Deno.env.get("CALLMEBOT_PHONE") ?? "";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  let id: number;
  try {
    id = Number((await req.json()).id);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  if (!Number.isInteger(id) || id <= 0) return new Response("Bad request", { status: 400 });

  // Claim the message: only the first call for a given id gets a row back
  const { data: m, error } = await db
    .from("messages")
    .update({ notified: true })
    .eq("id", id)
    .eq("notified", false)
    .select("id, created_at, name, contact, subject, message, lang")
    .maybeSingle();
  if (error) return new Response("Database error", { status: 500 });
  if (!m) return new Response("Nothing to send", { status: 200 });

  const results: Record<string, string> = {};

  // 1. Email with Resend
  if (RESEND_API_KEY && NOTIFY_EMAIL) {
    const html = `<h2>New message from your portfolio</h2>
<p><b>Name:</b> ${esc(m.name)}<br><b>Phone / email:</b> ${esc(m.contact)}<br><b>Subject:</b> ${esc(m.subject ?? "")}<br><b>Language:</b> ${esc(m.lang)}</p>
<p style="white-space:pre-wrap">${esc(m.message)}</p>`;
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "Portfolio <onboarding@resend.dev>",
        to: [NOTIFY_EMAIL],
        subject: `New portfolio message from ${m.name}`,
        html,
      }),
    });
    results.email = r.ok ? "sent" : `failed ${r.status}`;
  } else results.email = "skipped (no RESEND_API_KEY / NOTIFY_EMAIL)";

  // 2. WhatsApp with CallMeBot
  if (CALLMEBOT_APIKEY && CALLMEBOT_PHONE) {
    const text = `New portfolio message\nFrom: ${m.name}\nContact: ${m.contact}\nSubject: ${m.subject ?? ""}\n\n${m.message.slice(0, 700)}`;
    const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(CALLMEBOT_PHONE)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(CALLMEBOT_APIKEY)}`;
    const r = await fetch(url);
    results.whatsapp = r.ok ? "sent" : `failed ${r.status}`;
  } else results.whatsapp = "skipped (no CALLMEBOT_APIKEY / CALLMEBOT_PHONE)";

  return new Response(JSON.stringify(results), { headers: { "Content-Type": "application/json" } });
});
