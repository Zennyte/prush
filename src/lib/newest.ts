import "server-only";
import { sql } from "./db";
import { fmtDateTime } from "./time";
export async function newest() {
  const [[u], [last]] = await Promise.all([sql<{ n: number }[]>`select count(*)::int n from bookings where not seen`, sql<{ id: string; ref: string; name: string; party: number; start_at: string }[]>`select id, ref, name, party, start_at from bookings where source = 'web' order by created_at desc limit 1`]);
  return { n: u.n, latest: last ? { id: last.id, ref: last.ref, name: last.name, info: `${last.party} veta, ${fmtDateTime(new Date(last.start_at), "sq")}` } : null };
}
