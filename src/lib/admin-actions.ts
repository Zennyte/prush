"use server";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { sql } from "./db";
import { ERR, tr } from "./words";
import { getALang } from "./alang";
import { checkPassword, endSession, hashPassword, log, requireAdmin, startSession } from "./auth";
import { allow } from "./limit";
import { kosovoTime } from "./time";
import { isTaken, newRef, newToken, OCC } from "./booking";
import { assignTable } from "./tables";
import { flush, mail, queue, sendEmail, siteUrl, whatsappReady } from "./outbox";
import { ALLERGENS, AREAS } from "./data";

type State = { error?: string; ok?: string } | null;
const str = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
const num = (fd: FormData, k: string) => { const n = Number(String(fd.get(k) ?? "").trim().replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const int = (fd: FormData, k: string, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(num(fd, k))));
const UUID = /^[0-9a-f-]{36}$/, DAY = /^20\d{2}-\d{2}-\d{2}$/, MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const err = async (k: keyof typeof ERR | string): Promise<{ error: string }> => ({ error: ERR[k][(await getALang()) === "en" ? 1 : 0] });
const go = (path: string, q = "saved=1"): never => { revalidatePath("/", "layout"); redirect(path + (path.includes("?") ? "&" : "?") + q); };
const send = () => after(() => flush().catch(() => {}));

export async function setAdminLang(fd: FormData) {
  (await cookies()).set("admin_lang", str(fd, "l") === "en" ? "en" : "sq", { path: "/", maxAge: 31536000, sameSite: "lax" });
  const back = str(fd, "back"); redirect(/^\/admin(\/|$)/.test(back) ? back : "/admin");
}

// ---------- entry ----------
export async function login(_p: State, fd: FormData): Promise<State> {
  const email = str(fd, "email").toLowerCase(), pw = String(fd.get("password") || "").slice(0, 200);
  if (!(await allow("login", 20, 15)) || !(await allow("loginmail", 8, 15, email))) return err("many");
  const [a] = await sql<{ id: number; password_hash: string }[]>`select id, password_hash from admins where email = ${email}`;
  // the check runs even when the email is unknown, so the answer takes the same time
  const ok = checkPassword(pw, a?.password_hash || "scrypt$x$" + Buffer.alloc(64).toString("base64url"));
  if (!a || !ok) return err("login");
  await startSession(a.id, a.password_hash);
  await log(a.id, "login");
  redirect("/admin");
}
const sameCode = (x: string) => { const c = process.env.SETUP_CODE || ""; const h = (s: string) => createHash("sha256").update(s).digest(); return !!c && timingSafeEqual(h(c), h(x)); };
export async function setupOwner(_p: State, fd: FormData): Promise<State> {
  if (!(await allow("setup", 10, 15))) return err("many");
  if (!sameCode(str(fd, "code"))) return err("code"); // only whoever controls the hosting knows this code
  const email = str(fd, "email").toLowerCase(), pw = String(fd.get("password") || "");
  if (!MAIL.test(email)) return err("email");
  if (pw.length < 10) return err("short");
  const hash = hashPassword(pw);
  const [a] = await sql<{ id: number }[]>`insert into admins (email, name, password_hash, role) select ${email}, ${str(fd, "name", 60)}, ${hash}, 'owner' where not exists (select 1 from admins) returning id`;
  if (!a) redirect("/admin/login");
  await sql`update settings set value = value || ${sql.json({ email })} where key = 'notify' and coalesce(value->>'email','') = ''`;
  await startSession(a.id, hash);
  redirect("/admin/settings?welcome=1");
}
export async function logout() { await endSession(); redirect("/admin/login"); }
const tok = (t: string) => createHash("sha256").update(t).digest("hex");
export async function forgot(_p: State, fd: FormData): Promise<State> {
  const _ = tr(await getALang()), email = str(fd, "email").toLowerCase();
  if (!(await allow("forgot", 5, 60)) || !(await allow("forgotmail", 3, 60, email))) return err("many");
  const [a] = await sql<{ id: number }[]>`select id from admins where email = ${email}`;
  if (a) {
    const t = randomBytes(32).toString("base64url");
    await sql`insert into password_resets (token_hash, admin_id, expires_at) values (${tok(t)}, ${a.id}, now() + interval '1 hour')`;
    after(() => sendEmail(email, mail(_("Fjalëkalim i ri", "New password"), { title: _("Vendosni një fjalëkalim të ri", "Set a new password"), lead: _("Lidhja vlen 1 orë. Nëse nuk e kërkuat ju, mos bëni asgjë.", "The link works for 1 hour. If you didn't ask for it, do nothing."), buttons: [{ label: _("Vendos fjalëkalimin", "Set password"), href: `${siteUrl()}/admin/reset?t=${t}` }] })).catch((e) => console.error("reset email failed:", (e as Error).message)));
  }
  return { ok: _("Nëse ky email ka llogari, sapo ju dërguam një lidhje.", "If this email has an account, we just sent a link.") };
}
export async function sendLoginLink(_p: State, fd: FormData): Promise<State> {
  const _ = tr(await getALang()), email = str(fd, "email").toLowerCase();
  if (!(await allow("link", 10, 60)) || !(await allow("linkmail", 5, 60, email))) return err("many");
  const [a] = await sql<{ id: number }[]>`select id from admins where email = ${email}`;
  if (a) {
    const t = randomBytes(32).toString("base64url");
    await sql`insert into password_resets (token_hash, admin_id, expires_at, purpose) values (${tok(t)}, ${a.id}, now() + interval '15 minutes', 'login')`;
    after(() => sendEmail(email, mail(_("Lidhja juaj për hyrje", "Your login link"), { title: _("Hyni në panel", "Open your panel"), lead: _("Lidhja vlen 15 minuta dhe vetëm një herë. Nëse nuk e kërkuat ju, mos bëni asgjë.", "The link works for 15 minutes and only once. If you didn't ask for it, do nothing."), buttons: [{ label: _("Hyr", "Log in"), href: `${siteUrl()}/admin/enter?t=${t}` }] })).catch((e) => console.error("login link failed:", (e as Error).message)));
  }
  return { ok: _("Shikoni emailin. Nëse kjo adresë ka llogari, lidhja vjen për pak sekonda.", "Check your email. If this address has an account, the link arrives in a few seconds.") };
}
export async function enterWithLink(_p: State, fd: FormData): Promise<State> {
  if (!(await allow("enter", 20, 15))) return err("many");
  const [r] = await sql<{ admin_id: number }[]>`delete from password_resets where token_hash = ${tok(str(fd, "t"))} and purpose = 'login' and expires_at > now() returning admin_id`;
  if (!r) return err("old");
  const [a] = await sql<{ id: number; password_hash: string }[]>`select id, password_hash from admins where id = ${r.admin_id}`;
  if (!a) return err("old");
  await startSession(a.id, a.password_hash); await log(a.id, "login.link");
  redirect("/admin");
}
export async function resetPassword(_p: State, fd: FormData): Promise<State> {
  const pw = String(fd.get("password") || "");
  if (pw.length < 10) return err("short");
  const hash = hashPassword(pw);
  const id = await sql.begin(async (tx) => {
    const [r] = await tx<{ admin_id: number }[]>`delete from password_resets where token_hash = ${tok(str(fd, "t"))} and purpose = 'reset' and expires_at > now() returning admin_id`;
    if (!r) return 0;
    await tx`delete from password_resets where admin_id = ${r.admin_id}`;
    await tx`update admins set password_hash = ${hash} where id = ${r.admin_id}`;
    return r.admin_id;
  });
  if (!id) return err("old");
  await startSession(id, hash); await log(id, "password.reset");
  redirect("/admin");
}

// ---------- bookings ----------
const MOVE: Record<string, { from: string[]; to: string; tell?: "confirmed" | "cancelled" }> = {
  seated: { from: ["confirmed"], to: "seated" }, done: { from: ["seated"], to: "done" }, no_show: { from: ["confirmed"], to: "no_show" }, cancel: { from: ["confirmed"], to: "cancelled", tell: "cancelled" },
  reopen: { from: ["cancelled", "no_show"], to: "confirmed", tell: "confirmed" }, undo: { from: ["seated"], to: "confirmed" }, back: { from: ["done"], to: "seated" },
};
export async function setBookingStatus(fd: FormData) {
  const me = await requireAdmin(), id = str(fd, "id"), act = str(fd, "act"), m = MOVE[act], b0 = str(fd, "back");
  if (!m || !UUID.test(id)) return;
  const back = /^\/admin(\?|$)/.test(b0) ? b0 : "/admin/bookings/" + id;
  let taken = false;
  try {
    await sql.begin(async (tx) => {
      const [b] = await tx`update bookings set status = ${m.to}, seen = true, updated_at = now() where id = ${id} and status in ${tx(m.from)} returning id`;
      if (b && m.tell) await queue(tx, id, m.tell);
    });
  } catch (e) { if (!isTaken(e)) throw e; taken = true; }
  if (taken) go(back, "err=taken");
  await log(me.id, "booking." + act, id); send(); go(back);
}
export async function saveBooking(_p: State, fd: FormData): Promise<State> {
  const me = await requireAdmin(), id = str(fd, "id");
  if (id && !UUID.test(id)) return err("bad");
  const start = kosovoTime(str(fd, "day"), str(fd, "time")), stay = int(fd, "stay", 15, 720), party = int(fd, "party", 1, 60);
  if (!start) return err("bad");
  const end = new Date(+start + stay * 60000), pick = [...new Set(fd.getAll("table").map(Number).filter(Boolean))], walk = str(fd, "source") === "walkin";
  const v = { party, start_at: start.toISOString(), end_at: end.toISOString(), name: str(fd, "name", 90) || (walk ? "Pa rezervim" : ""), phone: str(fd, "phone", 30), email: str(fd, "email", 120).toLowerCase(), occasion: OCC.includes(str(fd, "occasion")) ? str(fd, "occasion") : "", notes: str(fd, "notes", 500),
    lang: ["sq", "en", "de"].includes(str(fd, "lang")) ? str(fd, "lang") : "sq", source: ["web", "phone", "walkin"].includes(str(fd, "source")) ? str(fd, "source") : "phone" };
  if (!v.name) return err("name");
  if (v.email && !MAIL.test(v.email)) return err("email");
  let target = id;
  try {
    target = await sql.begin(async (tx) => {
      let bid = id;
      if (id) {
        // the old tables are let go first, so a booking can be moved within its own time
        await tx`delete from booking_tables where booking_id = ${id}`;
        const [b] = await tx`update bookings set ${tx({ ...v, seen: true })}, updated_at = now() where id = ${id} returning id`;
        if (!b) return "";
      } else {
        const [b] = await tx<{ id: string }[]>`insert into bookings ${tx({ ref: newRef(), manage_token: newToken(), seen: true, status: walk ? "seated" : "confirmed", ...v })} returning id`; bid = b.id;
      }
      if (pick.length) for (const t of pick) await tx`insert into booking_tables (booking_id, table_id, period, active) select ${bid}, ${t}, tstzrange(${v.start_at}::timestamptz, ${v.end_at}::timestamptz, '[)'), status in ('confirmed','seated') from bookings where id = ${bid}`;
      else if (!(await assignTable(tx, bid, party, start, end))) throw Object.assign(new Error("full"), { code: "23P01" });
      if (fd.get("tell") === "on") await queue(tx, bid, id ? "changed" : "confirmed");
      return bid;
    });
  } catch (e) { if (isTaken(e)) return err("taken"); throw e; }
  if (!target) return err("bad");
  await log(me.id, id ? "booking.edit" : "booking.create", target); send();
  return go(walk && !id ? "/admin" : "/admin/bookings/" + target);
}
export async function saveBookingNote(fd: FormData) {
  await requireAdmin(); const id = str(fd, "id"); if (!UUID.test(id)) return;
  await sql`update bookings set admin_note = ${str(fd, "admin_note", 2000)}, updated_at = now() where id = ${id}`; go("/admin/bookings/" + id);
}
export async function deleteBooking(fd: FormData) {
  const me = await requireAdmin("owner"), id = str(fd, "id"); if (!UUID.test(id)) return;
  const [b] = await sql`delete from bookings where id = ${id} and status in ('cancelled','no_show','done') returning ref`; if (b) await log(me.id, "booking.delete", b.ref); go("/admin/bookings");
}

// ---------- menu ----------
const names = (fd: FormData, k: string, max = 90) => { const n = { [k + "_sq"]: str(fd, k + "_sq", max), [k + "_en"]: str(fd, k + "_en", max), [k + "_de"]: str(fd, k + "_de", max) }; n[k + "_en"] ||= n[k + "_sq"]; n[k + "_de"] ||= n[k + "_en"]; return n; };
async function storeImage(f: unknown): Promise<string | null | "bad"> {
  if (!(f instanceof File) || !f.size) return null;
  const b = Buffer.from(await f.arrayBuffer()), h = b.subarray(0, 12).toString("latin1");
  const mime = h.startsWith("\xff\xd8\xff") ? "image/jpeg" : h.startsWith("\x89PNG") ? "image/png" : h.startsWith("RIFF") && h.endsWith("WEBP") ? "image/webp" : "";
  if (!mime || b.length > 2_000_000) return "bad";
  const [i] = await sql<{ id: string }[]>`insert into images (mime, data) values (${mime}, ${b}) returning id`; return "/photo/" + i.id;
}
export async function saveItem(_p: State, fd: FormData): Promise<State> {
  const me = await requireAdmin("owner"), id = int(fd, "id", 0, 2e9), price = Math.round(num(fd, "price") * 100) / 100, n = names(fd, "name");
  if (!n.name_sq || !(price >= 0) || price > 9999 || str(fd, "price") === "") return err("bad");
  const v = { ...n, desc_sq: str(fd, "desc_sq", 300), desc_en: str(fd, "desc_en", 300), desc_de: str(fd, "desc_de", 300), category_id: int(fd, "category_id", 1, 2e9), price, veg: fd.get("veg") === "on", available: fd.get("available") === "on", featured: fd.get("featured") === "on", active: fd.get("active") === "on", sort: int(fd, "sort", 0, 9999), allergens: fd.getAll("allergen").map(String).filter((x) => ALLERGENS.includes(x)).join(",") };
  const photo = await storeImage(fd.get("photo")); if (photo === "bad") return err("photo");
  const image = photo ? { image_url: photo } : fd.get("remove_photo") === "on" ? { image_url: null } : {};
  if (id) await sql`update menu_items set ${sql({ ...v, ...image })} where id = ${id}`; else await sql`insert into menu_items ${sql({ ...v, ...image })}`;
  await log(me.id, id ? "menu.update" : "menu.create", n.name_sq); return go("/admin/menu");
}
export async function toggleItem(fd: FormData) {
  const me = await requireAdmin(); const [i] = await sql`update menu_items set available = not available where id = ${int(fd, "id", 0, 2e9)} returning name_sq, available`; // staff may do this one: the kitchen knows first
  if (i) await log(me.id, i.available ? "menu.back" : "menu.soldout", i.name_sq); go("/admin/menu");
}
export async function deleteItem(fd: FormData) { const me = await requireAdmin("owner"), [i] = await sql`delete from menu_items where id = ${int(fd, "id", 0, 2e9)} returning name_sq`; if (i) await log(me.id, "menu.delete", i.name_sq); go("/admin/menu"); }
export async function saveCategory(fd: FormData) {
  const me = await requireAdmin("owner"), id = int(fd, "id", 0, 2e9);
  if (fd.get("delete")) { const [c] = await sql`delete from menu_categories where id = ${id} and not exists (select 1 from menu_items where category_id = ${id}) returning id`; if (!c) go("/admin/menu", "err=notempty"); }
  else { const v = { ...names(fd, "name", 60), sort: int(fd, "sort", 0, 999), active: fd.get("active") === "on" }; if (!str(fd, "name_sq")) go("/admin/menu", "err=bad"); if (id) await sql`update menu_categories set ${sql(v)} where id = ${id}`; else await sql`insert into menu_categories ${sql(v)}`; }
  await log(me.id, "menu.category"); go("/admin/menu");
}

// ---------- tables, hours, rules ----------
const HM = (x: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(x) || x === "24:00" ? x : "");
export async function saveRoom(fd: FormData) {
  const me = await requireAdmin("owner"), kind = str(fd, "kind"), id = int(fd, "id", 0, 2e9);
  if (kind === "table") {
    if (fd.get("delete")) { const [t] = await sql`delete from dining_tables where id = ${id} and not exists (select 1 from booking_tables where table_id = ${id}) returning id`; if (!t) { await sql`update dining_tables set active = false where id = ${id}`; go("/admin/room", "err=tableused"); } }
    else {
      const v = { name: str(fd, "name", 20), seats: int(fd, "seats", 1, 30), area: AREAS.includes(str(fd, "area") as "hall") ? str(fd, "area") : "hall", active: id ? fd.get("active") === "on" : true };
      if (!v.name) go("/admin/room", "err=bad");
      const [dup] = await sql`select 1 from dining_tables where name = ${v.name} and id <> ${id}`; if (dup) go("/admin/room", "err=samename");
      if (id) await sql`update dining_tables set ${sql(v)} where id = ${id}`; else await sql`insert into dining_tables ${sql({ ...v, sort: 100 })}`;
    }
  } else if (kind === "hours") {
    const rows = Array.from({ length: 7 }, (_x, d) => { const on = fd.get("on" + d) === "on", o = HM(str(fd, "open" + d)); let c = HM(str(fd, "close" + d)); if (c === "00:00" || c === "23:59") c = "24:00"; return { weekday: d, open_at: on ? o : null, close_at: on ? c : null, bad: on && (!o || !c || c <= o) }; });
    if (rows.some((r) => r.bad)) go("/admin/room", "err=hours");
    for (const r of rows) await sql`insert into hours (weekday, open_at, close_at) values (${r.weekday}, ${r.open_at}, ${r.close_at}) on conflict (weekday) do update set open_at = excluded.open_at, close_at = excluded.close_at`;
  } else if (kind === "special") {
    const day = str(fd, "day"); if (!DAY.test(day)) go("/admin/room", "err=bad");
    if (fd.get("delete")) await sql`delete from special_days where day = ${day}::text::date`;
    else {
      const o = HM(str(fd, "open_at")); let c = HM(str(fd, "close_at")); if (c === "00:00") c = "24:00"; const shut = !o && !c; if (!shut && (!o || !c || c <= o)) go("/admin/room", "err=hours");
      await sql`insert into special_days (day, open_at, close_at, note) values (${day}::text::date, ${shut ? null : o}, ${shut ? null : c}, ${str(fd, "note", 100)}) on conflict (day) do update set open_at = excluded.open_at, close_at = excluded.close_at, note = excluded.note`;
      if (shut) { const a = kosovoTime(day, "00:00")!, [{ n }] = await sql<{ n: number }[]>`select count(*)::int n from bookings where status = 'confirmed' and start_at >= ${a.toISOString()} and start_at < ${new Date(+a + 864e5).toISOString()}`; if (n) { await log(me.id, "room.special", day); go("/admin?day=" + day, "err=hasbookings"); } }
    }
  } else if (kind === "rules") {
    const v = { slotMinutes: [15, 30, 60].includes(num(fd, "slotMinutes")) ? num(fd, "slotMinutes") : 30, stay: int(fd, "stay", 30, 480), stayBig: int(fd, "stayBig", 30, 480), bigFrom: int(fd, "bigFrom", 2, 30), lastSeating: int(fd, "lastSeating", 0, 300), noticeMinutes: int(fd, "noticeMinutes", 0, 2880), daysAhead: int(fd, "daysAhead", 1, 90), maxParty: int(fd, "maxParty", 1, 20), hold: int(fd, "hold", 0, 120), cancelMinutes: int(fd, "cancelMinutes", 0, 2880) };
    await sql`insert into settings (key, value) values ('booking', ${sql.json(v)}) on conflict (key) do update set value = excluded.value`;
  }
  await log(me.id, "room." + kind); go("/admin/room");
}

// ---------- texts & settings ----------
export async function saveTexts(fd: FormData) {
  const me = await requireAdmin("owner"), rows = await sql<{ key: string; sq: string; en: string; de: string }[]>`select key, sq, en, de from content`;
  await sql.begin(async (tx) => { for (const r of rows) {
    if (!fd.has(r.key + "__sq")) continue;
    const n = { sq: str(fd, r.key + "__sq", 5000).replace(/\r/g, ""), en: str(fd, r.key + "__en", 5000).replace(/\r/g, ""), de: str(fd, r.key + "__de", 5000).replace(/\r/g, "") };
    if (n.sq !== r.sq || n.en !== r.en || n.de !== r.de) await tx`update content set ${tx(n)}, updated_at = now() where key = ${r.key}`;
  } });
  await log(me.id, "texts"); go("/admin/texts");
}
const put = (key: string, v: object) => sql`insert into settings (key, value) values (${key}, ${sql.json(v as never)}) on conflict (key) do update set value = settings.value || excluded.value`;
export async function saveSettings(fd: FormData) {
  const me = await requireAdmin("owner"), map = str(fd, "mapUrl", 500);
  await put("company", { name: str(fd, "name", 40) || "Prush", tagline: str(fd, "tagline", 40), city: str(fd, "city", 40), address: str(fd, "address"), email: str(fd, "email", 120), phone: str(fd, "phone", 30), whatsapp: str(fd, "whatsapp", 30), instagram: str(fd, "instagram", 60).replace(/^@/, ""), mapUrl: /^https:\/\//.test(map) ? map : "", live: fd.get("live") === "on" });
  await log(me.id, "settings"); go("/admin/settings");
}
export async function saveNotify(fd: FormData) {
  const me = await requireAdmin("owner"), mails = str(fd, "email", 400).split(/[,;\s]+/).filter(Boolean);
  if (mails.some((m) => !MAIL.test(m))) go("/admin/settings", "err=email");
  await put("notify", { email: mails.join(", "), whatsapp: str(fd, "whatsapp", 200), customerEmails: fd.get("customerEmails") === "on", dailySummary: fd.get("dailySummary") === "on" });
  await log(me.id, "settings.notify"); go("/admin/settings");
}
export async function testNotify(_p: State, fd: FormData): Promise<State> {
  await requireAdmin("owner"); const _ = tr(await getALang());
  const [s] = await sql<{ value: { email?: string; whatsapp?: string } }[]>`select value from settings where key = 'notify'`, ch = str(fd, "ch") === "whatsapp" ? "whatsapp" : "email";
  const to = String((ch === "email" ? s?.value.email : s?.value.whatsapp) || "").split(/[,;]+/).map((x) => x.trim()).filter(Boolean)[0];
  if (!to) return { error: _("Shkruani dhe ruani së pari adresën.", "Enter and save the address first.") };
  const payload = ch === "email" ? mail(_("Provë nga Prush", "Test from Prush"), { title: _("Njoftimet funksionojnë", "Notifications work"), lead: _("Kështu do të merrni çdo rezervim të ri.", "This is how you will get every new booking."), buttons: [{ label: _("Hape panelin", "Open the panel"), href: siteUrl() + "/admin" }] })
    : { params: [_("Provë", "Test"), "ABC23", "—", "2", "—", "1"] };
  if (ch === "whatsapp" && !whatsappReady()) return { error: _("WhatsApp nuk është lidhur ende.", "WhatsApp is not connected yet.") };
  const [m] = await sql`insert into outbox (channel, kind, recipient, payload) values (${ch}, 'test', ${to}, ${sql.json(payload as never)}) returning id`;
  await flush();
  const [r] = await sql`select status, last_error from outbox where id = ${m.id}`;
  return r.status === "sent" ? { ok: _(`U dërgua te ${to}.`, `Sent to ${to}.`) } : { error: r.last_error === "not_configured" ? _("Emaili nuk është lidhur ende.", "Email is not connected yet.") : _("Nuk u dërgua: ", "Not sent: ") + r.last_error };
}
export async function retryMessages(fd: FormData) {
  await requireAdmin(); const id = int(fd, "id", 0, 2e15);
  if (id) await sql`update outbox set status = 'waiting', tries = 0, next_at = now(), created_at = now() where id = ${id} and status in ('failed','waiting')`;
  else await sql`update outbox set next_at = now() where status = 'waiting'`;
  await flush(); const b = str(fd, "back"); go(/^\/admin(\/|$)/.test(b) ? b : "/admin/messages");
}
export async function changePassword(_p: State, fd: FormData): Promise<State> {
  const me = await requireAdmin(), pw = String(fd.get("password") || "");
  if (!(await allow("pw", 10, 15, String(me.id)))) return err("many");
  const [a] = await sql<{ password_hash: string }[]>`select password_hash from admins where id = ${me.id}`;
  if (!checkPassword(String(fd.get("current") || ""), a.password_hash)) return err("pw");
  if (pw.length < 10) return err("short");
  const hash = hashPassword(pw);
  await sql`update admins set password_hash = ${hash} where id = ${me.id}`; await startSession(me.id, hash); await log(me.id, "password");
  return { ok: tr(await getALang())("U ndryshua. Pajisjet e tjera u nxorën jashtë.", "Changed. Other devices were signed out.") };
}
export async function addStaff(_p: State, fd: FormData): Promise<State> {
  const me = await requireAdmin("owner"), email = str(fd, "email").toLowerCase(), pw = String(fd.get("password") || "");
  if (!MAIL.test(email)) return err("email");
  if (pw.length < 10) return err("short");
  const [a] = await sql`insert into admins (email, name, password_hash, role) values (${email}, ${str(fd, "name", 60)}, ${hashPassword(pw)}, ${str(fd, "role") === "owner" ? "owner" : "staff"}) on conflict (email) do nothing returning id`;
  if (!a) return err("used");
  await log(me.id, "staff.add", email); return go("/admin/settings");
}
export async function removeStaff(fd: FormData) {
  const me = await requireAdmin("owner"), id = int(fd, "id", 0, 2e9);
  if (id !== me.id) { const [a] = await sql`delete from admins where id = ${id} returning email`; if (a) await log(me.id, "staff.remove", a.email); }
  go("/admin/settings");
}
