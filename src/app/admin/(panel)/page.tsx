import Link from "next/link";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { t, type Key } from "@/lib/i18n";
import { addDays, dayParts, kosovoDay, kosovoTime, localParts } from "@/lib/time";
import { setBookingStatus } from "@/lib/admin-actions";
import { emailReady, waLink } from "@/lib/outbox";
import { getHours, getSettings, getTables } from "@/lib/data";
import { Card, Flash, H1, Status } from "@/components/admin-ui";
import { Go } from "@/components/forms";

export const metadata = { title: "Sot" };
const min = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3));
export default async function Today({ searchParams }: { searchParams: Promise<{ saved?: string; err?: string; day?: string }> }) {
  const me = await requireAdmin(), l = await getALang(), _ = tr(l), sp = await searchParams, today = kosovoDay(), day = /^20\d{2}-\d{2}-\d{2}$/.test(sp.day || "") && kosovoTime(sp.day!, "00:00") ? sp.day! : today;
  const a = kosovoTime(day, "00:00")!, z = kosovoTime(addDays(day, 1), "00:00")!, [s, h, tables] = await Promise.all([getSettings(), getHours(), getTables()]), hours = h.on(day);
  const rows = await sql`select b.*, coalesce((select array_agg(table_id) from booking_tables where booking_id = b.id), '{}') tids, (select string_agg(t.name, ', ' order by t.sort, t.id) from booking_tables bt join dining_tables t on t.id = bt.table_id where bt.booking_id = b.id) tnames
    from bookings b where b.start_at >= ${a.toISOString()} and b.start_at < ${z.toISOString()} order by b.start_at, b.created_at`;
  const live = rows.filter((b) => ["confirmed", "seated", "done"].includes(b.status)), now = +new Date(), back = `/admin?day=${day}`;
  const guests = (x: { party?: number }[]) => x.reduce((n, b) => n + (b.party || 0), 0), seated = rows.filter((b) => b.status === "seated"), wait = rows.filter((b) => b.status === "confirmed");
  const at = (d: string) => (+new Date(d) - +a) / 60000, o0 = hours ? min(hours.open) : 720, c0 = hours ? min(hours.close) : 1440, from = Math.floor(Math.min(o0, ...live.map((b) => at(b.start_at))) / 60) * 60, to = Math.ceil(Math.max(c0, ...live.map((b) => at(b.end_at))) / 60) * 60, pc = (m: number) => ((m - from) / (to - from)) * 100 + "%", nowM = (now - +a) / 60000;
  const p = dayParts(day, l), title = day === today ? _("Sot", "Today") : day === addDays(today, 1) ? _("Nesër", "Tomorrow") : p.long[0].toUpperCase() + p.long.slice(1);
  const act = (b: { id?: string }, k: string, label: string, cls: string, ask?: string) => <form action={setBookingStatus}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="act" value={k} /><input type="hidden" name="back" value={back} /><Go cls={cls} ask={ask}>{label}</Go></form>;
  const todo = me.role !== "owner" || day !== today ? [] : [!emailReady() && _("Lidhni emailin, që rezervimet t’ju vijnë edhe kur paneli është i mbyllur.", "Connect email, so bookings reach you even when this panel is closed."), (!s.company.phone || s.company.phone.includes("000 000")) && _("Shkruani telefonin dhe adresën e vërtetë.", "Enter the real phone and address."), !s.company.live && _("Faqja është në version demo. Kur çdo gjë të jetë gati, ndizeni te Cilësimet.", "The site is in demo mode. When all is ready, switch it on in Settings.")].filter(Boolean) as string[];
  const used = tables.filter((x) => x.active || live.some((b) => b.tids.includes(x.id)));
  return (
    <>
      <H1 right={<><Link className="btn btn-ghost" href="/admin/bookings/new?walk=1">{_("Pa rezervim", "Walk-in")}</Link><Link className="btn btn-go" href={`/admin/bookings/new?day=${day}`}>+ {_("Rezervim", "Booking")}</Link></>}>{title} <span className="num text-[22px] text-muted">{p.d} {p.m}</span></H1>
      <Flash sp={sp} l={l} />
      {todo.length > 0 && <Card className="mb-6 !border-[#E0B24A] !bg-[#FFF7E3]" title={_("Para se ta hapni për klientë", "Before you open to guests")}><ul className="grid gap-2">{todo.map((x) => <li key={x}>• {x}</li>)}</ul><Link className="btn mt-4" href="/admin/settings">{_("Hap cilësimet", "Open settings")}</Link></Card>}
      <form className="mb-5 flex flex-wrap items-center gap-2"><Link className="btn btn-ghost" href={`/admin?day=${addDays(day, -1)}`} aria-label={_("Dita e kaluar", "Previous day")}>←</Link><input type="date" name="day" defaultValue={day} key={day} aria-label={_("Dita", "Day")} className="input !w-auto" /><button className="btn btn-ghost">{_("Shko", "Go")}</button><Link className="btn btn-ghost" href={`/admin?day=${addDays(day, 1)}`} aria-label={_("Dita tjetër", "Next day")}>→</Link>{day !== today && <Link className="btn btn-ghost" href="/admin">{_("Sot", "Today")}</Link>}<span className="ml-1 text-muted">{hours ? `${hours.open} – ${hours.close}` : _("Mbyllur këtë ditë", "Closed this day")}</span></form>
      <dl className="mb-6 grid grid-cols-2 gap-x-8 gap-y-5 rounded-2xl bg-pine p-5 text-white sm:grid-cols-4">{([[_("Rezervime", "Bookings"), live.length], [_("Mysafirë", "Guests"), guests(live)], [_("Priten ende", "Still to come"), guests(wait)], [_("Në tavolinë tani", "Seated now"), guests(seated)]] as [string, number][]).map(([k, v]) => <div key={k}><dt className="text-[15px] text-white/80">{k}</dt><dd className="num font-display text-[38px] font-semibold leading-none text-amber">{v}</dd></div>)}</dl>
      <Card title={_("Mysafirët", "Guests")} className="mb-6">
        {!rows.length && <p className="text-muted">{_("Ende asnjë rezervim për këtë ditë.", "No bookings for this day yet.")}</p>}
        <ul className="divide-y divide-line">{rows.map((b) => { const late = b.status === "confirmed" && +new Date(b.start_at) + 10 * 60000 < now;
          return <li key={b.id} className={"grid gap-x-4 gap-y-3 py-3.5 first:pt-0 last:pb-0 lg:grid-cols-[1fr_auto] lg:items-center" + (["cancelled", "no_show"].includes(b.status) ? " opacity-60" : "")}>
            <Link href={"/admin/bookings/" + b.id} className="grid grid-cols-[64px_1fr] gap-3"><span className={"num font-display text-[23px] font-semibold leading-tight" + (late ? " text-bad" : "")}>{localParts(new Date(b.start_at)).t}</span><span className="min-w-0">{!b.seen && <span className="mr-1.5 inline-block size-2.5 rounded-full bg-amber" title={_("E re", "New")} />}<b>{b.name}</b> · {b.party} {_("veta", b.party === 1 ? "guest" : "guests")} {b.tnames && <>· {_("Tavolina", "Table")} <b>{b.tnames}</b></>} <Status s={b.status} l={l} />{late && <span className="ml-2 font-semibold text-bad">{_("me vonesë", "late")}</span>}{(b.occasion || b.notes) && <span className="block break-words text-[15px] text-muted">{[b.occasion && t(l, ("occ_" + b.occasion) as Key), b.notes].filter(Boolean).join(" · ")}</span>}</span></Link>
            <div className="flex flex-wrap gap-2">{b.status === "confirmed" && <>{b.phone && <a className="btn btn-ghost" href={waLink(b.phone)} target="_blank" rel="noopener">WhatsApp</a>}{(late || day < today) && act(b, "no_show", _("Nuk erdhi", "No-show"), "btn btn-bad")}{day <= today && act(b, "seated", _("U ulën", "Seated"), "btn btn-go")}</>}{b.status === "seated" && act(b, "done", _("U larguan", "Left"), "btn")}</div></li>; })}</ul>
      </Card>
      <Card title={_("Tavolinat", "Tables")}><div className="-mx-5 overflow-x-auto px-5 pb-2"><div className="min-w-[760px]">
        <div className="tl-row !min-h-0"><span /><div className="relative h-6 text-[13px] text-muted">{Array.from({ length: (to - from) / 60 }, (_x, i) => <span key={i} className="num absolute" style={{ left: pc(from + i * 60) }}>{String(((from / 60) + i) % 24).padStart(2, "0")}:00</span>)}</div></div>
        {used.map((x) => <div key={x.id} className="tl-row"><Link href={`/admin/bookings/new?day=${day}&table=${x.id}`} className="hover:underline"><b>{x.name}</b> <small className="text-muted">{x.seats}</small></Link>
          <div className="tl" style={{ backgroundSize: `${100 / ((to - from) / 60)}% 100%` }}>{day === today && nowM > from && nowM < to && <i className="tl-now" style={{ left: pc(nowM) }} />}{live.filter((b) => b.tids.includes(x.id)).map((b) => <Link key={b.id} href={"/admin/bookings/" + b.id} className={"tl-b " + b.status} style={{ left: pc(at(b.start_at)), width: `calc(${((at(b.end_at) - at(b.start_at)) / (to - from)) * 100}% - 3px)` }} title={`${b.name}, ${b.party}`}>{b.party} · {b.name}</Link>)}</div></div>)}
      </div></div><p className="mt-3 text-[15px] text-muted">{_("Prekni emrin e tavolinës për rezervim të ri në të.", "Tap a table's name to book it.")}</p></Card>
    </>
  );
}
