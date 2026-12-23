import type { Metadata } from "next";
import { t, type Lang } from "@/lib/i18n";
import { getContent } from "@/lib/data";
import { menuFor, menuWords } from "@/lib/menu";
import { Dish } from "@/components/MenuBoard";
type P = { params: Promise<{ lang: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const { lang } = await params; return { title: t(lang as Lang, "nav_menu"), alternates: { canonical: `/${lang}/menu` } }; }
/** The page behind the QR code on the tables: everything at once, light, readable in a dark room. */
export default async function Menu({ params }: P) {
  const lang = (await params).lang as Lang, [c, cats] = await Promise.all([getContent(lang), menuFor(lang)]), w = menuWords(lang);
  return <section className="page"><div className="wrap menu-page"><h1>{t(lang, "nav_menu")}</h1><p className="sub">{c("menu.note")}</p>
    <nav className="seg jump" aria-label={w.cats}>{cats.map((x) => <a key={x.id} href={"#c" + x.id}>{x.name}</a>)}</nav>
    {cats.map((x) => <section key={x.id} id={"c" + x.id}><h2>{x.name}</h2><ul className="dishes">{x.items.map((i) => <Dish key={i.id} i={i} w={w} />)}</ul></section>)}</div></section>;
}
