import QR from "qrcode";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { siteUrl } from "@/lib/outbox";
import { Logo } from "@/components/Logo";
import { PrintButton } from "@/components/PrintButton";
export const metadata = { title: "QR" };
/** Four table cards on one A4 sheet: cut and put on the tables. */
export default async function QrPage() {
  await requireAdmin(); const { company: c } = await getSettings(), url = siteUrl() + "/sq/menu", svg = await QR.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#211813", light: "#ffffff" } });
  return <main className="mx-auto max-w-[190mm] p-6 print:p-0"><p className="noprint mb-5 flex items-center gap-4"><PrintButton label="Printo / Print" /><span className="text-muted">{url}</span></p>
    <div className="grid grid-cols-2">{[1, 2, 3, 4].map((i) => <div key={i} className="grid h-[132mm] place-items-center content-center gap-5 border border-dashed border-line bg-white text-center"><Logo name={c.name} /><div className="w-[44mm]" dangerouslySetInnerHTML={{ __html: svg }} /><p className="font-display text-[25px] font-semibold leading-tight">Menuja<br /><span className="font-sans text-[15px] font-normal text-muted">Menu · Karte</span></p></div>)}</div></main>;
}
