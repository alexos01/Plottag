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
const today = () => new Date().toISOString().slice(0, 10);
const add = (d: string, n: number) => new Date(new Date(d).getTime() + n * 864e5).toISOString().slice(0, 10);
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

async function note(uid: string, kind: string, title: string, body: string, url: string, dedupe: string) {
  await db.from("notifications").upsert({ user_id: uid, kind, title, body, url, dedupe }, { onConflict: "user_id,dedupe", ignoreDuplicates: true });
}

async function remind() {
  const t = today();
  // 1. Planned jobs that are due or overdue
  const { data: due } = await db.from("records").select("id,item,rec_date,created_by,plots(owner_id,name,code)")
    .eq("status", "planned").lte("rec_date", t).or(`notified_on.is.null,notified_on.lt.${t}`);
  for (const r of (due || []) as any[]) {
    const p = r.plots;
    for (const u of new Set([r.created_by, p?.owner_id].filter(Boolean))) {
      await note(u as string, "reminder", `Job due: ${r.item}`, `${p?.name || p?.code || "Plot"}: planned for ${r.rec_date}. Open PlotTag and mark it done.`, "?v=plots", `due-${r.id}-${t}`);
    }
  }
  if (due?.length) await db.from("records").update({ notified_on: t }).in("id", due.map((r: any) => r.id));

  // 2. Weather and growth alerts for each plot with a location
  const { data: plots } = await db.from("plots").select("id,name,code,crop,irrigation,lat,lng,owner_id").not("lat", "is", null).not("owner_id", "is", null);
  const cache = new Map<string, any>();
  for (const p of (plots || []) as any[]) {
    const key = `${(+p.lat).toFixed(1)},${(+p.lng).toFixed(1)}`;
    let w = cache.get(key);
    if (w === undefined) {
      try {
        const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lng}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&past_days=2&forecast_days=3&timezone=auto`);
        w = await r.json();
      } catch { w = null; }
      cache.set(key, w);
    }
    const d = w?.daily;
    if (!d?.precipitation_sum || d.precipitation_sum.length < 5) continue;
    const past = sum(d.precipitation_sum.slice(0, 2)), next = sum(d.precipitation_sum.slice(2));
    const min = Math.min(...d.temperature_2m_min.slice(2)), max = Math.max(...d.temperature_2m_max.slice(2));
    const name = p.name || p.code, u = p.owner_id;
    if (min <= 3 && TENDER.has(p.crop)) await note(u, "alert", `Frost risk at ${name}`, `Lows near ${min}°C in the next 3 days. Cover your ${p.crop} at night.`, "?v=plots", `frost-${p.id}-${t}`);
    if (max >= 35) await note(u, "alert", `Very hot at ${name}`, `Highs up to ${max}°C. Water early in the morning and mulch.`, "?v=plots", `heat-${p.id}-${t}`);
    if (next >= 50) await note(u, "alert", `Heavy rain coming to ${name}`, `About ${Math.round(next)} mm expected in 3 days. Hold fertiliser and spraying and check drainage.`, "?v=plots", `rain-${p.id}-${t}`);

    const { data: pl } = await db.from("records").select("rec_date").eq("plot_id", p.id).eq("type", "planting").eq("status", "done").order("rec_date", { ascending: false }).limit(1);
    const planted = pl?.[0]?.rec_date as string | undefined;
    const age = planted ? Math.round((Date.now() - new Date(planted).getTime()) / 864e5) : null;
    const dd = DAYS[p.crop];
    if (age !== null && age >= 0 && age <= (dd?.[1] ?? 120) && p.irrigation !== "Drip" && past + next < 5) {
      const { data: wat } = await db.from("records").select("id").eq("plot_id", p.id).eq("type", "irrigation").eq("status", "done").gte("rec_date", add(t, -3)).limit(1);
      if (!wat?.length) await note(u, "reminder", `Time to water ${name}`, `Little rain recently or forecast, and no watering logged in 3 days. Water ${p.crop} today, early or late in the day.`, "?v=plots", `water-${p.id}-${t}`);
    }
    const gg = GERM[p.crop];
    if (age !== null && gg && planted && age >= gg[1] && age <= gg[1] + 3) {
      const { data: ge } = await db.from("records").select("id").eq("plot_id", p.id).eq("type", "germination").gte("rec_date", planted).limit(1);
      if (!ge?.length) await note(u, "reminder", `${name}: check germination`, `It is day ${age} since planting. Look for seedlings and log a germination check.`, "?v=plots", `germ-${p.id}-${planted}`);
    }
    if (age !== null && dd && age >= dd[0] - 3 && age <= dd[0]) await note(u, "reminder", `${name}: harvest window opening`, `Your ${p.crop} should be nearly ready. Check it and plan your harvest.`, "?v=plots", `harvest-${p.id}-${planted}`);
  }
}

async function send() {
  webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com", Deno.env.get("VAPID_PUBLIC_KEY")!, Deno.env.get("VAPID_PRIVATE_KEY")!);
  const { data: ns } = await db.from("notifications").select("*").is("pushed_at", null).gte("created_at", new Date(Date.now() - 864e5).toISOString()).limit(200);
  for (const n of ns || []) {
    const { data: subs } = await db.from("push_subscriptions").select("*").eq("user_id", n.user_id);
    for (const s of subs || []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: n.title, body: n.body, url: n.url || "./", tag: n.id }));
      } catch (e: any) {
        if (e?.statusCode === 404 || e?.statusCode === 410) await db.from("push_subscriptions").delete().eq("id", s.id);
      }
    }
    await db.from("notifications").update({ pushed_at: new Date().toISOString() }).eq("id", n.id);
  }
  return (ns || []).length;
}

Deno.serve(async (req) => {
  if (req.headers.get("x-cron-secret") !== Deno.env.get("CRON_SECRET")) return new Response("Forbidden", { status: 403 });
  try {
    if (new URL(req.url).searchParams.get("mode") === "remind") await remind();
    const sent = await send();
    return new Response(JSON.stringify({ ok: true, sent }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500 });
  }
});
