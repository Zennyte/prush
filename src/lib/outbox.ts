import "server-only";
import nodemailer from "nodemailer";
import type { TransactionSql } from "postgres";
import { sql } from "./db";
import { getSettings } from "./data";
import { fmtDateTime } from "./time";
import { nPeople, t, type Key, type Lang } from "./i18n";

// Every message is written to the "outbox" table in the same step as the booking itself, then sent.
// If sending fails it stays there and is tried again, and the owner sees it in the panel. Nothing is lost.

export const siteUrl = () => (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL) || "http://localhost:3000").replace(/\/$/, "");
export const emailReady = () => !!((process.env.SMTP_USER && process.env.SMTP_PASS) || process.env.RESEND_API_KEY);
export const whatsappReady = () => !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);

type Mail = { subject: string; text: string; html: string; replyTo?: string };
export async function sendEmail(to: string, m: Mail) {
  const { company } = await getSettings();
  const from = process.env.MAIL_FROM || `"${company.name} ${company.tagline}" <${process.env.SMTP_USER}>`;
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    const port = Number(process.env.SMTP_PORT || 465);
    const tr = nodemailer.createTransport({ host: process.env.SMTP_HOST || "smtp.gmail.com", port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS.replace(/\s/g, "") },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000 });
    await tr.sendMail({ from, to, subject: m.subject, text: m.text, html: m.html, replyTo: m.replyTo || undefined });
  } else if (process.env.RESEND_API_KEY) {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", signal: AbortSignal.timeout(15000), headers: { authorization: "Bearer " + process.env.RESEND_API_KEY, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM || "Prush <onboarding@resend.dev>", to: [to], subject: m.subject, text: m.text, html: m.html, reply_to: m.replyTo || undefined }) });
    if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
  } else throw new Error("not_configured");
}
/** WhatsApp only lets a business start a chat with a template Meta has approved (text in README). */
async function sendWhatsApp(to: string, params: string[]) {
  if (!whatsappReady()) throw new Error("not_configured");
  const base = process.env.WHATSAPP_API_URL || "https://graph.facebook.com/" + (process.env.WHATSAPP_API_VERSION || "v24.0");
  const r = await fetch(`${base}/${process.env.WHATSAPP_PHONE_ID}/messages`, { method: "POST", signal: AbortSignal.timeout(15000),
    headers: { authorization: "Bearer " + process.env.WHATSAPP_TOKEN, "content-type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: to.replace(/\D/g, ""), type: "template",
      template: { name: process.env.WHATSAPP_TEMPLATE || "booking_alert", language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "sq" },
        components: [{ type: "body", parameters: params.map((x) => ({ type: "text", text: x.replace(/\s+/g, " ").trim() || "-" })) }] } }) });
  if (!r.ok) throw new Error(`WhatsApp ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
type Btn = { label: string; href: string };
export function mail(subject: string, o: { title: string; lead: string; code?: string; rows?: [string, string][]; buttons?: Btn[]; foot?: string; replyTo?: string }): Mail {
  const rows = (o.rows || []).filter((r) => r[1]);
  return { subject, replyTo: o.replyTo,
    text: [o.title, o.lead, o.code, rows.map(([k, v]) => `${k}: ${v}`).join("\n"), ...(o.buttons || []).map((b) => `${b.label}: ${b.href}`), o.foot].filter(Boolean).join("\n\n"),
    html: `<!doctype html><html><body style="margin:0;background:#EDE7DF;font-family:Arial,Helvetica,sans-serif;color:#171717"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden" cellpadding="0" cellspacing="0">
<tr><td style="background:#17110E;padding:18px 24px;color:#FF8A4C;font-size:20px;font-weight:bold;letter-spacing:1px">PRUSH</td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 8px;font-size:22px;line-height:1.25;color:#17110E">${esc(o.title)}</h1><p style="margin:0 0 18px;font-size:16px;line-height:1.5">${esc(o.lead)}</p>
${o.code ? `<p style="margin:0 0 18px"><span style="display:inline-block;border:2px solid #171717;border-radius:8px;padding:8px 16px;font-size:24px;font-weight:bold;letter-spacing:3px">${esc(o.code)}</span></p>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.map(([k, v]) => `<tr><td style="padding:8px 12px 8px 0;border-top:1px solid #E7E0D8;color:#5E554D;font-size:14px;vertical-align:top">${esc(k)}</td><td style="padding:8px 0;border-top:1px solid #E7E0D8;font-size:15px;font-weight:bold">${esc(v)}</td></tr>`).join("")}</table>
${(o.buttons || []).map((b, i) => `<p style="margin:16px 0 0"><a href="${esc(b.href)}" style="display:inline-block;background:${i ? "#17110E" : "#E8622C"};color:${i ? "#ffffff" : "#ffffff"};text-decoration:none;font-weight:bold;font-size:16px;padding:13px 22px;border-radius:10px">${esc(b.label)}</a></p>`).join("")}
${o.foot ? `<p style="margin:20px 0 0;font-size:13px;line-height:1.5;color:#5E554D">${esc(o.foot)}</p>` : ""}</td></tr></table></td></tr></table></body></html>` };
}
export const waLink = (phone: string, text = "") => {
  let n = phone.replace(/[^\d+]/g, "").replace(/^\+/, "").replace(/^00/, "");
  if (/^0\d{8}$/.test(n)) n = "383" + n.slice(1); // 049 123 456 is a Kosovo number
  return `https://wa.me/${n}${text ? "?text=" + encodeURIComponent(text) : ""}`;
};

type Tx = TransactionSql | typeof sql;
export type Event = "new" | "customer_cancelled" | "confirmed" | "cancelled" | "changed" | "reminder";
const TXT: Record<string, [string, string, string][]> = {
  // [subject, title, lead] in sq, en, de
  confirmed: [["Tavolina juaj është gati", "Tavolina është e juaja", "Rezervimi u konfirmua. Shihemi së shpejti."], ["Your table is booked", "The table is yours", "Your booking is confirmed. See you soon."], ["Ihr Tisch ist reserviert", "Der Tisch gehört Ihnen", "Ihre Reservierung ist bestätigt. Bis bald."]],
  cancelled: [["Rezervimi u anulua", "Rezervimi juaj u anulua", "Nëse kjo është gabim, na shkruani ose rezervoni përsëri."], ["Booking cancelled", "Your booking was cancelled", "If this is a mistake, message us or book again."], ["Reservierung storniert", "Ihre Reservierung wurde storniert", "Falls das ein Irrtum ist, schreiben Sie uns oder reservieren Sie erneut."]],
  changed: [["Rezervimi u ndryshua", "Rezervimi juaj u ndryshua", "Këto janë të dhënat e reja. Nëse diçka nuk është në rregull, na shkruani."], ["Booking changed", "Your booking was changed", "These are the new details. If something isn’t right, message us."], ["Reservierung geändert", "Ihre Reservierung wurde geändert", "Das sind die neuen Daten. Wenn etwas nicht stimmt, schreiben Sie uns."]],
  reminder: [["Kujtesë: ju presim sot", "Ju presim sot", "Tavolina juaj është gati. Nëse nuk vini dot, anulojeni me një prekje."], ["Reminder: see you today", "See you today", "Your table is ready. If you can’t make it, cancel with one tap."], ["Erinnerung: bis heute", "Bis heute", "Ihr Tisch ist bereit. Wenn Sie nicht kommen können, stornieren Sie mit einem Tipp."]],
};
TXT.new = TXT.confirmed; TXT.customer_cancelled = TXT.cancelled;

/** Writes the messages for one event. Call it inside the same transaction as the change. */
export async function queue(tx: Tx, bookingId: string, ev: Event) {
  const { company, notify } = await getSettings();
  const [b] = await tx`select b.*, (select string_agg(t.name, ', ' order by t.sort) from booking_tables bt join dining_tables t on t.id = bt.table_id where bt.booking_id = b.id) tables, (select min(t.area) from booking_tables bt join dining_tables t on t.id = bt.table_id where bt.booking_id = b.id) area from bookings b where b.id = ${bookingId}`;
  if (!b) return;
  const lang = b.lang as Lang, url = siteUrl(), at = new Date(b.start_at);
  const rows = (l: Lang): [string, string][] => [[t(l, "t_day"), fmtDateTime(at, l)], [t(l, "t_party"), nPeople(l, b.party)], [t(l, "t_area"), b.area ? t(l, ("area_" + b.area) as Key) : ""], [t(l, "occasion"), b.occasion ? t(l, ("occ_" + b.occasion) as Key) : ""], [t(l, "ask"), b.notes]];
  const add = (channel: string, to: string, payload: object) => tx`insert into outbox (booking_id, channel, kind, recipient, payload) values (${bookingId}, ${channel}, ${ev}, ${to}, ${sql.json(payload as never)})`;
  if (ev === "new" || ev === "customer_cancelled") {
    const isNew = ev === "new", title = isNew ? "Rezervim i ri" : "Klienti anuloi rezervimin", when = fmtDateTime(at, "sq");
    const m = mail(`${title}: ${nPeople("sq", b.party)}, ${when}`, { title, lead: isNew ? `Tavolina ${b.tables || "—"} u mbajt për ta. Nuk keni nevojë të bëni asgjë.` : "Tavolina është përsëri e lirë.", code: b.ref,
      rows: [["Klienti", b.name], ["Telefoni", b.phone], ["Email", b.email], ["Tavolina", b.tables || ""], ...rows("sq")],
      buttons: [{ label: "Hape në panel", href: `${url}/admin/bookings/${b.id}` }, { label: "Shkruaji klientit në WhatsApp", href: waLink(b.phone, `Përshëndetje ${b.name}! Jemi ${company.name}. Për rezervimin ${b.ref} (${when}, ${nPeople("sq", b.party)}):`) }], replyTo: b.email || undefined });
    for (const to of String(notify.email).split(/[,;\s]+/).filter(Boolean)) await add("email", to, m);
    for (const to of String(notify.whatsapp).split(/[,;]+/).map((x) => x.trim()).filter(Boolean)) await add("whatsapp", to, { params: [title, String(b.ref), when, nPeople("sq", b.party), `${b.name}, ${b.phone}`, String(b.tables || "-")] });
  }
  if (b.email && notify.customerEmails) {
    const [subject, title, lead] = TXT[ev][["sq", "en", "de"].indexOf(lang)];
    await add("email", b.email, mail(`${subject} · ${company.name}`, { title, lead, code: b.ref, rows: rows(lang), replyTo: company.email || undefined,
      buttons: [{ label: t(lang, "your_booking"), href: `${url}/${lang}/booking/${b.ref}?t=${b.manage_token}` }], foot: [company.name + " " + company.tagline, company.address, company.phone].filter(Boolean).join(" · ") }));
  }
}

/** Sends what is waiting. Safe to run at the same time from several places: each message is claimed by one runner. */
export async function flush(limit = 20) {
  await sql`update outbox set status = 'failed', last_error = last_error || ' (too old)' where status in ('waiting','sending') and created_at < now() - interval '3 days'`;
  const rows = await sql<{ id: string; channel: string; recipient: string; payload: Mail & { params: string[] }; tries: number }[]>`
    update outbox set status = 'sending', next_at = now() + interval '5 minutes' where id in (
      select id from outbox where status in ('waiting','sending') and next_at <= now() order by id limit ${limit} for update skip locked) returning id, channel, recipient, payload, tries`;
  let sent = 0;
  await Promise.all(rows.map(async (m) => {
    try {
      if (m.channel === "email") await sendEmail(m.recipient, m.payload); else await sendWhatsApp(m.recipient, m.payload.params);
      await sql`update outbox set status = 'sent', sent_at = now(), last_error = '', tries = tries + 1 where id = ${m.id}`; sent++;
    } catch (e) {
      const err = String((e as Error).message || e).slice(0, 300), off = err === "not_configured";
      const tries = m.tries + (off ? 0 : 1), wait = off ? 10 : [1, 5, 15, 60, 180, 360, 720][tries - 1] || 720;
      await sql`update outbox set status = ${tries >= 8 ? "failed" : "waiting"}, tries = ${tries}, last_error = ${err}, next_at = now() + ${wait} * interval '1 minute' where id = ${m.id}`;
    }
  }));
  return { taken: rows.length, sent };
}
