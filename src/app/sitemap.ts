import type { MetadataRoute } from "next";
import { LANGS } from "@/lib/i18n";
import { siteUrl } from "@/lib/outbox";
export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/menu", "/book", "/privacy"].flatMap((p) => LANGS.map((l) => ({ url: `${siteUrl()}/${l}${p}`, alternates: { languages: Object.fromEntries(LANGS.map((x) => [x, `${siteUrl()}/${x}${p}`])) } })));
}
