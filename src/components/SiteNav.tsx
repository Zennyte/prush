"use client";
import Link from "next/link";
import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { LANGS, t, type Lang } from "@/lib/i18n";
import { Logo } from "./Logo";

export function SiteNav({ lang, name, sub }: { lang: Lang; name: string; sub: string }) {
  const [open, setOpen] = useState(false);
  const path = usePathname() || "/" + lang, q = useSearchParams().toString();
  const links: [string, string][] = [[`/${lang}#menu`, t(lang, "nav_menu")], [`/${lang}#about`, t(lang, "nav_about")], [`/${lang}#visit`, t(lang, "nav_visit")], [`/${lang}/manage`, t(lang, "nav_manage")]];
  return (
    <header>
      <div className="nav">
        <Link href={"/" + lang} aria-label={`${name} ${sub}`} style={{ textDecoration: "none" }}><Logo name={name} sub={sub} /></Link>
        <nav className="nav-links" aria-label={t(lang, "menu")}>{links.map(([h, l]) => <Link key={h} href={h} aria-current={path === h ? "page" : undefined}>{l}</Link>)}</nav>
        <div className="nav-end">
          <div className="lang" role="group" aria-label={t(lang, "language")}>
            {LANGS.map((l) => <Link key={l} href={path.replace(/^\/(sq|en|de)(?=\/|$)/, "/" + l) + (q ? "?" + q : "")} hrefLang={l} aria-current={l === lang ? "true" : undefined}>{l.toUpperCase()}</Link>)}
          </div>
          <Link className="btn btn-hot" href={`/${lang}/book`}>{t(lang, "nav_cta")}</Link>
          <button type="button" className="menu-btn" aria-label={t(lang, "menu")} aria-expanded={open} aria-controls="mnav" onClick={() => setOpen(!open)}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d={open ? "M5 5 19 19M19 5 5 19" : "M4 7h16M4 12h16M4 17h16"} /></svg>
          </button>
        </div>
      </div>
      <nav id="mnav" className={"nav-mobile" + (open ? " open" : "")} aria-label={t(lang, "menu")}>{links.map(([h, l]) => <Link key={h} href={h} onClick={() => setOpen(false)}>{l}</Link>)}</nav>
    </header>
  );
}
