import { getAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { kosovoTime } from "@/lib/time";
/** Which tables are taken at that moment, for the booking form in the panel. */
export async function GET(req: Request) {
  if (!(await getAdmin())) return new Response(null, { status: 401 });
  const q = new URL(req.url).searchParams, a = kosovoTime(q.get("day") || "", q.get("time") || ""), stay = Math.min(720, Math.max(15, Number(q.get("stay")) || 120)), x = q.get("except") || "";
  if (!a) return Response.json({ busy: [] });
  const rows = await sql<{ table_id: number }[]>`select distinct table_id from booking_tables where active and booking_id::text <> ${x} and period && tstzrange(${a.toISOString()}::timestamptz, ${new Date(+a + stay * 60000).toISOString()}::timestamptz, '[)')`;
  return Response.json({ busy: rows.map((r) => r.table_id) }, { headers: { "cache-control": "no-store" } });
}
