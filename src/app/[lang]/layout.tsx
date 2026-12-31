import "../site.css";
import "../alt.css";
import "../way.css";
import { cookies } from "next/headers";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { preload } from "react-dom";
import { notFound } from "next/navigation";
import { isLang, t, type Lang } from "@/lib/i18n";
import { getContent, getSettings } from "@/lib/data";
import { siteUrl, waLink } from "@/lib/outbox";
import { BookBar } from "@/components/BookBar";
import { SiteNav } from "@/components/SiteNav";

const FONTS = ["bodoni-moda-latin-opsz-normal", "bodoni-moda-latin-opsz-italic", "figtree-latin-wght-normal"];
const plain = (s: string) => s.replace(/\*/g, "");
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#120C09", width: "device-width", initialScale: 1 };
type P = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const [c, s] = await Promise.all([getContent(lang), getSettings()]), name = `${s.company.name} ${s.company.tagline}`;
  return {
    metadataBase: new URL(siteUrl()), title: { default: `${name} ${s.company.city} · ${plain(c("hero.title"))}`, template: `%s · ${name}` }, description: c("hero.lead"),
    openGraph: { title: `${name} ${s.company.city}`, description: plain(c("hero.title")), images: ["/img/hero-960.jpg"], locale: lang, type: "website" },
    robots: s.company.live ? undefined : { index: false, follow: false },
  };
}

export default async function LangLayout({ children, params }: P & { children: React.ReactNode }) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  for (const f of FONTS) preload(`/${f}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  const l = lang as Lang, { company: co } = await getSettings(), mode = (await cookies()).get("mode")?.value === "alt" ? "alt" : undefined;
  return (
    <html lang={l} data-mode={mode}>
      <body>
        <a className="skip" href="#main">{t(l, "skip")}</a>
        {!co.live && <div className="demo-bar">{t(l, "demo_bar")}</div>}
        <Suspense><SiteNav lang={l} name={co.name} sub={[co.tagline, co.city].filter(Boolean).join(" · ")} /></Suspense>
        <main id="main">{children}</main>
        <footer><div className="wrap">
          <p>© {co.name} {co.tagline}{co.address ? " · " + co.address : ""}{co.phone && <> · <a href={"tel:" + co.phone.replace(/[^\d+]/g, "")}>{co.phone}</a></>}</p>
          <nav aria-label={t(l, "menu")}><Link href={`/${l}/menu`}>{t(l, "full_menu")}</Link><Link href={`/${l}/privacy`}>{t(l, "privacy")}</Link><Link href={`/${l}/manage`}>{t(l, "nav_manage")}</Link><Link href="/admin" prefetch={false} rel="nofollow">{t(l, "staff")}</Link></nav>
        </div></footer>
        <BookBar lang={l} label={t(l, "nav_cta")} wa={co.whatsapp ? waLink(co.whatsapp) : ""} waLabel="WhatsApp" />
        {co.whatsapp && <a className="wa-fab" href={waLink(co.whatsapp)} target="_blank" rel="noopener" aria-label={t(l, "wa_us")}><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.200Zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.700 6.700 0 0 1-3.300-2.900c-.3-.4.200-.4.700-1.300v-.5l-.8-1.800c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.300c-.2.300-.9.900-.9 2.200s1 2.500 1.100 2.700c.1.200 1.900 2.900 4.600 4 1.700.8 2.400.8 3.200.7.500-.1 1.500-.6 1.700-1.200.2-.6.2-1.100.2-1.200l-.5-.300Z" /></svg></a>}
      </body>
    </html>
  );
}
