import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { LANGS, t, type Lang } from "@/lib/i18n";
import { AREAS, getContent, getHours, getSettings, getTables } from "@/lib/data";
import { menuFor, menuWords } from "@/lib/menu";
import { availability, openState } from "@/lib/tables";
import { dayName } from "@/lib/avail";
import { fmtDate, kosovoDay, kosovoTime, weekday } from "@/lib/time";
import { siteUrl, waLink } from "@/lib/outbox";
import { Em } from "@/components/Em";
import { Fire } from "@/components/Fire";
import { MenuBoard } from "@/components/MenuBoard";
import { Reserve } from "@/components/Reserve";
import { Tonight } from "@/components/Tonight";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return { alternates: { canonical: "/" + lang, languages: { ...Object.fromEntries(LANGS.map((l) => [l, "/" + l])), "x-default": "/sq" } } };
}
export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const lang = (await params).lang as Lang, today = kosovoDay();
  const [c, st, cats, h, open, av, tables] = await Promise.all([getContent(lang), getSettings(), menuFor(lang), getHours(), openState(), availability(2, today + "?", ""), getTables()]), co = st.company, b = st.booking;
  const areas = AREAS.filter((a) => tables.some((x) => x.active && x.area === a)), wd = new Date(today + "T00:00:00Z").getUTCDay(), en = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const ld = { "@context": "https://schema.org", "@type": "Restaurant", name: `${co.name} ${co.tagline}`, url: siteUrl(), image: siteUrl() + "/img/hero.jpg", telephone: co.phone || undefined, email: co.email || undefined, servesCuisine: "Grill", hasMenu: `${siteUrl()}/${lang}/menu`, acceptsReservations: `${siteUrl()}/${lang}/book`,
    address: { "@type": "PostalAddress", streetAddress: co.address, addressLocality: co.city, addressCountry: "XK" }, openingHoursSpecification: h.week.map((x, i) => x && { "@type": "OpeningHoursSpecification", dayOfWeek: en[i], opens: x.open, closes: x.close === "24:00" ? "23:59" : x.close }).filter(Boolean) };
  const tel = co.phone.replace(/[^\d+]/g, "");
  return (
    <>
      {co.live && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />}
      <section className="hero">
        <div className="hero-photo"><Image src="/img/hero.jpg" alt="" fill priority sizes="100vw" quality={75} /></div>
        <Fire />
        <div className="wrap hero-inner">
          <div>
            <p className={"now " + (open.open ? "is-open" : "")}>{open.open ? <>{t(lang, "open_now")}, {t(lang, "until", { t: open.until })}</> : <>{t(lang, "closed_now")}{open.day && <>, {t(lang, "opens", { d: dayName(open.day, today, lang, true).toLowerCase(), t: open.at })}</>}</>}</p>
            <h1><Em s={c("hero.title")} /></h1>
            <p className="lead">{c("hero.lead")}</p>
            <p className="hero-links"><Link className="btn btn-line" href="#menu">{t(lang, "see_menu")}</Link></p>
          </div>
          <Tonight lang={lang} init={av} today={today} max={b.maxParty} />
        </div>
      </section>
      <section className="facts"><div className="wrap"><ul>{[1, 2, 3].map((i) => <li key={i}><h2>{c(`fact.${i}.t`)}</h2><p>{c(`fact.${i}.d`)}</p></li>)}</ul></div></section>
      <section className="block" id="menu"><div className="wrap">
        <div className="head"><h2>{c("menu.title")}</h2><p>{c("menu.note")}</p></div>
        {cats.length > 0 && <MenuBoard cats={cats} w={menuWords(lang)} />}
      </div></section>
      <section className="block about" id="about"><div className="wrap">
        <div className="about-text"><h2>{c("about.title")}</h2><p>{c("about.p1")}</p><p>{c("about.p2")}</p></div>
        <figure className="g1"><Image src="/img/interior.jpg" alt="" fill sizes="(max-width: 940px) 60vw, 420px" /></figure><figure className="g2"><Image src="/img/bar.jpg" alt="" fill sizes="(max-width: 940px) 90vw, 560px" /></figure>
      </div></section>
      <section className="block" id="book"><div className="wrap">
        <div className="head"><h2>{c("book.title")}</h2><p>{c("book.intro")}</p></div>
        <Reserve lang={lang} init={av} today={today} areas={areas} rules={{ max: b.maxParty, hold: b.hold, cancel: !b.cancelMinutes }} big={c("book.big")} phone={co.phone} />
      </div></section>
      <section className="block" id="visit"><div className="wrap">
        <div className="head"><h2>{c("visit.title")}</h2></div>
        <div className="visit">
          <div className="glass"><h3>{t(lang, "hours")}</h3><dl className="hours">{[1, 2, 3, 4, 5, 6, 0].map((d) => { const x = h.week[d]; return <div key={d} className={d === wd ? "is-today" : ""}><dt>{weekday(d, lang)[0].toUpperCase() + weekday(d, lang).slice(1)}</dt><dd>{x ? `${x.open} – ${x.close === "24:00" ? "00:00" : x.close}` : t(lang, "closed")}</dd></div>; })}</dl>
            {h.special.filter((x) => x.day >= today).slice(0, 4).map((x) => <p key={x.day} className="special"><b>{fmtDate(kosovoTime(x.day, "12:00")!, lang)}:</b> {x.open_at ? `${x.open_at} – ${x.close_at === "24:00" ? "00:00" : x.close_at}` : t(lang, "closed")}{x.note && `, ${x.note}`}</p>)}</div>
          <div className="glass"><h3>{t(lang, "address")}</h3><p className="big">{co.address}{!co.address.includes(co.city) && <><br />{co.city}</>}</p><p>{c("visit.park")}</p><p className="acts">{(co.mapUrl || co.address) && <a className="btn btn-line" href={co.mapUrl || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${co.name} ${co.address} ${co.city}`)} target="_blank" rel="noopener">{t(lang, "map")}</a>}</p></div>
          {(co.phone || co.whatsapp || co.email || co.instagram) && <div className="glass"><h3>{t(lang, "contact")}</h3>{co.phone && <p className="big"><a href={"tel:" + tel}>{co.phone}</a></p>}<p>{c("visit.call")}</p><p className="acts">{co.whatsapp && <a className="btn btn-line" href={waLink(co.whatsapp)} target="_blank" rel="noopener">WhatsApp</a>}{co.instagram && <a className="btn btn-line" href={"https://instagram.com/" + co.instagram} target="_blank" rel="noopener">Instagram</a>}{co.email && <a className="btn btn-line" href={"mailto:" + co.email}>Email</a>}</p></div>}
        </div>
      </div></section>
    </>
  );
}
