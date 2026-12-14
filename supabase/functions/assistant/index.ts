// Supabase Edge Function "assistant" (Ollama version). Deploy with Verify JWT ON.
// Secrets: OLLAMA_API_KEY (from ollama.com/settings/keys). Optional: OLLAMA_MODEL, OLLAMA_URL.
//   - Ollama cloud (default): OLLAMA_URL = https://ollama.com and a key is required.
//   - Your own Ollama server: set OLLAMA_URL to its public https address; the key is optional.
// Each person gets a small daily number of AI answers (Super admin > Settings). The assistant also receives the best
// matching answers your team has written (the "kb" field from the app), so human answers make it better over time.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const HUMAN = "\n[[HUMAN]]";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const base = (Deno.env.get("OLLAMA_URL") || "https://ollama.com").replace(/\/$/, "");
    const key = Deno.env.get("OLLAMA_API_KEY") || "";
    if (!key && base === "https://ollama.com") return json({ reply: "The assistant isn’t set up yet. Please send this to a person." + HUMAN });
    const auth: Record<string, string> = key ? { Authorization: `Bearer ${key}` } : {};

    const caller = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: ok } = await caller.rpc("ai_take");
    if (!ok) return json({ reply: "The assistant is resting for today to keep PlotTag free. A person can help you instead." + HUMAN });

    const { messages, context, kb } = await req.json();
    const known = (Array.isArray(kb) ? kb : []).slice(0, 3).map((k: any, i: number) => `${i + 1}. Q: ${String(k.q).slice(0, 200)}\n   A: ${String(k.a).slice(0, 500)}`).join("\n");
    const system = `You are the support assistant inside PlotTag, a record-keeping app for smallholder vegetable farmers (often in southern Africa).
Help with using the app (plots, QR tags, visitor view, logging or planning work, germination checks, offline sync, roles, invite codes, billing) and practical crop, soil, water, pest and disease questions.
Be brief (under 120 words), plain English, no jargon. Never invent pesticide or fertiliser doses: say to follow the product label and ask an extension officer.
${known ? `Answers our own team has already given to similar questions. Prefer these when they fit:\n${known}\n` : ""}If you are unsure, or the problem is rare or serious, or it is about billing, an account or an app bug, give safe advice and put [[HUMAN]] alone on the last line.
User context: ${String(context || "").slice(0, 500)}`;
    const clean = (Array.isArray(messages) ? messages : []).slice(-6).map((m: any) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content || "").slice(0, 1500) }));

    const chat = (model: string) => fetch(`${base}/api/chat`, {
      method: "POST", headers: { "Content-Type": "application/json", ...auth },
      body: JSON.stringify({ model, messages: [{ role: "system", content: system }, ...clean], stream: false, options: { temperature: 0.3, num_predict: 400 } }),
    });
    let model = Deno.env.get("OLLAMA_MODEL") || "gemma4:31b";
    let r = await chat(model);
    if (!r.ok) { // the model name may have changed: pick one that exists
      const t = await fetch(`${base}/api/tags`, { headers: auth }).then((x) => x.json()).catch(() => ({ models: [] }));
      const names: string[] = (t.models || []).map((m: any) => m.name || m.model);
      const pick = names.find((n) => /gpt-oss/.test(n)) || names.find((n) => /gemma/.test(n)) || names[0];
      if (pick && pick !== model) { model = pick; r = await chat(model); }
    }
    if (!r.ok) return json({ reply: "Sorry, the assistant had a problem. A person can help instead." + HUMAN });
    const d = await r.json();
    const reply = String(d?.message?.content || "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    return json({ reply: reply || "Sorry, I could not answer that. A person can help." + HUMAN });
  } catch (_e) {
    return json({ reply: "Sorry, the assistant had a problem. A person can help instead." + HUMAN });
  }
});
