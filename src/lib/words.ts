// The owner's panel is in Albanian and English; words are written next to where they are used: _("Ruaj", "Save")
export type ALang = "sq" | "en";
export const tr = (l: ALang) => (sq: string, en: string) => (l === "en" ? en : sq);
export const STATUS: Record<string, [string, string]> = { confirmed: ["Konfirmuar", "Confirmed"], seated: ["Në tavolinë", "Seated"], done: ["Mbaroi", "Finished"], cancelled: ["Anuluar", "Cancelled"], no_show: ["Nuk erdhi", "No-show"] };
export const ERR: Record<string, [string, string]> = {
  taken: ["Nuk ka tavolinë të lirë për këtë orë.", "No free table at this time."], bad: ["Kontrolloni fushat e shënuara.", "Check the fields."], email: ["Ky email nuk është i saktë.", "This email is not valid."], used: ["Ky email përdoret tashmë.", "This email is already used."],
  short: ["Fjalëkalimi duhet të ketë së paku 10 shkronja.", "The password needs at least 10 characters."], login: ["Email ose fjalëkalim i gabuar.", "Wrong email or password."], many: ["Shumë tentime. Provoni pas 15 minutash.", "Too many attempts. Try again in 15 minutes."], code: ["Kodi i instalimit nuk është i saktë.", "The setup code is not right."],
  old: ["Kjo lidhje ka skaduar. Kërkoni një të re.", "This link has expired. Ask for a new one."], name: ["Shkruani emrin.", "Enter the name."], photo: ["Fotoja nuk u ruajt: duhet JPG, PNG ose WebP nën 2 MB.", "The photo was not saved: it must be JPG, PNG or WebP under 2 MB."],
  pw: ["Fjalëkalimi i tanishëm nuk është i saktë.", "The current password is not right."], notempty: ["Kategoria ka ende pjata. Zhvendosini ose fshijini së pari.", "This category still has dishes. Move or delete them first."], tableused: ["Kjo tavolinë ka rezervime, prandaj u fsheh dhe nuk u fshi.", "This table has bookings, so it was hidden, not deleted."],
  samename: ["Ka tashmë një tavolinë me këtë emër.", "There is already a table with this name."], hours: ["Kontrolloni oraret: mbyllja duhet të jetë pas hapjes.", "Check the hours: closing must be after opening."], hasbookings: ["Dita u mbyll, por ka rezervime. Njoftoni klientët më poshtë.", "The day is closed, but it has bookings. Tell the guests below."],
};
export const AREA: Record<"hall" | "bar" | "terrace", [string, string]> = { hall: ["Sallë", "Dining room"], bar: ["Bar", "Bar"], terrace: ["Terasë", "Terrace"] };
