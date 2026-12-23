"use client";
import { useEffect, useState } from "react";
import { saveBooking } from "@/lib/admin-actions";
import { AREA, tr, type ALang } from "@/lib/words";
import type { DiningTable } from "@/lib/data";
import { ActionForm } from "./forms";
export type BV = { id: string; day: string; time: string; stay: number; party: number; tables: number[]; name: string; phone: string; email: string; occasion: string; notes: string; lang: string; source: string };
export function BookingEditor({ l, v, tables, rules }: { l: ALang; v: BV; tables: DiningTable[]; rules: { stay: number; stayBig: number; bigFrom: number } }) {
  const _ = tr(l), en = l === "en" ? 1 : 0, [day, setDay] = useState(v.day), [time, setTime] = useState(v.time), [party, setParty] = useState(v.party), [stay, setStay] = useState(v.stay), [src, setSrc] = useState(v.source), [pick, setPick] = useState(v.tables), [busy, setBusy] = useState<number[]>([]);
  useEffect(() => { const c = new AbortController(); fetch("/admin/api/tables?" + new URLSearchParams({ day, time, stay: String(stay), except: v.id }), { signal: c.signal }).then((r) => (r.ok ? r.json() : null)).then((x) => x && setBusy(x.busy)).catch(() => {}); return () => c.abort(); }, [day, time, stay, v.id]);
  const seats = tables.filter((t) => pick.includes(t.id)).reduce((s, t) => s + t.seats, 0), num = (n: number) => { setParty(n); if (!v.id) setStay(n >= rules.bigFrom ? rules.stayBig : rules.stay); };
  return (
    <ActionForm action={saveBooking} hidden={{ id: v.id }} button={v.id ? _("Ruaj ndryshimet", "Save changes") : src === "walkin" ? _("Ulini në tavolinë", "Seat them") : _("Ruaj rezervimin", "Save booking")} cls="btn btn-go" className="grid max-w-4xl gap-6">
      <div className="card grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="field">{_("Dita", "Day")}<input type="date" name="day" required value={day} onChange={(e) => setDay(e.target.value)} className="input" /></label>
        <label className="field">{_("Ora", "Time")}<input type="time" name="time" required value={time} onChange={(e) => setTime(e.target.value)} className="input" /></label>
        <label className="field">{_("Sa veta", "Guests")}<input type="number" name="party" min={1} max={60} required value={party} onChange={(e) => num(Number(e.target.value))} className="input" /></label>
        <label className="field">{_("Qëndrimi (minuta)", "Stay (minutes)")}<input type="number" name="stay" min={15} max={720} step={15} required value={stay} onChange={(e) => setStay(Number(e.target.value))} className="input" /></label>
      </div>
      <fieldset className="card"><legend className="sr-only">{_("Tavolina", "Table")}</legend><p className="mb-1 font-semibold">{_("Tavolina", "Table")}</p><p className="mb-4 text-[15px] text-muted">{pick.length ? <span className={seats < party ? "font-semibold text-bad" : ""}>{seats} {_("ulëse për", "seats for")} {party}</span> : _("Nëse s’zgjidhni asnjë, sistemi gjen vetë më të mirën. Për grupe zgjidhni disa.", "Pick none and the best one is found for you. For groups pick several.")}</p>
        {(["hall", "bar", "terrace"] as const).map((a) => { const ts = tables.filter((t) => t.area === a && (t.active || pick.includes(t.id))); return ts.length > 0 && <div key={a} className="mb-3 last:mb-0"><p className="mb-1.5 text-[14px] text-muted">{AREA[a][en]}</p><div className="flex flex-wrap gap-2">{ts.map((t) => { const b = busy.includes(t.id), on = pick.includes(t.id); return <label key={t.id} className={"tbl" + (on ? " on" : "") + (b ? " busy" : "")}><input type="checkbox" name="table" value={t.id} checked={on} disabled={b && !on} onChange={() => setPick(on ? pick.filter((x) => x !== t.id) : [...pick, t.id])} /><b>{t.name}</b><small>{b ? _("e zënë", "taken") : `${t.seats} ${_("veta", "seats")}`}</small></label>; })}</div></div>; })}</fieldset>
      <div className="card grid gap-4 sm:grid-cols-2">
        <label className="field">{_("Nga", "From")}<select name="source" value={src} onChange={(e) => setSrc(e.target.value)} className="input"><option value="phone">{_("Telefoni", "Phone")}</option><option value="walkin">{_("Erdhën pa rezervim", "Walk-in")}</option><option value="web">{_("Faqja", "Website")}</option></select></label>
        <label className="field">{_("Emri", "Name")}<input name="name" required={src !== "walkin"} maxLength={90} defaultValue={v.name} className="input" /></label>
        <label className="field">{_("Telefoni", "Phone")}<input name="phone" type="tel" maxLength={30} defaultValue={v.phone} className="input" /></label>
        <label className="field">Email<input name="email" type="email" maxLength={120} defaultValue={v.email} className="input" /></label>
        <label className="field">{_("Rasti", "Occasion")}<select name="occasion" defaultValue={v.occasion} className="input"><option value="">{_("Asnjë", "None")}</option><option value="birthday">{_("Ditëlindje", "Birthday")}</option><option value="anniversary">{_("Përvjetor", "Anniversary")}</option><option value="business">{_("Darkë pune", "Business dinner")}</option><option value="date">{_("Takim romantik", "Date night")}</option></select></label>
        <label className="field">{_("Gjuha e klientit", "Guest's language")}<select name="lang" defaultValue={v.lang} className="input"><option value="sq">Shqip</option><option value="en">English</option><option value="de">Deutsch</option></select></label>
        <label className="field sm:col-span-2">{_("Alergji ose kërkesa", "Allergies or requests")}<textarea name="notes" maxLength={500} rows={2} defaultValue={v.notes} className="input" /></label>
        <label className="chk sm:col-span-2"><input type="checkbox" name="tell" defaultChecked={!!v.id} />{_("Njoftoje klientin me email (nëse ka email)", "Tell the guest by email (if there is one)")}</label>
      </div>
    </ActionForm>
  );
}
