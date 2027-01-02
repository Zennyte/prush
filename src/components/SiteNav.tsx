"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { t, type Lang } from "@/lib/i18n";
import { Logo } from "./Logo";
import { Prefs } from "./Prefs";
import { Stay } from "./Stay";

export function SiteNav({ lang, name, sub }: { lang: Lang; name: string; sub: string }) {
  const [down, setDown] = useState(false);
  useEffect(() => { const f = () => setDown(scrollY > innerHeight * 0.72); f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  // on phones the window grows when the address bar goes away; heights keep the size the page opened with, so no picture zooms
  useEffect(() => { let w = 0; const f = () => { const o = innerWidth > innerHeight ? 2 : 1; if (o === w) return; w = o; document.documentElement.style.setProperty("--svh", innerHeight / 100 + "px"); }; if (!matchMedia("(pointer: coarse)").matches) return; f(); addEventListener("resize", f); return () => removeEventListener("resize", f); }, []);
  const path = usePathname() || "/" + lang, q = useSearchParams().toString();
  const links: [string, string][] = [[`/${lang}#menu`, t(lang, "nav_menu")], [`/${lang}#about`, t(lang, "nav_about")], [`/${lang}#visit`, t(lang, "nav_visit")], [`/${lang}/manage`, t(lang, "nav_manage")]];
  return (
    <header className={path === "/" + lang && !down ? "first" : ""}>
      <div className="nav"><Link href={"/" + lang} aria-label={`${name} ${sub}`} style={{ textDecoration: "none" }}><Logo name={name} sub={sub} /></Link><Stay lang={lang} /><Prefs lang={lang} path={path} q={q} base="night" /></div>
      <nav className="grate" aria-label={t(lang, "menu")}>{links.map(([h, l]) => <Link key={h} href={h} aria-current={path === h ? "page" : undefined}><span>{l}</span></Link>)}<Link className="grate-go" href={`/${lang}/book`}><span className="lo">{t(lang, "nav_cta")}</span><span className="sh">{{ sq: "Rezervo", en: "Book", de: "Buchen" }[lang]}</span></Link></nav>
    </header>
  );
}
