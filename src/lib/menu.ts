import "server-only";
import { getMenu, L } from "./data";
import { money, t, type Key, type Lang } from "./i18n";
import type { MCat } from "@/components/MenuBoard";
export const menuFor = async (lang: Lang): Promise<MCat[]> => (await getMenu()).map((c) => ({ id: c.id, name: L(c, "name", lang), items: c.items.map((i) => ({ id: i.id, name: L(i, "name", lang), desc: L(i, "desc", lang), price: money(lang, i.price), veg: i.veg, img: i.image_url, off: !i.available, allergens: i.allergens.split(",").filter(Boolean).map((a) => t(lang, ("a_" + a) as Key)).join(", ") })) }));
export const menuWords = (lang: Lang) => ({ cats: t(lang, "menu_cats"), veg: t(lang, "veg"), vegOnly: t(lang, "veg_only"), soldOut: t(lang, "sold_out"), contains: t(lang, "contains") });
