// Words of the public site that the owner does not need to edit (buttons, form labels, errors). Longer texts live in the database.
export const LANGS = ["sq", "en", "de"] as const;
export type Lang = (typeof LANGS)[number];
export const isLang = (x: string): x is Lang => (LANGS as readonly string[]).includes(x);

const W = {
  skip: ["Kalo te përmbajtja", "Skip to content", "Zum Inhalt"],
  menu: ["Menyja", "Menu", "Menü"],
  language: ["Gjuha", "Language", "Sprache"],
  nav_contact: ["Kontakti", "Contact", "Kontakt"],
  staff: ["Hyrja për stafin", "Staff login", "Personal-Login"],
  privacy: ["Privatësia", "Privacy", "Datenschutz"],
  demo_bar: ["Ky është version demo: rezervimet nuk janë reale.", "This is a demo version: bookings are not real.", "Dies ist eine Demoversion: Buchungen sind nicht echt."],
  name: ["Emri dhe mbiemri", "Full name", "Vor- und Nachname"],
  phone: ["Telefoni ose WhatsApp", "Phone or WhatsApp", "Telefon oder WhatsApp"],
  email: ["Email", "Email", "E-Mail"],
  optional: ["(opsionale)", "(optional)", "(optional)"],
  notes: ["Shënime", "Notes", "Anmerkungen"],
  send: ["Dërgo rezervimin", "Send booking", "Buchung absenden"],
  sending: ["Po dërgohet…", "Sending…", "Wird gesendet…"],
  less: ["Më pak", "Less", "Weniger"],
  more: ["Më shumë", "More", "Mehr"],
  your_booking: ["Rezervimi juaj", "Your booking", "Ihre Buchung"],
  code: ["Kodi i rezervimit tuaj", "Your booking code", "Ihr Buchungscode"],
  wa_us: ["Na shkruani në WhatsApp", "Message us on WhatsApp", "Auf WhatsApp schreiben"],
  ics: ["Shto në kalendar", "Add to calendar", "In den Kalender"],
  cancel: ["Anulo rezervimin", "Cancel booking", "Buchung stornieren"],
  cancel_yes: ["Po, anuloje", "Yes, cancel it", "Ja, stornieren"],
  status: ["Gjendja", "Status", "Status"],
  find_title: ["Gjeni rezervimin tuaj", "Find your booking", "Ihre Buchung finden"],
  find_sub: ["Shkruani kodin dhe telefonin me të cilin keni rezervuar.", "Enter the code and the phone number you booked with.", "Geben Sie den Code und die Telefonnummer der Buchung ein."],
  find: ["Gjeje", "Find it", "Finden"],
  not_found: ["Nuk gjetëm rezervim me këtë kod dhe telefon.", "We found no booking with this code and phone number.", "Keine Buchung mit diesem Code und dieser Nummer gefunden."],
  err_form: ["Kontrolloni fushat e shënuara.", "Check the marked fields.", "Prüfen Sie die markierten Felder."],
  err_name: ["Shkruani emrin dhe mbiemrin.", "Enter your full name.", "Geben Sie Vor- und Nachnamen ein."],
  err_phone: ["Shkruani një numër telefoni të saktë.", "Enter a valid phone number.", "Geben Sie eine gültige Telefonnummer ein."],
  err_email: ["Ky email nuk duket i saktë.", "This email doesn't look right.", "Diese E-Mail sieht nicht richtig aus."],
  err_many: ["Shumë kërkesa njëra pas tjetrës. Provoni më vonë ose na telefononi.", "Too many requests in a row. Try again later or call us.", "Zu viele Anfragen hintereinander. Versuchen Sie es später oder rufen Sie an."],
  every_day: ["Çdo ditë", "Every day", "Täglich"],
  map: ["Shiko në hartë", "View on map", "Auf der Karte"],
  back_home: ["Kthehu te fillimi", "Back to start", "Zur Startseite"],
  err_title: ["Diçka nuk shkoi", "Something went wrong", "Etwas ist schiefgelaufen"],
  err_sub: ["Provoni përsëri pas pak.", "Please try again in a moment.", "Bitte versuchen Sie es gleich noch einmal."],
  retry: ["Provo përsëri", "Try again", "Erneut versuchen"],
  nav_menu: ["Menuja", "Menu", "Karte"], nav_about: ["Rreth nesh", "About", "Über uns"], nav_visit: ["Na gjeni", "Find us", "Anfahrt"], nav_book: ["Rezervo", "Book", "Reservieren"], nav_cta: ["Rezervo tavolinë", "Book a table", "Tisch reservieren"], nav_manage: ["Rezervimi im", "My booking", "Meine Reservierung"],
  see_menu: ["Shiko menunë", "See the menu", "Zur Karte"], full_menu: ["Menuja e plotë", "Full menu", "Ganze Karte"],
  open_now: ["Hapur tani", "Open now", "Jetzt geöffnet"], until: ["deri në {t}", "until {t}", "bis {t}"], closed_now: ["Mbyllur tani", "Closed now", "Jetzt geschlossen"], opens: ["hapet {d} në {t}", "opens {d} at {t}", "öffnet {d} um {t}"], closed: ["Mbyllur", "Closed", "Geschlossen"],
  today: ["Sot", "Today", "Heute"], tomorrow: ["Nesër", "Tomorrow", "Morgen"], hours: ["Orari", "Opening hours", "Öffnungszeiten"], address: ["Adresa", "Address", "Adresse"], contact: ["Kontakti", "Contact", "Kontakt"],
  veg: ["Vegjetariane", "Vegetarian", "Vegetarisch"], veg_only: ["Vetëm vegjetariane", "Vegetarian only", "Nur vegetarisch"], sold_out: ["Mbaroi për sot", "Sold out today", "Heute ausverkauft"], contains: ["Përmban", "Contains", "Enthält"], menu_cats: ["Kategoritë", "Categories", "Kategorien"],
  a_gluten: ["gluten", "gluten", "Gluten"], a_milk: ["qumësht", "milk", "Milch"], a_egg: ["vezë", "egg", "Ei"], a_nuts: ["arra", "nuts", "Nüsse"], a_fish: ["peshk", "fish", "Fisch"], a_shellfish: ["fruta deti", "shellfish", "Meeresfrüchte"], a_soy: ["sojë", "soy", "Soja"], a_sesame: ["susam", "sesame", "Sesam"], a_celery: ["selino", "celery", "Sellerie"], a_mustard: ["mustardë", "mustard", "Senf"], a_sulphites: ["sulfite", "sulphites", "Sulfite"],
  q_party: ["Sa veta?", "How many people?", "Wie viele Personen?"], q_day: ["Cilën ditë?", "Which day?", "Welcher Tag?"], q_time: ["Në çfarë ore?", "What time?", "Um wie viel Uhr?"], q_area: ["Ku dëshironi të uleni?", "Where would you like to sit?", "Wo möchten Sie sitzen?"], q_you: ["Të dhënat tuaja", "Your details", "Ihre Daten"],
  area_any: ["Kudo", "Anywhere", "Egal"], area_hall: ["Sallë", "Dining room", "Saal"], area_bar: ["Te bari", "By the bar", "An der Bar"], area_terrace: ["Terasë", "Terrace", "Terrasse"],
  person: ["1 person", "1 person", "1 Person"], people: ["{n} veta", "{n} people", "{n} Personen"], lunch: ["Dreka", "Lunch", "Mittag"], dinner: ["Darka", "Dinner", "Abend"], full: ["plot", "full", "voll"], last: ["e fundit", "last one", "letzter"], free: ["e lirë", "free", "frei"],
  day_full: ["Plot për {p} këtë ditë. Provoni një ditë tjetër.", "Full for {p} on this day. Try another day.", "An diesem Tag voll für {p}. Versuchen Sie einen anderen Tag."], day_closed: ["Këtë ditë jemi mbyllur.", "We’re closed on this day.", "An diesem Tag haben wir geschlossen."], loading: ["Po shohim tavolinat…", "Checking tables…", "Tische werden geprüft…"],
  occasion: ["Rasti", "Occasion", "Anlass"], occ_: ["Asnjë", "None", "Keiner"], occ_birthday: ["Ditëlindje", "Birthday", "Geburtstag"], occ_anniversary: ["Përvjetor", "Anniversary", "Jahrestag"], occ_business: ["Darkë pune", "Business dinner", "Geschäftsessen"], occ_date: ["Takim romantik", "Date night", "Romantisches Essen"],
  notes_ph: ["P.sh. alergji nga arrat, karrige për fëmijë…", "E.g. nut allergy, a high chair…", "Z. B. Nussallergie, Kinderstuhl…"], email_hint: ["Për ta marrë konfirmimin me shkrim", "To get the confirmation in writing", "Für die schriftliche Bestätigung"], ask: ["Alergji ose kërkesa", "Allergies or requests", "Allergien oder Wünsche"],
  confirm: ["Konfirmo rezervimin", "Confirm booking", "Reservierung bestätigen"], n_free: ["Pa pagesë paraprake, pa kartë krediti", "No prepayment, no credit card", "Keine Anzahlung, keine Kreditkarte"], n_hold: ["Tavolina ju pret {n} minuta pas orës", "Your table waits {n} minutes past the time", "Ihr Tisch wartet {n} Minuten"], n_cancel: ["Anuloni falas në çdo kohë", "Cancel for free at any time", "Jederzeit kostenlos stornieren"],
  t_party: ["Persona", "Guests", "Personen"], t_day: ["Data", "Date", "Datum"], t_time: ["Ora", "Time", "Uhrzeit"], t_area: ["Vendi", "Seating", "Bereich"], all_times: ["Të gjitha ditët dhe oraret", "All days and times", "Alle Tage und Zeiten"], pick_time: ["Zgjidhni orën", "Pick a time", "Uhrzeit wählen"],
  done_title: ["Tavolina është e juaja.", "The table is yours.", "Der Tisch gehört Ihnen."], done_sub: ["Shihemi së shpejti. Zjarri është ndezur.", "See you soon. The fire is lit.", "Bis bald. Das Feuer brennt."], keep_link: ["Ruajeni këtë faqe: me këtë link e shihni ose e anuloni rezervimin.", "Keep this page: with this link you can view or cancel your booking.", "Speichern Sie diese Seite: Mit diesem Link können Sie Ihre Reservierung ansehen oder stornieren."],
  wa_msg: ["Përshëndetje! Rezervimi im te Prush: {ref}, {d}, {p}.", "Hello! My booking at Prush: {ref}, {d}, {p}.", "Hallo! Meine Reservierung bei Prush: {ref}, {d}, {p}."], cancel_sure: ["Tavolina lirohet menjëherë për të tjerët.", "The table is released for others straight away.", "Der Tisch wird sofort für andere freigegeben."], cancel_late: ["Ky rezervim nuk mund të anulohet më online. Na telefononi.", "This booking can no longer be cancelled online. Please call us.", "Diese Reservierung kann online nicht mehr storniert werden. Bitte rufen Sie an."],
  st_confirmed: ["Konfirmuar", "Confirmed", "Bestätigt"], st_seated: ["Jeni te Prush", "You’re at Prush", "Sie sind bei Prush"], st_done: ["Faleminderit për vizitën", "Thank you for coming", "Danke für Ihren Besuch"], st_cancelled: ["Anuluar", "Cancelled", "Storniert"], st_no_show: ["Nuk erdhët", "Missed", "Nicht erschienen"],
  err_time: ["Zgjidhni një orë.", "Pick a time.", "Wählen Sie eine Uhrzeit."], err_gone: ["Kjo orë sapo u mbush. Zgjidhni një orë tjetër.", "This time just filled up. Please pick another.", "Diese Uhrzeit ist gerade voll geworden. Bitte wählen Sie eine andere."], err_soon: ["Kjo orë është shumë afër. Na telefononi.", "That is too soon to book online. Please call us.", "Das ist zu kurzfristig. Bitte rufen Sie uns an."],
  order: ["Rezervim tjetër", "New booking", "Neue Reservierung"], guests_tables: ["tavolina të lira", "free tables", "freie Tische"],
} as const;
export type Key = keyof typeof W;
export function t(lang: Lang, k: Key, v: Record<string, string | number> = {}) {
  let s: string = W[k][LANGS.indexOf(lang)];
  for (const [a, b] of Object.entries(v)) s = s.replace(`{${a}}`, String(b));
  return s;
}
export const nPeople = (lang: Lang, n: number) => (n === 1 ? t(lang, "person") : t(lang, "people", { n }));
export function money(lang: string, n: number) {
  const s = n % 1 ? n.toFixed(2) : String(n);
  return lang === "en" ? "€" + s : s.replace(".", ",") + " €";
}
