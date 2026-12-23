import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { getHours, getSettings, getTables } from "@/lib/data";
import { kosovoDay, localParts } from "@/lib/time";
import { BookingEditor } from "@/components/BookingEditor";
import { H1 } from "@/components/admin-ui";
export const metadata = { title: "Rezervim i ri" };
export default async function NewBooking({ searchParams }: { searchParams: Promise<{ day?: string; walk?: string; table?: string }> }) {
  await requireAdmin(); const l = await getALang(), sp = await searchParams, [{ booking: r }, tables, h] = await Promise.all([getSettings(), getTables(), getHours()]);
  const today = kosovoDay(), day = !sp.walk && /^20\d{2}-\d{2}-\d{2}$/.test(sp.day || "") ? sp.day! : today, now = localParts(new Date()).t, open = h.on(day)?.open || "12:00", time = sp.walk ? now : day === today && now > "18:30" ? now.slice(0, 3) + (now.slice(3) < "30" ? "30" : "45") : open > "19:00" ? open : "19:00";
  return <><H1>{sp.walk ? tr(l)("Pa rezervim", "Walk-in") : tr(l)("Rezervim i ri", "New booking")}</H1><BookingEditor l={l} tables={tables} rules={r} v={{ id: "", day, time, stay: r.stay, party: 2, tables: tables.filter((t) => t.id === Number(sp.table)).map((t) => t.id), name: "", phone: "", email: "", occasion: "", notes: "", lang: "sq", source: sp.walk ? "walkin" : "phone" }} /></>;
}
