import "server-only";
import { cache } from "react";
import { sql } from "./db";
import type { Lang } from "./i18n";

export type Category = { id: number; name_sq: string; name_en: string; name_de: string; active: boolean; sort: number };
export type Item = { id: number; category_id: number; name_sq: string; name_en: string; name_de: string; desc_sq: string; desc_en: string; desc_de: string; price: number; veg: boolean; allergens: string; image_url: string | null; available: boolean; featured: boolean; active: boolean; sort: number };
export type DiningTable = { id: number; name: string; seats: number; area: Area; active: boolean; sort: number };
export type Area = "hall" | "bar" | "terrace";
export const AREAS: Area[] = ["hall", "bar", "terrace"];
export const ALLERGENS = ["gluten", "milk", "egg", "nuts", "fish", "shellfish", "soy", "sesame", "celery", "mustard", "sulphites"];

export const L = (row: Record<string, unknown> | undefined, field: string, lang: string) => String(row?.[`${field}_${lang}`] || row?.[`${field}_en`] || row?.[`${field}_sq`] || "");

export const getSettings = cache(async () => {
  const rows = await sql<{ key: string; value: Record<string, unknown> }[]>`select key, value from settings`;
  const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    company: { name: "Prush", tagline: "Grill & Bar", city: "", address: "", email: "", phone: "", whatsapp: "", instagram: "", mapUrl: "", live: false, ...s.company },
    booking: { slotMinutes: 30, stay: 120, stayBig: 150, bigFrom: 5, lastSeating: 90, noticeMinutes: 60, daysAhead: 30, maxParty: 8, hold: 15, cancelMinutes: 0, ...s.booking },
    notify: { email: "", whatsapp: "", customerEmails: true, dailySummary: true, ...s.notify },
  };
});
export type Settings = Awaited<ReturnType<typeof getSettings>>;

export const getMenu = cache(async (all = false) => {
  const [cats, items] = await Promise.all([sql<Category[]>`select * from menu_categories order by sort, id`, sql<Item[]>`select * from menu_items order by sort, id`]);
  return cats.filter((c) => all || c.active).map((c) => ({ ...c, items: items.filter((i) => i.category_id === c.id && (all || i.active)) })).filter((c) => all || c.items.length);
});
export const getTables = cache(async () => [...(await sql<DiningTable[]>`select * from dining_tables order by sort, id`)]);
export type Day = { open: string; close: string } | null;
/** Opening hours by date: the weekly plan, unless that date has its own entry. */
export const getHours = cache(async () => {
  const [week, special] = await Promise.all([
    sql<{ weekday: number; open_at: string | null; close_at: string | null }[]>`select * from hours`,
    sql<{ day: string; open_at: string | null; close_at: string | null; note: string }[]>`select day, open_at, close_at, note from special_days where day >= current_date - 2 order by day`]);
  const w: Day[] = Array(7).fill(null);
  for (const h of week) if (h.open_at && h.close_at) w[h.weekday] = { open: h.open_at, close: h.close_at };
  const s = new Map(special.map((x) => [x.day, x]));
  return { week: w, special: [...special], on: (day: string): Day => { const x = s.get(day); return x ? (x.open_at && x.close_at ? { open: x.open_at, close: x.close_at } : null) : w[new Date(day + "T00:00:00Z").getUTCDay()]; } };
});

/** The site's texts. {words in braces} come from the real rules, so the text can never disagree with what happens. */
export const getContent = cache(async (lang: Lang) => {
  const [rows, s] = await Promise.all([sql<{ key: string; sq: string; en: string; de: string }[]>`select key, sq, en, de from content`, getSettings()]);
  const v: Record<string, string> = { hold: String(s.booking.hold), max: String(s.booking.maxParty) };
  const m = Object.fromEntries(rows.map((r) => [r.key, (r[lang] || r.en || r.sq).replace(/\{(\w+)\}/g, (x, k) => v[k] ?? x)]));
  return (k: string) => m[k] ?? "";
});
