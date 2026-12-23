import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { nPeople, t, type Key, type Lang } from "@/lib/i18n";
import { getSettings } from "@/lib/data";
import { fmtDateTime } from "@/lib/time";
import { waLink } from "@/lib/outbox";
import { cancelBooking } from "@/lib/actions";

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };
type P = { params: Promise<{ lang: string; ref: string }>; searchParams: Promise<{ t?: string; new?: string }> };
export default async function Booking({ params, searchParams }: P) {
  const { lang: lg, ref } = await params, lang = lg as Lang, { t: token, new: isNew } = await searchParams;
  if (!token || typeof token !== "string") notFound();
  const { company: co, booking } = await getSettings();
  const [b] = await sql`select b.*, (select min(t.area) from booking_tables bt join dining_tables t on t.id = bt.table_id where bt.booking_id = b.id) area, b.start_at > now() + ${booking.cancelMinutes} * interval '1 minute' as can from bookings b where b.ref = ${ref} and b.manage_token = ${token}`;
  if (!b) notFound();
  const open = b.status === "confirmed", fresh = isNew && open, when = fmtDateTime(new Date(b.start_at), lang);
  const rows: [string, string][] = ([[t(lang, "t_day"), when], [t(lang, "t_party"), nPeople(lang, b.party)], [t(lang, "t_area"), b.area ? t(lang, ("area_" + b.area) as Key) : ""], [t(lang, "name"), b.name], [t(lang, "occasion"), b.occasion ? t(lang, ("occ_" + b.occasion) as Key) : ""], [t(lang, "ask"), b.notes], [t(lang, "address"), co.address.includes(co.city) ? co.address : [co.address, co.city].filter(Boolean).join(", ")]] as [string, string][]).filter((r) => r[1]);
  return (
    <section className="page"><div className="wrap"><div className={"done" + (fresh ? " fresh" : "")}>
      <h1>{t(lang, fresh ? "done_title" : "your_booking")}</h1>
      {fresh && <p>{t(lang, "done_sub")}</p>}
      <div className="glass pass"><p className="code-l">{t(lang, "code")}</p><p className="ref" data-ref>{b.ref}</p><p><span className={"status " + b.status}>{t(lang, ("st_" + b.status) as Key)}</span></p>
        <dl className="recap">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>
      <div className="actions">
        {open && <a className="btn btn-hot" href={`/${lang}/booking/${b.ref}/ics?t=${token}`}>{t(lang, "ics")}</a>}
        {co.whatsapp && <a className="btn btn-line" target="_blank" rel="noopener" href={waLink(co.whatsapp, t(lang, "wa_msg", { ref: b.ref, d: when, p: nPeople(lang, b.party) }))}>{t(lang, "wa_us")}</a>}
        {!open && <Link className="btn btn-hot" href={`/${lang}/book`}>{t(lang, "order")}</Link>}
      </div>
      {open && <p className="demo-note">{t(lang, "keep_link")}</p>}
      {open && (b.can ? <details className="cancel"><summary className="btn btn-line">{t(lang, "cancel")}</summary><form action={cancelBooking} className="cancel-box"><input type="hidden" name="ref" value={b.ref} /><input type="hidden" name="t" value={token} /><input type="hidden" name="lang" value={lang} /><p>{t(lang, "cancel_sure")}</p><button className="btn btn-red">{t(lang, "cancel_yes")}</button></form></details>
        : <p className="demo-note">{t(lang, "cancel_late")}</p>)}
    </div></div></section>
  );
}
