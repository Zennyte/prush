import { sql } from "@/lib/db";
import { getSettings } from "@/lib/data";
import { isLang, nPeople } from "@/lib/i18n";

const esc = (s: string) => s.replace(/[\\;,]/g, (c) => "\\" + c).replace(/\r?\n/g, "\\n");
const stamp = (d: string | Date) => new Date(d).toISOString().replace(/[-:]|\.\d+/g, "");
export async function GET(req: Request, { params }: { params: Promise<{ lang: string; ref: string }> }) {
  const { ref, lang } = await params, token = new URL(req.url).searchParams.get("t") || "", l = isLang(lang) ? lang : "sq", { company } = await getSettings();
  const [b] = await sql`select * from bookings where ref = ${ref} and manage_token = ${token}`;
  if (!b) return new Response("Not found", { status: 404 });
  const place = [company.address, company.city].filter(Boolean).join(", ");
  const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Prush//Booking//EN", "BEGIN:VEVENT", `UID:${b.id}@prush`, `DTSTAMP:${stamp(b.updated_at)}`, `DTSTART:${stamp(b.start_at)}`, `DTEND:${stamp(b.end_at)}`,
    `SUMMARY:${esc(`${company.name}: ${nPeople(l, b.party)} (${b.ref})`)}`, `LOCATION:${esc(place)}`, `DESCRIPTION:${esc(company.phone)}`, "BEGIN:VALARM", "TRIGGER:-PT3H", "ACTION:DISPLAY", `DESCRIPTION:${esc(company.name)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
  return new Response(body, { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `attachment; filename="prush-${b.ref}.ics"`, "cache-control": "private, no-store" } });
}
