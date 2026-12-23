import { availability } from "@/lib/tables";
import { AREAS, getSettings, type Area } from "@/lib/data";
import { kosovoDay } from "@/lib/time";
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, { booking } = await getSettings(), party = Math.min(booking.maxParty, Math.max(1, Math.trunc(Number(q.get("party"))) || 2));
  const day = /^20\d{2}-\d{2}-\d{2}$/.test(q.get("day") || "") ? q.get("day")! : "", area = (AREAS.includes(q.get("area") as Area) ? q.get("area") : "") as Area | "";
  return Response.json(await availability(party, day || kosovoDay() + "?", area), { headers: { "cache-control": "no-store" } });
}
