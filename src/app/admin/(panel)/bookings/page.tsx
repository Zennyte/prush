import Link from "next/link";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { STATUS, tr } from "@/lib/words";
import { fmtDateTime, kosovoTime, addDays } from "@/lib/time";
import { Flash, H1, Status } from "@/components/admin-ui";

export const metadata = { title: "Rezervimet" };
const PER = 50;
export default async function Bookings({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const me = await requireAdmin(), l = await getALang(), _ = tr(l), sp = await searchParams;
  const st = STATUS[sp.s] ? sp.s : "", q = String(sp.q || "").trim().slice(0, 60), when = ["past", "all"].includes(sp.when) ? sp.when : q ? "all" : "upcoming", page = Math.max(0, Math.trunc(Number(sp.p)) || 0);
  const day = /^20\d{2}-\d{2}-\d{2}$/.test(sp.day || "") && kosovoTime(sp.day, "00:00") ? sp.day : "", d0 = kosovoTime(day || "2020-01-01", "00:00")!.toISOString(), d1 = kosovoTime(addDays(day || "2020-01-01", 1), "00:00")!.toISOString();
  const like = "%" + q.toLowerCase().replace(/[\\%_]/g, "\\$&") + "%", digits = q.replace(/\D/g, "");
  const rows = await sql`select b.*, count(*) over ()::int n, (select string_agg(t.name, ', ' order by t.sort, t.id) from booking_tables bt join dining_tables t on t.id = bt.table_id where bt.booking_id = b.id) tnames from bookings b
    where (${st} = '' or b.status = ${st})
      and (${q} = '' or lower(b.ref || ' ' || b.name || ' ' || b.email || ' ' || b.phone) like ${like} or (length(${digits}) >= 5 and regexp_replace(b.phone, '\\D', '', 'g') like ${"%" + digits + "%"}))
      and (${day} = '' or (b.start_at >= ${d0} and b.start_at < ${d1}))
      and (${when} = 'all' or ${day} <> '' or (${when} = 'upcoming' and b.end_at >= now() and b.status in ('confirmed','seated')) or (${when} = 'past' and (b.end_at < now() or b.status not in ('confirmed','seated'))))
    order by case when ${when} = 'upcoming' then extract(epoch from b.start_at) else -extract(epoch from b.start_at) end limit ${PER} offset ${page * PER}`;
  const total = rows[0]?.n || 0;
  const link = (p: number) => "/admin/bookings?" + new URLSearchParams({ ...(q && { q }), ...(st && { s: st }), when, ...(day && { day }), p: String(p) });
  return (
    <>
      {/* the file is a download, not a page */}
      <H1 right={<>{me.role === "owner" && <a className="btn btn-ghost" href={"/admin/export"} download>{_("Shkarko për Excel", "Download for Excel")}</a>}<Link className="btn btn-go" href="/admin/bookings/new">+ {_("Rezervim i ri", "New booking")}</Link></>}>{_("Rezervimet", "Bookings")}</H1>
      <Flash sp={sp} l={l} />
      <form className="mb-5 grid gap-3 sm:grid-cols-3 xl:grid-cols-[2fr_1fr_1fr_1fr_auto] xl:items-end">
        <label className="field">{_("Kërko", "Search")}<input name="q" defaultValue={q} placeholder={_("Emri, telefoni, kodi", "Name, phone, code")} className="input" type="search" /></label>
        <label className="field">{_("Koha", "Time")}<select name="when" defaultValue={when} className="input"><option value="upcoming">{_("Aktive dhe të ardhshme", "Active and upcoming")}</option><option value="past">{_("Të kaluara", "Past")}</option><option value="all">{_("Të gjitha", "All")}</option></select></label>
        <label className="field">{_("Statusi", "Status")}<select name="s" defaultValue={st} className="input"><option value="">{_("Të gjitha", "All")}</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v[l === "en" ? 1 : 0]}</option>)}</select></label>
        <label className="field">{_("Dita", "Day")}<input type="date" name="day" defaultValue={day} className="input" /></label>
        <div className="flex gap-2 self-end"><button className="btn h-[46px]">{_("Filtro", "Filter")}</button><Link className="btn btn-ghost h-[46px]" href="/admin/bookings">{_("Pastro", "Clear")}</Link></div>
      </form>
      <p className="mb-2 text-muted" role="status">{total} {_("rezervime", total === 1 ? "booking" : "bookings")}</p>
      {!rows.length && <p className="rounded-2xl border border-dashed border-line bg-card p-8 text-center text-muted">{_("Asnjë rezervim nuk përputhet me këtë kërkim.", "No booking matches this search.")}</p>}
      {rows.length > 0 && <ul className="overflow-hidden rounded-2xl border border-line bg-card">{rows.map((r) => (
        <li key={r.id} className="border-b border-line last:border-0"><Link href={"/admin/bookings/" + r.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 p-4 hover:bg-paper lg:grid-cols-[190px_1.4fr_100px_150px_120px]">
          <b className="num">{!r.seen && <span className="mr-1.5 inline-block size-2.5 rounded-full bg-amber" title={_("E re", "New")} />}{fmtDateTime(new Date(r.start_at), l)}</b>
          <span className="order-3 lg:order-none">{r.name}<br /><span className="num text-[15px] text-muted">{r.ref} {r.phone && "· " + r.phone}</span></span>
          <span className="order-4 text-right lg:order-none lg:text-left">{r.party} {_("veta", r.party === 1 ? "guest" : "guests")}</span>
          <span className="order-5 text-muted lg:order-none">{r.tnames && `${_("Tavolina", "Table")} ${r.tnames}`}</span>
          <span className="order-2 text-right lg:order-none"><Status s={r.status} l={l} /></span></Link></li>))}</ul>}
      {total > PER && <nav className="mt-4 flex gap-2">{page > 0 && <Link className="btn btn-ghost" href={link(page - 1)}>← {_("Mbrapa", "Back")}</Link>}{(page + 1) * PER < total && <Link className="btn btn-ghost" href={link(page + 1)}>{_("Para", "Next")} →</Link>}</nav>}
    </>
  );
}
