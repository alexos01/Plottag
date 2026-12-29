// Supabase Edge Function "notify". Creates reminders and sends push notifications.
// Deploy with "Verify JWT" switched OFF (Edge Functions > notify > Details), and add these secrets:
//   CRON_SECRET (any long random text), VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (e.g. mailto:you@example.com)
// Schedule it in Integrations > Cron: every minute (send) and daily with ?mode=remind. Send header x-cron-secret.
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const DAYS: Record<string, [number, number]> = { Tomato: [75, 100], Spinach: [40, 60], Cabbage: [70, 120], Onion: [90, 150], Carrot: [70, 100], "Green pepper": [70, 90], Maize: [90, 130], Beans: [55, 75], Potato: [90, 120] };
const GERM: Record<string, [number, number]> = { Tomato: [5, 10], Spinach: [5, 10], Cabbage: [4, 7], Onion: [7, 10], Carrot: [10, 21], "Green pepper": [7, 14], Maize: [4, 7], Beans: [5, 10], Potato: [14, 28] };
const TENDER = new Set(["Tomato", "Green pepper", "Maize", "Beans", "Potato"]);
const today = () => new Date(Date.now() + 2 * 36e5).toISOString().slice(0, 10); // the date in Eswatini and South Africa (UTC+2, no daylight saving)
const add = (d: string, n: number) => new Date(new Date(d).getTime() + n * 864e5).toISOString().slice(0, 10);
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

// The database returns at most 1,000 rows at a time, so keep asking until there are no more.
async function all(q: () => any) {
  const out: any[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await q().range(i, i + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
// Run many small jobs, a few at a time
async function pool<T>(items: T[], n: number, f: (x: T) => Promise<unknown>) {
  const q = [...items];
  await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { while (q.length) await f(q.shift()!); }));
}

async function remind() {
  const t = today(), notes: any[] = [];
  const note = (user_id: string, kind: string, title: string, body: string, url: string, dedupe: string) => { notes.push({ user_id, kind, title, body, url, dedupe }); };
  const save = async () => { for (const c of chunk(notes.splice(0), 500)) { const { error } = await db.from("notifications").upsert(c, { onConflict: "user_id,dedupe", ignoreDuplicates: true }); if (error) throw error; } };

  // 1. Planned jobs that are due or overdue
  const due = await all(() => db.from("records").select("id,item,rec_date,created_by,plots(owner_id,name,code)")
    .eq("status", "planned").lte("rec_date", t).or(`notified_on.is.null,notified_on.lt.${t}`).order("id"));
  for (const r of due) {
    const p = r.plots;
    for (const u of new Set([r.created_by, p?.owner_id].filter(Boolean))) {
      note(u as string, "reminder", `Job due: ${r.item}`, `${p?.name || p?.code || "Plot"}: planned for ${r.rec_date}. Open PlotTag and mark it done.`, "?v=plots", `due-${r.id}-${t}`);
    }
  }
  await save();
  await pool(chunk(due.map((r) => r.id), 100), 4, (ids) => db.from("records").update({ notified_on: t }).in("id", ids));

  // 2. Weather and growth alerts for each plot with a location. Plots close together share one weather request.
  const plots = await all(() => db.from("plots").select("id,name,code,crop,irrigation,lat,lng,owner_id").not("lat", "is", null).not("owner_id", "is", null).order("id"));
  const cell = (p: any) => `${(+p.lat).toFixed(1)},${(+p.lng).toFixed(1)}`, weather = new Map<string, any>();
  await pool([...new Set(plots.map(cell))], 8, async (k) => {
    const [la, lo] = k.split(",");
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&past_days=2&forecast_days=3&timezone=auto`, { signal: AbortSignal.timeout(10000) });
      weather.set(k, (await r.json()).daily);
    } catch { /* no weather for this area today */ }
  });

  await pool(chunk(plots, 100), 4, async (group) => {
    const recs = await all(() => db.from("records").select("id,plot_id,type,rec_date").in("plot_id", group.map((p) => p.id)).eq("status", "done").in("type", ["planting", "irrigation", "germination"]).gte("rec_date", add(t, -400)).order("id"));
    const by = new Map<string, any[]>();
    for (const r of recs) by.set(r.plot_id, [...(by.get(r.plot_id) || []), r]);
    for (const p of group) {
      const d = weather.get(cell(p));
      if (!d?.precipitation_sum || d.precipitation_sum.length < 5) continue;
      const past = sum(d.precipitation_sum.slice(0, 2)), next = sum(d.precipitation_sum.slice(2));
      const min = Math.min(...d.temperature_2m_min.slice(2)), max = Math.max(...d.temperature_2m_max.slice(2));
      const name = p.name || p.code, u = p.owner_id, mine = by.get(p.id) || [];
      if (min <= 3 && TENDER.has(p.crop)) note(u, "alert", `Frost risk at ${name}`, `Lows near ${min}°C in the next 3 days. Cover your ${p.crop} at night.`, "?v=plots", `frost-${p.id}-${t}`);
      if (max >= 35) note(u, "alert", `Very hot at ${name}`, `Highs up to ${max}°C. Water early in the morning and mulch.`, "?v=plots", `heat-${p.id}-${t}`);
      if (next >= 50) note(u, "alert", `Heavy rain coming to ${name}`, `About ${Math.round(next)} mm expected in 3 days. Hold fertiliser and spraying and check drainage.`, "?v=plots", `rain-${p.id}-${t}`);

      const planted = mine.filter((r) => r.type === "planting").map((r) => r.rec_date as string).sort().pop();
      const age = planted ? Math.round((Date.now() - new Date(planted).getTime()) / 864e5) : null;
      const dd = DAYS[p.crop];
      if (age !== null && age >= 0 && age <= (dd?.[1] ?? 120) && p.irrigation !== "Drip" && past + next < 5 && !mine.some((r) => r.type === "irrigation" && r.rec_date >= add(t, -3))) {
        note(u, "reminder", `Time to water ${name}`, `Little rain recently or forecast, and no watering logged in 3 days. Water ${p.crop} today, early or late in the day.`, "?v=plots", `water-${p.id}-${t}`);
      }
      const gg = GERM[p.crop];
      if (age !== null && gg && planted && age >= gg[1] && age <= gg[1] + 3 && !mine.some((r) => r.type === "germination" && r.rec_date >= planted)) {
        note(u, "reminder", `${name}: check germination`, `It is day ${age} since planting. Look for seedlings and log a germination check.`, "?v=plots", `germ-${p.id}-${planted}`);
      }
      if (age !== null && dd && age >= dd[0] - 3 && age <= dd[0]) note(u, "reminder", `${name}: harvest window opening`, `Your ${p.crop} should be nearly ready. Check it and plan your harvest.`, "?v=plots", `harvest-${p.id}-${planted}`);
    }
  });
  await save();
}

async function send() {
  webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com", Deno.env.get("VAPID_PUBLIC_KEY")!, Deno.env.get("VAPID_PRIVATE_KEY")!);
  const { data: waiting, error } = await db.from("notifications").select("id").is("pushed_at", null).gte("created_at", new Date(Date.now() - 864e5).toISOString()).order("created_at").limit(1000);
  if (error) throw error;
  let sent = 0;
  for (const ids of chunk((waiting || []).map((n: any) => n.id), 100)) {
    // Mark them first and send only the ones this run marked, so two runs at the same moment never send twice
    const { data: ns } = await db.from("notifications").update({ pushed_at: new Date().toISOString() }).in("id", ids).is("pushed_at", null).select("id,user_id,title,body,url");
    if (!ns?.length) continue;
    const { data: subs } = await db.from("push_subscriptions").select("*").in("user_id", [...new Set(ns.map((n: any) => n.user_id))]);
    const jobs = ns.flatMap((n: any) => (subs || []).filter((s: any) => s.user_id === n.user_id).map((s: any) => ({ n, s })));
    await pool(jobs, 20, async ({ n, s }: any) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: n.title, body: n.body, url: n.url || "./", tag: n.id }), { timeout: 10000 });
        sent++;
      } catch (e: any) {
        if (e?.statusCode === 404 || e?.statusCode === 410) await db.from("push_subscriptions").delete().eq("id", s.id);
      }
    });
  }
  return sent;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("CRON_SECRET");
  if (!secret || req.headers.get("x-cron-secret") !== secret) return new Response("Forbidden", { status: 403 });
  try {
    if (new URL(req.url).searchParams.get("mode") === "remind") await remind();
    const sent = await send();
    return new Response(JSON.stringify({ ok: true, sent }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ error: "failed, see the function logs" }), { status: 500 });
  }
});
