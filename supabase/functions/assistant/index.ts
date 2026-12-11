// Supabase Edge Function "assistant" (v2: low-cost). Deploy with Verify JWT ON. Secrets: ANTHROPIC_API_KEY (optional ASSISTANT_MODEL).
// Each user gets a small daily number of AI answers (set in the app: Platform admin > App settings). Turn AI off there any time.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const key = Deno.env.get("ANTHROPIC_API_KEY");
    if (!key) return json({ reply: "The assistant isn’t set up yet. Please send this to a person.\n[[HUMAN]]" });

    const caller = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: ok } = await caller.rpc("ai_take");
    if (!ok) return json({ reply: "The assistant is resting for today to keep PlotTag free. A person can help you instead.\n[[HUMAN]]" });

    const { messages, context } = await req.json();
    const system = `You are the support assistant inside PlotTag, a record-keeping app for smallholder vegetable farmers (often in southern Africa).
Help with using the app (plots, QR tags, visitor view, logging or planning work, offline sync, roles, invite codes, billing) and practical crop, soil, water, pest and disease questions.
Be brief (under 120 words), plain English. Never invent pesticide or fertiliser doses: say to follow the product label and ask an extension officer.
If unsure, or the problem is rare or serious, or it is billing, an account issue or an app bug, give safe advice and put [[HUMAN]] alone on the last line.
User context: ${String(context || "").slice(0, 500)}`;
    const clean = (Array.isArray(messages) ? messages : []).slice(-6).map((m: any) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content || "").slice(0, 1500) }));

    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: Deno.env.get("ASSISTANT_MODEL") || "claude-haiku-5-5", max_tokens: 300, system, messages: clean }),
    });
    const d = await r.json();
    if (!r.ok) return json({ reply: "Sorry, the assistant had a problem. A person can help instead.\n[[HUMAN]]" });
    return json({ reply: (d.content || []).map((b: any) => b.text || "").join("") });
  } catch (e) {
    return json({ reply: "Sorry, the assistant had a problem. A person can help instead.\n[[HUMAN]]" });
  }
});
