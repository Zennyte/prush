import { ERR, STATUS, type ALang } from "@/lib/words";
const TONE: Record<string, string> = { confirmed: "bg-[#CFE8DA] text-[#164A31]", seated: "bg-[#FFD9C2] text-[#7A2A06]", done: "bg-[#E7E0D8] text-[#4A423B]", cancelled: "bg-[#F6D9D5] text-[#842419]", no_show: "bg-[#F6D9D5] text-[#842419]" };
export const Status = ({ s, l }: { s: string; l: ALang }) => <span className={"inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-semibold " + (TONE[s] || "")}>{STATUS[s]?.[l === "en" ? 1 : 0] || s}</span>;
export const H1 = ({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) => <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-[34px]">{children}</h1><div className="flex flex-wrap gap-2">{right}</div></div>;
export const Card = ({ children, className = "", title, id }: { children: React.ReactNode; className?: string; title?: React.ReactNode; id?: string }) => <section id={id} className={"card " + className}>{title && <h2 className="mb-4 text-[22px]">{title}</h2>}{children}</section>;
export function Flash({ sp, l }: { sp: { saved?: string; err?: string }; l: ALang }) {
  const i = l === "en" ? 1 : 0;
  if (sp.err && ERR[sp.err]) return <p role="alert" className="mb-4 rounded-lg bg-[#F6D9D5] px-4 py-3 font-semibold text-[#842419]">{ERR[sp.err][i]}</p>;
  return sp.saved ? <p role="status" className="mb-4 rounded-lg bg-[#CFE8DA] px-4 py-3 font-semibold text-[#164A31]">{["U ruajt.", "Saved."][i]}</p> : null;
}
