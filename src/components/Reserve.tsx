"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { createBooking } from "@/lib/actions";
import { nPeople, t, type Key, type Lang } from "@/lib/i18n";
import { dayName, type Avail } from "@/lib/avail";
import { dayParts } from "@/lib/time";

type Props = { lang: Lang; init: Avail; today: string; party?: number; time?: string; areas: string[]; rules: { max: number; hold: number; cancel: boolean }; big: string; phone: string };
export function Reserve({ lang, init, today, party: p0 = 2, time: t0 = "", areas, rules, big, phone }: Props) {
  const [party, setParty] = useState(p0), [area, setArea] = useState(""), [day, setDay] = useState(init.day), [d, setD] = useState(init), [busy, setBusy] = useState(false);
  const [time, setTime] = useState(init.slots.some((s) => s.t === t0 && s.left > 0) ? t0 : ""), [state, action, pending] = useActionState(createBooking, null);
  const first = useRef(true), strip = useRef<HTMLDivElement>(null), gone = state?.gone || 0;
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const c = new AbortController(); startTransition(() => setBusy(true));
    fetch(`/api/slots?${new URLSearchParams({ party: String(party), day, area })}`, { signal: c.signal }).then((r) => (r.ok ? r.json() : null)).then((x: Avail | null) => {
      if (!x) return; setD(x); if (x.day !== day) setDay(x.day); setTime((old) => (x.slots.some((s) => s.t === old && s.left > 0) ? old : "")); setBusy(false);
    }).catch(() => {});
    return () => c.abort();
  }, [party, day, area, gone]);
  useEffect(() => { const s = strip.current, on = s?.querySelector<HTMLElement>("[aria-pressed=true]"); if (s && on) s.scrollLeft = on.offsetLeft - s.clientWidth / 2 + on.clientWidth / 2; }, [day]);
  const pick = (x: string) => { setTime(x); if (matchMedia("(max-width: 940px)").matches) setTimeout(() => document.getElementById("you")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 60); };
  const st = d.days.find((x) => x.d === day)?.state, groups = ([["lunch", d.slots.filter((s) => s.t < "16:30")], ["dinner", d.slots.filter((s) => s.t >= "16:30")]] as const).filter((g) => g[1].length);
  const f = state?.fields || {}, bad = (k: string) => (f[k] ? { "aria-invalid": true as const, "aria-describedby": "e-" + k } : {}), msg = (k: string) => f[k] && <span className="bad" id={"e-" + k}>{f[k]}</span>;
  return (
    <div className="reserve">
      <div className="glass pick">
        <fieldset><legend>{t(lang, "q_party")}</legend><div className="seg party">{Array.from({ length: rules.max }, (_x, i) => i + 1).map((n) => <button type="button" key={n} aria-pressed={party === n} aria-label={nPeople(lang, n)} onClick={() => setParty(n)}>{n}</button>)}</div><p className="hint">{big}{phone && <> <a href={"tel:" + phone.replace(/[^\d+]/g, "")}>{phone}</a></>}</p></fieldset>
        <fieldset><legend>{t(lang, "q_day")}</legend><div className="days" ref={strip} tabIndex={-1}>{d.days.map((x) => { const p = dayParts(x.d, lang); return <button type="button" key={x.d} data-day={x.d} aria-pressed={day === x.d} disabled={x.state === "closed"} className={x.state} aria-label={dayName(x.d, today, lang) + (x.state === "open" ? "" : ", " + t(lang, x.state as Key))} onClick={() => setDay(x.d)}><span>{x.d === today ? t(lang, "today") : p.wd}</span><b>{p.d}</b><small>{x.state === "open" ? p.m : t(lang, x.state as Key)}</small></button>; })}</div></fieldset>
        {areas.length > 1 && <fieldset><legend>{t(lang, "q_area")}</legend><div className="seg">{["", ...areas].map((a) => <button type="button" key={a} aria-pressed={area === a} onClick={() => setArea(a)}>{t(lang, ("area_" + (a || "any")) as Key)}</button>)}</div></fieldset>}
        <fieldset aria-busy={busy}><legend>{t(lang, "q_time")}</legend>
          {st !== "open" ? <p className="none">{t(lang, st === "closed" ? "day_closed" : "day_full", { p: nPeople(lang, party) })}</p> : groups.map(([g, list]) => <div key={g} className={"slot-group" + (busy ? " busy" : "")}><h3>{t(lang, g)}</h3><div className="slots">{list.map((s) => <button type="button" key={s.t} className="slot" data-time={s.t} aria-pressed={time === s.t} disabled={!s.left} onClick={() => pick(s.t)}>{s.t}<small>{!s.left ? t(lang, "full") : s.left === 1 ? t(lang, "last") : ""}</small></button>)}</div></div>)}
        </fieldset>
      </div>
      <div className="glass you" id="you">
        <dl className="ticket"><div><dt>{t(lang, "t_party")}</dt><dd>{party}</dd></div><div><dt>{t(lang, "t_day")}</dt><dd>{dayParts(day, lang).d} {dayParts(day, lang).m}</dd></div><div><dt>{t(lang, "t_time")}</dt><dd className={time ? "lit" : "wait"} aria-live="polite">{time || "--:--"}</dd></div></dl>
        <form action={action} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}>
          {Object.entries({ lang, party: String(party), day, time, area }).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <input className="hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          <label className="field">{t(lang, "name")}<input name="name" required minLength={2} maxLength={90} autoComplete="name" {...bad("name")} />{msg("name")}</label>
          <label className="field">{t(lang, "phone")}<input name="phone" type="tel" required maxLength={30} autoComplete="tel" placeholder="+383 4x xxx xxx" {...bad("phone")} />{msg("phone")}</label>
          <label className="field">{t(lang, "email")} {t(lang, "optional")}<input name="email" type="email" maxLength={120} autoComplete="email" {...bad("email")} /><span className="hint">{t(lang, "email_hint")}</span>{msg("email")}</label>
          <fieldset className="occ"><legend>{t(lang, "occasion")}</legend><div className="seg small">{["", "birthday", "anniversary", "business", "date"].map((o) => <label key={o}><input type="radio" name="occasion" value={o} defaultChecked={!o} /><span>{t(lang, ("occ_" + o) as Key)}</span></label>)}</div></fieldset>
          <label className="field">{t(lang, "ask")}<textarea name="notes" maxLength={500} rows={2} placeholder={t(lang, "notes_ph")} /></label>
          {state?.error && <p className="err" role="alert">{state.error}</p>}
          <button className="btn btn-hot" disabled={pending || !time}>{pending ? t(lang, "sending") : time ? t(lang, "confirm") : t(lang, "pick_time")}</button>
          <ul className="notes"><li>{t(lang, "n_free")}</li><li>{t(lang, "n_hold", { n: rules.hold })}</li>{rules.cancel && <li>{t(lang, "n_cancel")}</li>}</ul>
        </form>
      </div>
    </div>
  );
}
