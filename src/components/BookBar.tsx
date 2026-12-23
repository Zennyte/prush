"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
/** On phones, "Book" stays within thumb reach once the search form has scrolled away. Hidden where a form is already the page. */
export function BookBar({ lang, label, wa, waLabel }: { lang: string; label: string; wa: string; waLabel: string }) {
  const path = usePathname(), [show, setShow] = useState(false), busy = /\/(book|booking)(\/|$)/.test(path);
  useEffect(() => {
    const seen = new Set<Element>(), els = ["tonight", "book"].map((i) => document.getElementById(i)).filter((x) => !!x);
    const io = new IntersectionObserver((e) => { for (const x of e) if (x.isIntersecting) seen.add(x.target); else seen.delete(x.target); setShow(!seen.size); });
    els.forEach((x) => io.observe(x));
    const id = setTimeout(() => { if (!els.length) setShow(true); }, 0);
    return () => { io.disconnect(); clearTimeout(id); };
  }, [path]);
  if (busy) return null;
  return <div className={"book-bar" + (show ? " on" : "")} inert={!show}><Link className="btn btn-hot" href={`/${lang}/book`}>{label}</Link>{wa && <a className="btn btn-line" href={wa} target="_blank" rel="noopener">{waLabel}</a>}</div>;
}
