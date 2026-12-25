"use client";
import Image from "next/image";
import { useState } from "react";
export type MItem = { id: number; name: string; desc: string; price: string; veg: boolean; allergens: string; img: string | null; off: boolean };
export type MCat = { id: number; name: string; items: MItem[] };
type W = { cats: string; veg: string; vegOnly: string; soldOut: string; contains: string };
/** Categories as tabs. The photo beside the list follows the dish you point at or touch. */
export function MenuBoard({ cats, w }: { cats: MCat[]; w: W }) {
  const [ci, setCi] = useState(0), [veg, setVeg] = useState(false), all = cats.flatMap((c) => c.items).filter((i) => i.img);
  const c = cats[ci], items = c.items.filter((i) => !veg || i.veg), [on, setOn] = useState(c.items.find((i) => i.img)?.id || all[0]?.id);
  const go = (i: number) => { setCi(i); const x = cats[i].items.find((k) => k.img); if (x) setOn(x.id); };
  const cur = all.find((i) => i.id === on);
  return (
    <div className="board">
      <div className="board-bar"><div className="seg tabs" role="tablist" aria-label={w.cats}>{cats.map((x, i) => <button type="button" role="tab" key={x.id} id={"tab" + x.id} aria-controls="mp" aria-selected={i === ci} tabIndex={i === ci ? 0 : -1} onClick={() => go(i)} onKeyDown={(e) => { const k = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (k) { const n = (ci + k + cats.length) % cats.length; go(n); document.getElementById("tab" + cats[n].id)?.focus(); } }}>{x.name}</button>)}</div>
        <label className="veg-only"><input type="checkbox" checked={veg} onChange={(e) => setVeg(e.target.checked)} />{w.vegOnly}</label></div>
      <div className="board-in">
        <div id="mp" role="tabpanel" aria-labelledby={"tab" + c.id}><ul className="dishes" key={ci}>{items.map((i) => <Dish key={i.id} i={i} w={w} on={i.id === on} show={() => i.img && setOn(i.id)} />)}{!items.length && <li className="none">—</li>}</ul></div>
        <div className="stage" aria-hidden="true">{all.map((i) => <Image key={i.id} src={i.img!} alt="" fill sizes="(max-width: 940px) 1px, 460px" className={i.id === on ? "on" : ""} unoptimized={i.img!.startsWith("/photo/")} />)}{cur && <p key={cur.id}>{cur.name}</p>}</div>
      </div>
    </div>
  );
}
export function Dish({ i, w, on = false, show }: { i: MItem; w: W; on?: boolean; show?: () => void }) {
  return (
    <li className={"dish" + (on ? " on" : "") + (i.off ? " off" : "")} onPointerEnter={show} onClick={show}>
      {i.img && <span className="thumb"><Image src={i.img} alt="" fill sizes="96px" unoptimized={i.img.startsWith("/photo/")} /></span>}
      <div className="d-text"><h3>{i.name}{i.veg && <span className="leaf" title={w.veg}><span className="sr">{w.veg}</span><svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true"><path d="M17 3C8 3 3 7 3 13c0 2 1 4 1 4s1-6 7-9c-4 4-6 8-6 9 8 1 12-5 12-14Z" fill="currentColor" /></svg></span>}</h3><p>{i.desc}</p>{i.off ? <p className="sold">{w.soldOut}</p> : i.allergens && <p className="all">{w.contains}: {i.allergens}</p>}</div>
      <b className="d-price">{i.price}</b>
    </li>
  );
}
