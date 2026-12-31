import "./admin.css";
import type { Metadata } from "next";
import { getALang } from "@/lib/alang";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Paneli · Gacë", template: "%s · Gacë" }, robots: { index: false, follow: false }, referrer: "same-origin" };
export default async function AdminRoot({ children }: { children: React.ReactNode }) { return <html lang={await getALang()}><body className="min-h-dvh antialiased">{children}</body></html>; }
