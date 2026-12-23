"use client";
import { useRef, useState } from "react";
/** Shrinks the photo in the browser (1600 px wide at most), so a 10 MB phone photo uploads as about 200 KB. */
export function PhotoInput({ hint, label, current }: { hint: string; label: string; current: string | null }) {
  const real = useRef<HTMLInputElement>(null), [src, setSrc] = useState(current), [bad, setBad] = useState(false);
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file || !real.current) return;
    try {
      const b = await createImageBitmap(file), k = Math.min(1, 1600 / b.width), c = document.createElement("canvas");
      c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.84)); if (!blob) throw 0;
      const dt = new DataTransfer(); dt.items.add(new File([blob], "photo.jpg", { type: "image/jpeg" })); real.current.files = dt.files; setSrc(URL.createObjectURL(blob)); setBad(false);
    } catch { setBad(true); }
  }
  return <div className="grid gap-3">{/* eslint-disable-next-line @next/next/no-img-element */}
    {src && <img src={src} alt="" className="aspect-[4/3] w-full max-w-sm rounded-lg bg-paper object-cover" />}
    <label className="field">{label}<input type="file" accept="image/*" onChange={pick} className="w-full text-[15px] font-normal" /></label><input ref={real} type="file" name="photo" className="hidden" tabIndex={-1} aria-hidden="true" />
    <p className={"text-[15px] " + (bad ? "font-semibold text-bad" : "text-muted")}>{bad ? "Kjo foto nuk u hap. Provoni JPG ose PNG. / This photo could not be opened. Try JPG or PNG." : hint}</p></div>;
}
