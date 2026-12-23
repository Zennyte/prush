import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { getSettings, getTables } from "@/lib/data";
import { localParts } from "@/lib/time";
import { BookingEditor } from "@/components/BookingEditor";
import { H1 } from "@/components/admin-ui";
export const metadata = { title: "Ndrysho rezervimin" };
export default async function EditBooking({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin(); const l = await getALang(), { id } = await params; if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [b] = await sql`select b.*, coalesce((select array_agg(table_id) from booking_tables where booking_id = b.id), '{}') tids from bookings b where id = ${id}`; if (!b) notFound();
  const [{ booking: r }, tables] = await Promise.all([getSettings(), getTables()]), p = localParts(new Date(b.start_at));
  return <><H1>{tr(l)("Ndrysho", "Edit")} <span className="num">{b.ref}</span></H1><BookingEditor l={l} tables={tables} rules={r} v={{ id, day: p.d, time: p.t, stay: Math.round((+new Date(b.end_at) - +new Date(b.start_at)) / 60000), party: b.party, tables: b.tids, name: b.name, phone: b.phone, email: b.email, occasion: b.occasion, notes: b.notes, lang: b.lang, source: b.source }} /></>;
}
