// Supabase Edge Function "admin-reset". Lets a space admin (or the platform admin) set a temporary password for a user.
// Deploy normally (Verify JWT ON). Uses the built-in secrets; nothing extra to add.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown) => new Response(JSON.stringify(b), { headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const svc = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: { user } } = await caller.auth.getUser();
    if (!user) return json({ error: "Not signed in" });
    const { uid, password } = await req.json();
    if (!uid || !password || String(password).length < 8) return json({ error: "Password must be at least 8 characters" });

    const { data: me } = await svc.from("profiles").select("role,org_id").eq("id", user.id).single();
    const { data: target } = await svc.from("profiles").select("org_id").eq("id", uid).single();
    const { data: callerPA } = await svc.from("platform_admins").select("user_id").eq("user_id", user.id).maybeSingle();
    const { data: targetPA } = await svc.from("platform_admins").select("user_id").eq("user_id", uid).maybeSingle();
    const allowed = !!callerPA || (me?.role === "admin" && !!me.org_id && me.org_id === target?.org_id && !targetPA && uid !== user.id);
    if (!allowed) return json({ error: "You are not allowed to reset this person’s password" });

    const r = await svc.auth.admin.updateUserById(uid, { password });
    if (r.error) return json({ error: r.error.message });
    return json({ ok: true });
  } catch (e) {
    return json({ error: String(e) });
  }
});
