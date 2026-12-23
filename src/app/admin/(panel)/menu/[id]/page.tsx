import Link from "next/link";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getALang } from "@/lib/alang";
import { tr } from "@/lib/words";
import { t, type Key } from "@/lib/i18n";
import { ALLERGENS, getMenu, type Item } from "@/lib/data";
import { deleteItem, saveItem } from "@/lib/admin-actions";
import { Card, H1 } from "@/components/admin-ui";
import { ActionForm, Go } from "@/components/forms";
import { PhotoInput } from "@/components/PhotoInput";
export const metadata = { title: "Pjata" };
export default async function EditItem({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("owner"); const l = await getALang(), _ = tr(l), { id } = await params, cats = await getMenu(true), [i] = id === "new" ? [undefined] : /^\d{1,9}$/.test(id) ? await sql<Item[]>`select * from menu_items where id = ${Number(id)}` : [];
  if (id !== "new" && !i) notFound();
  const has = (i?.allergens || "").split(","), G = [["sq", "Shqip"], ["en", "English"], ["de", "Deutsch"]] as const;
  return <><p className="mb-3"><Link href="/admin/menu" className="link">← {_("Menuja", "Menu")}</Link></p><H1>{i ? (l === "en" ? i.name_en : i.name_sq) : _("Pjatë e re", "New dish")}</H1>
    <ActionForm action={saveItem} hidden={{ id: String(i?.id || 0) }} button={_("Ruaj pjatën", "Save dish")} cls="btn btn-go" className="grid max-w-4xl gap-6">
      <Card className="grid gap-4 sm:grid-cols-3">
        <label className="field">{_("Kategoria", "Category")}<select name="category_id" defaultValue={i?.category_id} className="input">{cats.map((c) => <option key={c.id} value={c.id}>{l === "en" ? c.name_en : c.name_sq}</option>)}</select></label><label className="field">{_("Çmimi (€)", "Price (€)")}<input name="price" inputMode="decimal" required defaultValue={i?.price ?? ""} className="input" /></label><label className="field">{_("Radha", "Order")}<input name="sort" type="number" min={0} max={9999} defaultValue={i?.sort ?? 50} className="input" /></label>
        {G.map(([g, n]) => <label key={g} className="field">{_("Emri", "Name")}, {n}<input name={"name_" + g} required={g === "sq"} maxLength={90} defaultValue={i?.[`name_${g}`]} className="input" /></label>)}
        {G.map(([g, n]) => <label key={g} className="field">{_("Përshkrimi", "Description")}, {n}<textarea name={"desc_" + g} maxLength={300} rows={3} defaultValue={i?.[`desc_${g}`]} className="input" /></label>)}
        <p className="text-[15px] text-muted sm:col-span-3">{_("Nëse e lini bosh anglishten ose gjermanishten, shfaqet emri shqip.", "If you leave English or German empty, the Albanian name is shown.")}</p></Card>
      <Card title={_("Alergjenët", "Allergens")}><div className="flex flex-wrap gap-x-6 gap-y-3">{ALLERGENS.map((a) => <label key={a} className="chk"><input type="checkbox" name="allergen" value={a} defaultChecked={has.includes(a)} />{t(l, ("a_" + a) as Key)}</label>)}</div></Card>
      <Card title={_("Fotoja", "Photo")}><PhotoInput current={i?.image_url || null} label={_("Zgjidhni foto", "Choose a photo")} hint={_("Zvogëlohet vetë. Më e mira: pjata nga afër, në dritë.", "It is made smaller for you. Best: the dish up close, in good light.")} />{i?.image_url && <label className="chk mt-3"><input type="checkbox" name="remove_photo" />{_("Hiqe foton", "Remove the photo")}</label>}</Card>
      <Card className="flex flex-wrap gap-x-8 gap-y-3"><label className="chk"><input type="checkbox" name="active" defaultChecked={i?.active ?? true} />{_("Shfaqe në menu", "Show on the menu")}</label><label className="chk"><input type="checkbox" name="available" defaultChecked={i?.available ?? true} />{_("Ka sot", "Available today")}</label><label className="chk"><input type="checkbox" name="veg" defaultChecked={i?.veg} />{_("Vegjetariane", "Vegetarian")}</label><input type="hidden" name="featured" value={i?.featured ? "on" : ""} /></Card>
    </ActionForm>
    {i && <form action={deleteItem} className="mt-8"><input type="hidden" name="id" value={i.id} /><Go cls="btn btn-bad" ask={_("Ta fshijmë përgjithmonë këtë pjatë?", "Delete this dish for good?")}>{_("Fshi pjatën", "Delete dish")}</Go></form>}</>;
}
