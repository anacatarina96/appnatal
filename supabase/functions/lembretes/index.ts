// AppNatal — Edge Function "lembretes".
// Corre de hora a hora (ver cron.sql). A quem tem avisos ativos para esta hora,
// envia: "Tens N prémios por resgatar hoje."
// Secrets necessários: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const env = (k: string) => Deno.env.get(k) ?? "";

function agora(tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).map((x) => [x.type, x.value]),
  );
  return { dia: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour) };
}

Deno.serve(async (req) => {
  if (!env("CRON_SECRET") || req.headers.get("x-cron-secret") !== env("CRON_SECRET")) {
    return new Response("Não autorizado", { status: 401 });
  }
  webpush.setVapidDetails(env("VAPID_SUBJECT"), env("VAPID_PUBLIC_KEY"), env("VAPID_PRIVATE_KEY"));
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));

  const { data: subs, error } = await db.from("push_subs").select("*");
  if (error) return new Response(error.message, { status: 500 });

  let enviados = 0;
  for (const s of subs ?? []) {
    let t;
    try { t = agora(s.tz || "Europe/Lisbon"); } catch { t = agora("Europe/Lisbon"); }
    if (t.hora !== s.hora || s.ultimo === t.dia) continue;

    await db.from("push_subs").update({ ultimo: t.dia }).eq("endpoint", s.endpoint);
    const { data: apps } = await db.from("apps").select("feito").eq("user_id", s.user_id);
    const falta = (apps ?? []).filter((a) => a.feito !== t.dia).length;
    if (!falta) continue;

    try {
      await webpush.sendNotification(s.sub, JSON.stringify({
        title: "AppNatal 🎁",
        body: `Tens ${falta} ${falta === 1 ? "prémio" : "prémios"} por resgatar hoje.`,
      }));
      enviados++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint);
    }
  }
  return Response.json({ enviados });
});
