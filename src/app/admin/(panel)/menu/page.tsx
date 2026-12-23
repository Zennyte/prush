import Image from "next/image";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { getMenu } from "@/lib/data";
import { money } from "@/lib/i18n";
import { saveCategory, toggleItem } from "@/lib/admin-actions";
import { Card, Flash, H1 } from "@/components/admin-ui";
import { Go } from "@/components/forms";
export const metadata = { title: "Menuja" };
export default async function MenuAdmin({ searchParams }: { searchParams: Promise<{ saved?: string; err?: string }> }) {
  const me = await requireAdmin(), l = await getALang(), _ = tr(l), own = me.role === "owner", cats = await getMenu(true);
  const cat = (c?: (typeof cats)[number]) => <form key={JSON.stringify([c?.name_sq, c?.name_en, c?.name_de, c?.active, c?.sort])} action={saveCategory} className="grid gap-3 sm:grid-cols-4"><input type="hidden" name="id" value={c?.id || 0} />{(["sq", "en", "de"] as const).map((g) => <label key={g} className="field">{{ sq: "Shqip", en: "English", de: "Deutsch" }[g]}<input name={"name_" + g} required={g === "sq"} maxLength={60} defaultValue={c?.[`name_${g}`]} className="input" /></label>)}<label className="field">{_("Radha", "Order")}<input name="sort" type="number" min={0} max={999} defaultValue={c?.sort ?? cats.length + 1} className="input" /></label><label className="chk"><input type="checkbox" name="active" defaultChecked={c?.active ?? true} />{_("Shfaqe në menu", "Show on the menu")}</label><div className="flex gap-2 sm:col-span-3"><Go>{_("Ruaj", "Save")}</Go>{c && !c.items.length && <Go cls="btn btn-bad" name="delete" value="1" ask={_("Ta fshijmë kategorinë?", "Delete the category?")}>{_("Fshi", "Delete")}</Go>}</div></form>;
  return <><H1 right={<><Link className="btn btn-ghost" href="/admin/qr" target="_blank">{_("Printo kodin QR", "Print QR code")}</Link>{own && <Link className="btn btn-go" href="/admin/menu/new">+ {_("Pjatë e re", "New dish")}</Link>}</>}>{_("Menuja", "Menu")}</H1><Flash sp={await searchParams} l={l} />
    <p className="mb-5 max-w-2xl text-muted">{_("Kur një pjatë mbaron, prekni “Mbaroi”. Faqja e tregon menjëherë dhe ju e ktheni kur të ketë prapë.", "When a dish runs out, tap “Sold out”. The site shows it at once, and you bring it back when there's more.")}</p>
    <div className="grid gap-6">{cats.map((c) => <Card key={c.id} title={<>{l === "en" ? c.name_en : c.name_sq}{!c.active && <small className="ml-2 font-sans text-[15px] font-normal text-muted">{_("e fshehur", "hidden")}</small>}</>}>
      <ul className="divide-y divide-line">{c.items.map((i) => <li key={i.id} className={"flex flex-wrap items-center gap-x-4 gap-y-2 py-3" + (i.active ? "" : " opacity-55")}>
        <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-paper">{i.image_url && <Image src={i.image_url} alt="" fill sizes="56px" className="object-cover" unoptimized={i.image_url.startsWith("/photo/")} />}</span>
        <span className="min-w-[150px] flex-1"><b className={i.available ? "" : "line-through"}>{l === "en" ? i.name_en : i.name_sq}</b>{!i.active && ` (${_("e fshehur", "hidden")})`}<br /><span className="num text-[15px] text-muted">{money(l, i.price)}{!i.available && <b className="ml-2 text-bad">{_("Mbaroi për sot", "Sold out")}</b>}</span></span>
        <span className="flex gap-2"><form action={toggleItem}><input type="hidden" name="id" value={i.id} /><Go cls={i.available ? "btn btn-ghost" : "btn"}>{i.available ? _("Mbaroi", "Sold out") : _("Ka prapë", "Back on")}</Go></form>{own && <Link className="btn btn-ghost" href={"/admin/menu/" + i.id}>{_("Ndrysho", "Edit")}</Link>}</span></li>)}</ul>
      {own && <details className="mt-3 border-t border-line pt-3"><summary className="font-semibold text-sea">{_("Ndrysho kategorinë", "Edit category")}</summary><div className="pt-4">{cat(c)}</div></details>}</Card>)}
      {own && <Card title={_("Kategori e re", "New category")}>{cat()}</Card>}</div></>;
}
