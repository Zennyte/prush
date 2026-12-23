"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { nPeople, t, type Lang } from "@/lib/i18n";
import { dayName, type Avail } from "@/lib/avail";
/** The shortest way to a table: how many you are, then tap a free time. */
export function Tonight({ lang, init, today, max }: { lang: Lang; init: Avail; today: string; max: number }) {
  const [n, setN] = useState(2), [d, setD] = useState(init), first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const c = new AbortController(); fetch(`/api/slots?party=${n}`, { signal: c.signal }).then((r) => (r.ok ? r.json() : null)).then((x) => x && setD(x)).catch(() => {}); return () => c.abort();
  }, [n]);
  const evening = d.slots.filter((s) => s.left > 0), from = evening.findIndex((s) => s.t >= "18:30"), i = from > 0 && evening.length - from >= 4 ? from : Math.max(0, evening.length > 6 && from >= 0 ? evening.length - 6 : 0), show = evening.slice(i, i + 6);
  return (
    <div className="glass tonight" id="tonight">
      <div className="tonight-top"><div><p className="tn-l">{t(lang, "nav_cta")}</p><p className="tn-d" aria-live="polite">{dayName(d.day, today, lang)}</p></div>
        <div className="qty" role="group" aria-label={t(lang, "q_party")}><button type="button" aria-label="−" disabled={n <= 1} onClick={() => setN(n - 1)}>−</button><output aria-live="polite">{nPeople(lang, n)}</output><button type="button" aria-label="+" disabled={n >= max} onClick={() => setN(n + 1)}>+</button></div></div>
      <ul className="slots">{show.map((s) => <li key={s.t}><Link className="slot" href={`/${lang}/book?party=${n}&day=${d.day}&time=${s.t}`}>{s.t}{s.left === 1 && <small>{t(lang, "last")}</small>}</Link></li>)}</ul>
      <Link className="btn btn-line" href={`/${lang}/book?party=${n}`}>{t(lang, "all_times")}</Link>
    </div>
  );
}
