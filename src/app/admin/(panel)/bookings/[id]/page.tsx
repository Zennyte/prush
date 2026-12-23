import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { fmtDateTime, localParts } from "@/lib/time";
import { getSettings } from "@/lib/data";
import { siteUrl, waLink } from "@/lib/outbox";
import { nPeople, t, type Key, type Lang } from "@/lib/i18n";
import { deleteBooking, retryMessages, saveBookingNote, setBookingStatus } from "@/lib/admin-actions";
import { Card, Flash, H1, Status } from "@/components/admin-ui";
import { Go } from "@/components/forms";

export const metadata = { title: "Rezervimi" };
export default async function BookingDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; err?: string }> }) {
  const me = await requireAdmin(), l = await getALang(), _ = tr(l), { id } = await params, own = me.role === "owner";
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [b] = await sql`select b.*, (select string_agg(t.name, ', ' order by t.sort, t.id) from booking_tables bt join dining_tables t on t.id = bt.table_id where bt.booking_id = b.id) tnames, (select count(*)::int from bookings o where o.id <> b.id and o.status in ('done','seated') and length(b.phone) > 7 and right(regexp_replace(o.phone, '\\D', '', 'g'), 8) = right(regexp_replace(b.phone, '\\D', '', 'g'), 8)) visits from bookings b where b.id = ${id}`;
  if (!b) notFound();
  const [msgs, { company }] = await Promise.all([sql`select id, channel, kind, recipient, status, last_error, created_at, sent_at from outbox where booking_id = ${id} order by id desc`, getSettings()]);
  if (!b.seen) await sql`update bookings set seen = true where id = ${id}`;
  const bl = b.lang as Lang, start = new Date(b.start_at), link = `${siteUrl()}/${b.lang}/booking/${b.ref}?t=${b.manage_token}`, when = fmtDateTime(start, bl), n = nPeople(bl, b.party), p = localParts(start), end = localParts(new Date(b.end_at)).t;
  const say: Record<Lang, [string, string]> = { sq: [`Përshëndetje ${b.name}! Tavolina juaj te ${company.name} është gati: ${when}, ${n}. Detajet: ${link}`, `Përshëndetje ${b.name}! Ju shkruajmë nga ${company.name} për rezervimin tuaj (${when}, ${n}).`], en: [`Hello ${b.name}! Your table at ${company.name} is booked: ${when}, ${n}. Details: ${link}`, `Hello ${b.name}! This is ${company.name} about your booking (${when}, ${n}).`], de: [`Hallo ${b.name}! Ihr Tisch bei ${company.name} ist reserviert: ${when}, ${n}. Details: ${link}`, `Hallo ${b.name}! Hier ist ${company.name} wegen Ihrer Reservierung (${when}, ${n}).`] };
  const row = (k: string, v: React.ReactNode) => v ? <div className="grid gap-x-4 border-b border-line py-2.5 last:border-0 sm:grid-cols-[150px_1fr]"><dt className="text-muted">{k}</dt><dd className="min-w-0 break-words font-medium">{v}</dd></div> : null;
  const act = (a: string, label: string, cls: string, ask?: string) => <form action={setBookingStatus} key={a}><input type="hidden" name="id" value={id} /><input type="hidden" name="act" value={a} /><Go cls={cls} ask={ask}>{label}</Go></form>;
  return (
    <>
      <p className="mb-3"><Link href={"/admin?day=" + p.d} className="link">← {_("Dita", "The day")}</Link></p>
      <H1 right={<Link className="btn btn-ghost" href={`/admin/bookings/${id}/edit`}>{_("Ndrysho", "Edit")}</Link>}>{b.name} <span className="align-middle font-sans text-[16px]"><Status s={b.status} l={l} /></span></H1>
      <Flash sp={await searchParams} l={l} />
      <dl className="mb-6 grid grid-cols-2 gap-x-8 gap-y-4 rounded-2xl bg-pine p-5 text-white sm:grid-cols-4">{([[_("Ora", "Time"), p.t], [_("Mysafirë", "Guests"), b.party], [_("Tavolina", "Table"), b.tnames || "—"], [_("Kodi", "Code"), b.ref]] as [string, string][]).map(([k, v]) => <div key={k}><dt className="text-[15px] text-white/80">{k}</dt><dd className="num font-display text-[32px] font-semibold leading-tight text-amber">{v}</dd></div>)}</dl>
      <div className="grid items-start gap-6 xl:grid-cols-[1.25fr_1fr]">
        <div className="grid gap-6">
          <Card title={_("Hapi tjetër", "Next step")}><div className="flex flex-wrap gap-2">
            {b.status === "confirmed" && <>{act("seated", _("U ulën në tavolinë", "They're seated"), "btn btn-go")}{b.phone && <a className="btn btn-ghost" target="_blank" rel="noopener" href={waLink(b.phone, say[bl][0])}>{_("Dërgo konfirmimin në WhatsApp", "Send confirmation on WhatsApp")}</a>}{act("no_show", _("Nuk erdhi", "No-show"), "btn btn-bad", _("Tavolina lirohet për të tjerët. Vazhdo?", "The table is released for others. Continue?"))}{act("cancel", _("Anulo", "Cancel"), "btn btn-bad", _("Ta anulojmë? Klienti njoftohet nëse ka dhënë email.", "Cancel it? The guest is told if they gave an email."))}</>}
            {b.status === "seated" && <>{act("done", _("U larguan, tavolina është e lirë", "They left, the table is free"), "btn btn-go")}{act("undo", _("Kthe te “Konfirmuar”", "Back to “Confirmed”"), "btn btn-ghost")}</>}
            {b.status === "done" && act("back", _("Kthe te “Në tavolinë”", "Back to “Seated”"), "btn btn-ghost")}
            {(b.status === "cancelled" || b.status === "no_show") && act("reopen", _("Riktheje rezervimin", "Restore booking"), "btn btn-ghost")}
          </div></Card>
          <Card title={_("Rezervimi", "Booking")}><dl>
            {row(_("Koha", "When"), `${fmtDateTime(start, l)} – ${end}`)}
            {row(_("Telefoni", "Phone"), b.phone && <span className="flex flex-wrap gap-x-5"><a className="link" href={"tel:" + b.phone.replace(/[^\d+]/g, "")}>{b.phone}</a><a className="link" target="_blank" rel="noopener" href={waLink(b.phone, say[bl][1])}>WhatsApp ↗</a></span>)}
            {row("Email", b.email && <a className="link" href={"mailto:" + b.email}>{b.email}</a>)}
            {row(_("Rasti", "Occasion"), b.occasion && t(l, ("occ_" + b.occasion) as Key))}{row(_("Alergji ose kërkesa", "Allergies or requests"), b.notes)}
            {row(_("Vizita të mëparshme", "Earlier visits"), b.visits || "")}
            {row(_("Ardhur nga", "Came from"), `${{ web: _("Faqja", "Website"), phone: _("Telefoni", "Phone"), walkin: _("Pa rezervim", "Walk-in") }[b.source as "web"]} · ${fmtDateTime(new Date(b.created_at), l)}`)}{row(_("Gjuha", "Language"), { sq: "Shqip", en: "English", de: "Deutsch" }[bl])}{row(_("Faqja e klientit", "Guest's page"), <a className="link" href={link} target="_blank" rel="noopener">{_("Hape", "Open")} ↗</a>)}
          </dl></Card>
          <Card title={_("Shënim i brendshëm", "Internal note")}><form key={b.admin_note} action={saveBookingNote} className="grid gap-3"><input type="hidden" name="id" value={id} /><textarea name="admin_note" aria-label={_("Shënim i brendshëm", "Internal note")} rows={3} defaultValue={b.admin_note} className="input" /><Go cls="btn btn-ghost justify-self-start">{_("Ruaj shënimin", "Save note")}</Go></form></Card>
        </div>
        <div className="grid gap-6">
          <Card title={_("Njoftimet e dërguara", "Messages sent")}>{!msgs.length && <p className="text-muted">{_("Asnjë.", "None.")}</p>}<ul className="divide-y divide-line">{msgs.map((m) => <li key={m.id} className="flex items-center justify-between gap-3 py-2.5"><span className="min-w-0 break-words">{m.channel === "email" ? "Email" : "WhatsApp"} · {m.recipient}<br /><span className={"text-[15px] " + (m.status === "failed" ? "font-semibold text-bad" : "text-muted")}>{m.status === "sent" ? `${_("U dërgua", "Sent")} ${fmtDateTime(new Date(m.sent_at), l)}` : m.last_error === "not_configured" ? _("Pret: nuk është lidhur ende", "Waiting: not connected yet") : m.status === "failed" ? _("Nuk u dërgua", "Not sent") : _("Po dërgohet", "Sending")}</span></span>{m.status !== "sent" && <form action={retryMessages}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="back" value={"/admin/bookings/" + id} /><Go cls="btn btn-ghost">{_("Provo përsëri", "Try again")}</Go></form>}</li>)}</ul></Card>
          {own && ["cancelled", "no_show", "done"].includes(b.status) && <form action={deleteBooking}><input type="hidden" name="id" value={id} /><Go cls="btn btn-bad" ask={_("Fshihet përgjithmonë, bashkë me të dhënat e klientit. Vazhdo?", "This deletes it for good, with the guest's data. Continue?")}>{_("Fshije përgjithmonë", "Delete for good")}</Go></form>}
        </div>
      </div>
    </>
  );
}
