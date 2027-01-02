"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { Lang } from "@/lib/i18n";
/* Two things about moving around the page.
   1. Another language leaves the visitor where he was: the same part of the page stays at the same height (the texts are not equally long).
   2. Links to a part of the same page take the place of the current step in the browser's history, so the back button leads out at once
      and not back through the parts that were looked at. The language links in Prefs do the same with `replace`. */
type Spot = { i: number; k: number } | null;
let spot: Spot = null, until = 0;
const parts = () => [...document.querySelectorAll<HTMLElement>("section,footer,main>*")].filter((e) => e.offsetHeight > 40);
export function noteSpot() {
  const line = innerHeight * 0.4; spot = null; until = Date.now() + 8000;
  if (scrollY > 2) parts().forEach((e, i) => { const r = e.getBoundingClientRect(); if (r.top <= line && r.bottom > line) spot = { i, k: (line - r.top) / r.height }; });
}
function back() {
  if (Date.now() > until) return;
  const e = spot && parts()[spot.i], r = e && e.getBoundingClientRect(), d = spot && r ? r.top + spot.k * r.height - innerHeight * 0.4 : spot ? 0 : -scrollY;
  if (Math.abs(d) > 1) scrollTo({ top: scrollY + d, behavior: "instant" });
}
export function Stay({ lang }: { lang: Lang }) {
  const router = useRouter();
  useEffect(() => {
    if (!until) return;
    const end = () => { until = 0; }, t = [0, 120, 400].map((ms) => setTimeout(back, ms)), z = setTimeout(end, 700), ev = ["wheel", "touchmove", "keydown"];
    back(); ev.forEach((n) => addEventListener(n, end, { passive: true }));
    return () => { [...t, z].forEach(clearTimeout); ev.forEach((n) => removeEventListener(n, end)); };
  }, [lang]);
  useEffect(() => {
    const f = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href*="#"]');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank" || a.hash.length < 2) return;
      if (a.origin !== location.origin || a.pathname !== location.pathname || a.search !== location.search || a.classList.contains("skip")) return;
      e.preventDefault(); router.replace(a.pathname + a.search + a.hash);
    };
    document.addEventListener("click", f, true); return () => document.removeEventListener("click", f, true);
  }, [router]);
  return null;
}
