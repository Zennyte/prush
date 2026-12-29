// Runs before every build on Vercel: brings the database up to date. Each file in db/migrations runs once, ever.
// The starting data (db/seed.sql) goes in only the first time, so it never brings back something the owner deleted.
import postgres from "postgres";
import { readFileSync, readdirSync } from "node:fs";
import { dbUrl } from "../src/lib/dburl.mjs";

// NEON_DATABASE_URL is the database in use. While the old Supabase address (DATABASE_URL or POSTGRES_URL) is still there too,
// the first build copies everything from it, once, and stops if the copy is not complete.
const old = process.env.DATABASE_URL || process.env.POSTGRES_URL, name = process.env.NEON_DATABASE_URL ? "NEON_DATABASE_URL" : "POSTGRES_URL";
const raw = process.env.NEON_DATABASE_URL || old;
if (!raw || process.env.VERCEL_ENV === "preview") { console.log("database: skipped (" + (raw ? "preview build" : "no database address yet") + ")"); process.exit(0); }
const stop = (why) => { console.error("\nDATABASE NOT READY: " + why + "\n"); process.exit(1); };
if (/YOUR[-_ ](DATABASE[-_ ]|DB[-_ ])?PASSWORD/i.test(raw)) stop(name + " still contains the placeholder [YOUR-DATABASE-PASSWORD]. Replace all of it with the real database password.");
const read = (x, n) => { let u; try { u = new URL(dbUrl(x)); } catch { stop(n + " is not a database address. Copy it again: in Neon, press Connect and copy the connection string."); } u.search = ""; if (!u.password || /^\*+$/.test(decodeURIComponent(u.password))) stop(n + " has no real password in it. In Neon, press Show password before you copy."); return u; };
const u = read(raw, name);
const open = (u) => postgres(u.toString(), { max: 1, prepare: false, connect_timeout: 15, ssl: ["127.0.0.1", "localhost"].includes(u.hostname) ? false : "require", onnotice: () => {} });
const odd = /\s/.test(decodeURIComponent(u.password)) ? " It contains a space, which is probably a copying mistake." : "";
const sql = open(u);
try {
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(74837)`; // two builds at once take turns
    await tx`create table if not exists _migrations (name text primary key, at timestamptz not null default now())`;
    if (process.env.NEON_DATABASE_URL && old) await copyOld(tx);
    const done = new Set((await tx`select name from _migrations`).map((r) => r.name));
    const files = [...readdirSync("db/migrations").sort().map((f) => "db/migrations/" + f), "db/seed.sql"].filter((f) => !done.has(f));
    for (const f of files) { await tx.unsafe(readFileSync(f, "utf8")); await tx`insert into _migrations (name) values (${f})`; console.log("database: ran " + f); }
    if (!files.length) console.log("database: already up to date");
  });
} catch (e) {
  if (e.code === "28P01") stop("The database refused the password inside " + (e.old ? "the old address (POSTGRES_URL or DATABASE_URL)" : name) + ". Copy the address again and paste all of it." + odd);
  throw e;
} finally { await sql.end({ timeout: 2 }); }

// Everything happens in the one transaction above: either all of it arrives, or the new database stays empty.
async function copyOld(tx) {
  const o = read(old, "The old address"); if (o.hostname === u.hostname && o.pathname === u.pathname) return;
  if ((await tx`select 1 from _migrations limit 1`).length) return;   // the new database is already in use
  const src = open(o);
  try {
    await src.begin("isolation level repeatable read read only", async (from) => {
      for (const x of ["set local timezone = 'UTC'", "set local datestyle = 'ISO, MDY'", "set local bytea_output = 'hex'", "set local extra_float_digits = 1"]) { await from.unsafe(x); await tx.unsafe(x); }
      const done = (await from`select name from public._migrations`).map((r) => r.name), id = tx.unsafe.bind(tx), q = (x) => '"' + x.replaceAll('"', '""') + '"';
      for (const f of readdirSync("db/migrations").sort().map((f) => "db/migrations/" + f).filter((f) => done.includes(f))) await id(readFileSync(f, "utf8"));
      // only this site's own tables, the ones its files have just made; a table goes after the tables it points to
      const tables = (await tx`select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' order by 1`).map((r) => r.relname);
      const refs = await tx`select c.conrelid::regclass::text a, c.confrelid::regclass::text b from pg_constraint c where c.contype = 'f' and c.connamespace = 'public'::regnamespace and c.conrelid <> c.confrelid`;
      const order = []; while (order.length < tables.length) { const next = tables.filter((t) => !order.includes(t) && refs.every((r) => r.a !== t || order.includes(r.b))); if (!next.length) throw new Error("copy: tables point at each other"); order.push(...next); }
      let all = 0;
      for (const t of order) {
        const cols = (await tx`select column_name c from information_schema.columns where table_schema = 'public' and table_name = ${t} and is_generated = 'NEVER' order by ordinal_position`).map((r) => r.c), n = (await from.unsafe(`select count(*)::int n from public.${q(t)}`))[0].n;
        for (let at = 0; at < n; at += 200) {   // as text, so dates, prices and pictures arrive exactly as they are
          const [{ j }] = await from.unsafe(`select json_agg(x)::text j from (select ${cols.map((c) => q(c) + "::text").join(", ")} from public.${q(t)} order by ctid offset ${at} limit 200) x`);
          const kinds = await tx`select a.attname c, format_type(a.atttypid, a.atttypmod) k from pg_attribute a where a.attrelid = ${"public." + q(t)}::regclass and a.attnum > 0`, kind = Object.fromEntries(kinds.map((k) => [k.c, k.k]));
          await id(`insert into public.${q(t)} (${cols.map(q).join(", ")}) overriding system value select ${cols.map((c) => `(e->>${"'" + c.replaceAll("'", "''") + "'"})::${kind[c]}`).join(", ")} from json_array_elements($1::text::json) e`, [j]);
        }
        const got = (await id(`select count(*)::int n, coalesce(md5(string_agg(md5(x::text), '' order by md5(x::text))), '') h from public.${q(t)} x`))[0], was = (await from.unsafe(`select count(*)::int n, coalesce(md5(string_agg(md5(x::text), '' order by md5(x::text))), '') h from (select ${cols.map(q).join(", ")} from public.${q(t)}) x`))[0];
        if (got.n !== was.n) throw new Error(`copy: ${t} has ${got.n} of ${was.n} rows`);
        if (got.h !== was.h) throw new Error(`copy: ${t} is not the same after the copy`);
        all += n; console.log(`database: copied ${t}, ${n}`);
      }
      const seqs = await tx`select s.relname s, t.relname t, a.attname c from pg_class s join pg_depend d on d.objid = s.oid and d.deptype in ('a','i') join pg_class t on t.oid = d.refobjid join pg_attribute a on a.attrelid = t.oid and a.attnum = d.refobjsubid where s.relkind = 'S' and s.relnamespace = 'public'::regnamespace`;
      for (const s of seqs) await id(`select setval('public.${q(s.s)}'::regclass, greatest(coalesce((select max(${q(s.c)}) from public.${q(s.t)}), 0), 1), exists(select 1 from public.${q(s.t)}))`);
      console.log(`database: moved to the new address, ${all} rows, all checked`);
    });
  } catch (e) { if (e.code === "28P01") e.old = true; throw e; } finally { await src.end({ timeout: 2 }); }
}
