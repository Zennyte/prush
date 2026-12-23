import "server-only";
import type { TransactionSql } from "postgres";
import { sql } from "./db";
import { getHours, getSettings, getTables, type Area, type DiningTable } from "./data";
import { addDays, kosovoDay, kosovoTime } from "./time";

const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export type Slot = { t: string; left: number; past: boolean };
type Busy = { table_id: number; a: number; b: number };

/** Tables a party can sit at: big enough, but not much too big, smallest first. */
export const fits = (tables: DiningTable[], party: number, area?: Area | "") => tables.filter((t) => t.active && t.seats >= party && t.seats <= party + 3 && (!area || t.area === area)).sort((x, y) => x.seats - y.seats || x.sort - y.sort);
export async function stayMinutes(party: number) { const { booking: b } = await getSettings(); return party >= b.bigFrom ? b.stayBig : b.stay; }

async function busyBetween(from: Date, to: Date): Promise<Busy[]> {
  const rows = await sql<{ table_id: number; a: string; b: string }[]>`select table_id, lower(period) a, upper(period) b from booking_tables where active and period && tstzrange(${from.toISOString()}::timestamptz, ${to.toISOString()}::timestamptz, '[)')`;
  return rows.map((r) => ({ table_id: r.table_id, a: +new Date(r.a), b: +new Date(r.b) }));
}
/** The times a day offers, before looking at bookings. */
export async function slotTimes(day: string) {
  const [h, { booking: b }] = await Promise.all([getHours(), getSettings()]), d = h.on(day); if (!d) return [];
  const out: string[] = []; for (let m = min(d.open); m <= min(d.close) - b.lastSeating && m < 1440; m += b.slotMinutes) out.push(hm(m));
  return out;
}
/** For every bookable day: closed, full or open; and for the chosen day, how many tables are left at each time. */
export async function availability(party: number, day: string, area: Area | "") {
  const { booking: b } = await getSettings(), today = kosovoDay(), days = Array.from({ length: b.daysAhead }, (_x, i) => addDays(today, i));
  const [tables, stay, busy] = await Promise.all([getTables(), stayMinutes(party), busyBetween(kosovoTime(today, "00:00")!, kosovoTime(addDays(today, b.daysAhead + 1), "00:00")!)]);
  const ok = fits(tables, party, area), limit = Date.now() + b.noticeMinutes * 60000;
  const slotsOf = async (d: string): Promise<Slot[]> => (await slotTimes(d)).map((t) => {
    const a = +kosovoTime(d, t)!, z = a + stay * 60000;
    return { t, past: a < limit, left: ok.filter((x) => !busy.some((y) => y.table_id === x.id && y.a < z && a < y.b)).length };
  });
  const all = await Promise.all(days.map(async (d) => ({ d, slots: await slotsOf(d) })));
  const state = all.map(({ d, slots }) => ({ d, state: !slots.length ? "closed" : slots.some((s) => !s.past && s.left > 0) ? "open" : "full" }) as { d: string; state: "closed" | "open" | "full" });
  const chosen = state.find((x) => x.d === day && x.state === "open")?.d ?? (days.includes(day) ? day : state.find((x) => x.state === "open")?.d ?? today);
  return { day: chosen, days: state, slots: (all.find((x) => x.d === chosen)?.slots || []).filter((s) => !s.past) };
}

/** Gives the booking the best free table. Bookings for the same moment take turns, and the database rule is the final guard. */
export async function assignTable(tx: TransactionSql, id: string, party: number, from: Date, to: Date, area: Area | "" = "") {
  await tx`select pg_advisory_xact_lock(hashtext('tables'))`;
  const tables = await tx<DiningTable[]>`select * from dining_tables where active`;
  const busy = new Set((await tx<{ table_id: number }[]>`select distinct table_id from booking_tables where active and booking_id <> ${id} and period && tstzrange(${from.toISOString()}::timestamptz, ${to.toISOString()}::timestamptz, '[)')`).map((x) => x.table_id));
  const t = fits([...tables], party, area).find((x) => !busy.has(x.id));
  if (!t) return null;
  await tx`delete from booking_tables where booking_id = ${id}`;
  await tx`insert into booking_tables (booking_id, table_id, period) values (${id}, ${t.id}, tstzrange(${from.toISOString()}::timestamptz, ${to.toISOString()}::timestamptz, '[)'))`;
  return t;
}
/** "Open now until 23:00" or "opens tomorrow at 12:00" */
export async function openState() {
  const h = await getHours(), now = Date.now(), today = kosovoDay();
  for (const d of [addDays(today, -1), today]) { const x = h.on(d); if (!x) continue; const a = +kosovoTime(d, x.open)!, z = +kosovoTime(d, "00:00")! + min(x.close) * 60000; if (now >= a && now < z) return { open: true as const, until: x.close === "24:00" ? "00:00" : x.close }; }
  for (let i = 0; i < 14; i++) { const d = addDays(today, i), x = h.on(d); if (x && +kosovoTime(d, x.open)! > now) return { open: false as const, day: d, inDays: i, at: x.open }; }
  return { open: false as const, day: null, inDays: 0, at: "" };
}
