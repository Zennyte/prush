import type { Metadata } from "next";
import { t, type Lang } from "@/lib/i18n";
import { AREAS, getContent, getSettings, getTables } from "@/lib/data";
import { availability } from "@/lib/tables";
import { kosovoDay } from "@/lib/time";
import { Reserve } from "@/components/Reserve";
type P = { params: Promise<{ lang: string }>; searchParams: Promise<{ party?: string; day?: string; time?: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const { lang } = await params; return { title: t(lang as Lang, "nav_cta"), alternates: { canonical: `/${lang}/book` } }; }
export default async function Book({ params, searchParams }: P) {
  const lang = (await params).lang as Lang, sp = await searchParams, [c, { company: co, booking: b }, tables] = await Promise.all([getContent(lang), getSettings(), getTables()]);
  const party = Math.min(b.maxParty, Math.max(1, Math.trunc(Number(sp.party)) || 2)), today = kosovoDay(), av = await availability(party, /^20\d{2}-\d{2}-\d{2}$/.test(sp.day || "") ? sp.day! : today + "?", "");
  return <section className="page"><div className="wrap"><div className="head"><h1>{c("book.title")}</h1><p>{c("book.intro")}</p></div><Reserve lang={lang} init={av} today={today} party={party} time={sp.time} areas={AREAS.filter((a) => tables.some((x) => x.active && x.area === a))} rules={{ max: b.maxParty, hold: b.hold, cancel: !b.cancelMinutes }} big={c("book.big")} phone={co.phone} /></div></section>;
}
