import { getAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { localParts } from "@/lib/time";
// a leading = + - @ would run as a formula when the file is opened in Excel, so those cells get an apostrophe
const cell = (v: unknown) => { let s = String(v ?? ""); if (/^[=+\-@\t]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
export async function GET() {
  const me = await getAdmin();
  if (me?.role !== "owner") return new Response("Not allowed", { status: 403 });
  const rows = await sql`select b.*, (select string_agg(t.name, ', ' order by t.sort, t.id) from booking_tables bt join dining_tables t on t.id = bt.table_id where bt.booking_id = b.id) tnames from bookings b order by b.start_at desc`;
  const at = (d: string) => { const x = localParts(new Date(d)); return x.d + " " + x.t; };
  const out = [["Kodi", "Statusi", "Koha", "Persona", "Tavolina", "Klienti", "Telefoni", "Email", "Rasti", "Shënime", "Nga", "Krijuar"], ...rows.map((b) => [b.ref, b.status, at(b.start_at), b.party, b.tnames, b.name, b.phone, b.email, b.occasion, b.notes, b.source, at(b.created_at)])];
  return new Response("\ufeff" + out.map((r) => r.map(cell).join(",")).join("\r\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="prush-rezervimet.csv"', "cache-control": "no-store" } });
}
