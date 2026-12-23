"use server";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sql } from "./db";
import { AREAS, getSettings, type Area } from "./data";
import { isLang, t, type Key, type Lang } from "./i18n";
import { allow } from "./limit";
import { isTaken, newRef, newToken, OCC } from "./booking";
import { assignTable, slotTimes, stayMinutes } from "./tables";
import { addDays, kosovoDay, kosovoTime } from "./time";
import { flush, queue } from "./outbox";

export type BookState = { error?: string; fields?: Record<string, string>; gone?: number } | null;
const langOf = (fd: FormData): Lang => (isLang(String(fd.get("lang"))) ? (String(fd.get("lang")) as Lang) : "sq");
const Guest = z.object({
  name: z.string().trim().min(2).max(90), phone: z.string().trim().max(30).regex(/^[+0-9 ()/.-]+$/).refine((x) => x.replace(/\D/g, "").length >= 8),
  email: z.union([z.literal(""), z.string().trim().toLowerCase().max(120).email()]), occasion: z.enum(OCC as [string, ...string[]]), notes: z.string().trim().max(500),
});
class Gone extends Error {}

export async function createBooking(prev: BookState, fd: FormData): Promise<BookState> {
  const lang = langOf(fd), str = (k: string) => String(fd.get(k) ?? "");
  const fail = (k: Key, fields?: Record<string, string>, gone = false): BookState => ({ error: t(lang, k), fields, gone: (prev?.gone || 0) + (gone ? 1 : 0) });
  if (fd.get("website")) return fail("err_form"); // a hidden field: only robots fill it in
  const { booking: rules } = await getSettings(), party = Number(str("party")), day = str("day"), time = str("time"), area = (AREAS.includes(str("area") as Area) ? str("area") : "") as Area | "";
  if (!Number.isInteger(party) || party < 1 || party > rules.maxParty) return fail("err_form");
  const start = kosovoTime(day, time);
  if (!start || !(await slotTimes(day)).includes(time)) return fail("err_time", undefined, true);
  if (+start < Date.now() + rules.noticeMinutes * 60000) return fail("err_soon", undefined, true);
  if (day > addDays(kosovoDay(), rules.daysAhead)) return fail("err_time", undefined, true);
  const g = Guest.safeParse(Object.fromEntries(["name", "phone", "email", "occasion", "notes"].map((k) => [k, str(k)])));
  if (!g.success) { const m: Record<string, Key> = { name: "err_name", phone: "err_phone", email: "err_email" }; return fail("err_form", Object.fromEntries(g.error.issues.map((i) => [String(i.path[0]), t(lang, m[String(i.path[0])] || "err_form")]))); }
  if (!(await allow("book", 20, 60)) || !(await allow("bookphone", 5, 60 * 24, g.data.phone.replace(/\D/g, "").slice(-8)))) return fail("err_many");

  const end = new Date(+start + (await stayMinutes(party)) * 60000), ref = newRef(), token = newToken();
  try {
    await sql.begin(async (tx) => {
      const [b] = await tx<{ id: string }[]>`insert into bookings ${tx({ ref, manage_token: token, party, start_at: start.toISOString(), end_at: end.toISOString(), ...g.data, name: g.data.name.replace(/\s+/g, " "), lang })} returning id`;
      if (!(await assignTable(tx, b.id, party, start, end, area))) throw new Gone();
      await queue(tx, b.id, "new");
    });
  } catch (e) { if (e instanceof Gone || isTaken(e)) return fail("err_gone", undefined, true); throw e; }
  after(() => flush().catch(() => {}));
  redirect(`/${lang}/booking/${ref}?t=${token}&new=1`);
}

export async function cancelBooking(fd: FormData) {
  const lang = langOf(fd), ref = String(fd.get("ref") || ""), token = String(fd.get("t") || ""), { booking } = await getSettings();
  await sql.begin(async (tx) => {
    const [b] = await tx<{ id: string }[]>`update bookings set status = 'cancelled', seen = false, updated_at = now() where ref = ${ref} and manage_token = ${token} and status = 'confirmed' and start_at > now() + ${booking.cancelMinutes} * interval '1 minute' returning id`;
    if (b) await queue(tx, b.id, "customer_cancelled");
  });
  after(() => flush().catch(() => {}));
  redirect(`/${lang}/booking/${encodeURIComponent(ref)}?t=${encodeURIComponent(token)}`);
}
export async function findBooking(_p: { error?: string } | null, fd: FormData) {
  const lang = langOf(fd), ref = String(fd.get("ref") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5), phone = String(fd.get("phone") || "").replace(/\D/g, "").slice(-8);
  if (!(await allow("find", 10, 15)) || !(await allow("findref", 10, 60, ref))) return { error: t(lang, "err_many") };
  const [b] = phone.length < 8 ? [] : await sql<{ ref: string; manage_token: string }[]>`select ref, manage_token from bookings where ref = ${ref} and right(regexp_replace(phone, '\\D', '', 'g'), 8) = ${phone}`;
  if (!b) return { error: t(lang, "not_found") };
  redirect(`/${lang}/booking/${b.ref}?t=${b.manage_token}`);
}
