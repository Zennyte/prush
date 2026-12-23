import { sql } from "@/lib/db";
import { getSettings } from "@/lib/data";
import { flush, mail, queue, siteUrl } from "@/lib/outbox";
import { kosovoDay, kosovoTime, localParts } from "@/lib/time";

export const maxDuration = 60;
/** Runs every morning: sends what is waiting, reminds guests about tonight, gives the owner the day's list, tidies up. Running it twice does no harm. */
export async function GET(req: Request) {
  if (process.env.CRON_SECRET && req.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET) return new Response(null, { status: 401 });
  const { notify, company } = await getSettings(), today = kosovoDay(), t0 = kosovoTime(today, "00:00")!.toISOString(), t1 = kosovoTime(kosovoDay(1), "00:00")!.toISOString();
  // guests who are gone but were never ticked off: closed quietly, so yesterday's tables don't stay "seated"
  await sql`update bookings set status = 'done', updated_at = now() where status = 'seated' and end_at < now() - interval '3 hours'`;
  const due = await sql<{ id: string }[]>`select id from bookings b where status = 'confirmed' and email <> '' and start_at >= now() and start_at < ${t1} and created_at < now() - interval '6 hours' and not exists (select 1 from outbox where booking_id = b.id and kind = 'reminder')`;
  for (const b of due) await queue(sql, b.id, "reminder");
  const [first] = await sql`insert into settings (key, value) values ('last_daily', ${sql.json(today)}) on conflict (key) do update set value = excluded.value where settings.value <> excluded.value returning key`;
  if (first && notify.dailySummary && notify.email) {
    const day = await sql`select b.*, (select string_agg(t.name, ', ' order by t.sort, t.id) from booking_tables bt join dining_tables t on t.id = bt.table_id where bt.booking_id = b.id) tnames from bookings b where status = 'confirmed' and start_at >= ${t0} and start_at < ${t1} order by start_at`;
    if (day.length) {
      const n = day.reduce((s, b) => s + b.party, 0), m = mail(`Sot: ${day.length} rezervime, ${n} veta · ${company.name}`, { title: "Lista e sotme", lead: `${day.length} rezervime, ${n} veta.`, rows: day.map((b) => [`${localParts(new Date(b.start_at)).t} · ${b.party} veta`, `${b.name}, tavolina ${b.tnames || "—"}${b.notes ? ` (${b.notes})` : ""}`]), buttons: [{ label: "Hape panelin", href: siteUrl() + "/admin" }] });
      for (const to of notify.email.split(/[,;\s]+/).filter(Boolean)) await sql`insert into outbox (channel, kind, recipient, payload) values ('email', 'daily', ${to}, ${sql.json(m as never)})`;
    }
  }
  const r = await flush(50);
  await sql`delete from hits where at < now() - interval '1 day'`;
  await sql`delete from password_resets where expires_at < now()`;
  await sql`delete from outbox where created_at < now() - interval '60 days'`;
  await sql`delete from images i where created_at < now() - interval '1 day' and not exists (select 1 from menu_items where image_url = '/photo/' || i.id::text)`;
  return Response.json({ ok: true, sent: r.sent });
}
