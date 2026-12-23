"""End-to-end test in a real browser. LOCAL ONLY: it creates and changes bookings.
Needs: `npm run db:local`, `npm run build`, and the site on port 3200 with SETUP_CODE=local-setup-code.
FAKE=<folder> points to the log of the fake mail/WhatsApp server (see README)."""
import asyncio, json, os, re, secrets, sys, urllib.request, urllib.error
from datetime import date, timedelta
from playwright.async_api import async_playwright, expect
BASE = os.environ.get("BASE", "http://localhost:3200"); FAKE = os.environ.get("FAKE", "/tmp/fake"); SHOTS = os.environ.get("SHOTS", "/tmp/shots")
assert "localhost" in BASE, "local only"
os.makedirs(SHOTS, exist_ok=True)
PW, PW2 = secrets.token_urlsafe(14), secrets.token_urlsafe(14)
D = next(d for d in (date.today() + timedelta(days=i) for i in range(6, 20)) if d.weekday() != 0); DAY = D.isoformat()     # a day the restaurant is open (Mondays closed)
MON = next(d for d in (date.today() + timedelta(days=i) for i in range(2, 12)) if d.weekday() == 0).isoformat()
res = []
def ok(name, cond, extra=""):
    res.append(bool(cond)); print(("PASS  " if cond else "FAIL  ") + name + (f"   [{extra}]" if extra and not cond else ""), flush=True)
msgs = lambda: [json.loads(x) for x in open(FAKE + "/log.jsonl")]
async def until(f, n=40):
    for _ in range(n):
        if f(): return True
        await asyncio.sleep(.25)
    return False
def cron(key="c"):
    try: return urllib.request.urlopen(urllib.request.Request(BASE + "/api/cron", headers={"authorization": "Bearer " + key})).status
    except urllib.error.HTTPError as e: return e.code

async def guest(p, name="Arta Test", phone="+383 49 111 222", email="arta@example.com"):
    await p.fill("[name=name]", name); await p.fill("[name=phone]", phone); await p.fill("[name=email]", email)
full4 = lambda s: max(s.values())
async def slots(party, day=DAY, area=""): return {x["t"]: x["left"] for x in json.load(urllib.request.urlopen(f"{BASE}/api/slots?party={party}&day={day}&area={area}"))["slots"]}

async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(); errs = []
        async def page(**k):
            c = await br.new_context(viewport=k.get("v", {"width": 1440, "height": 900}))
            p = await c.new_page(); p.on("pageerror", lambda e: errs.append(str(e))); p.on("console", lambda m: errs.append(m.text) if m.type == "error" and "401" not in m.text else None); return p
        # ---- owner account
        o = await page()
        await o.goto(BASE + "/admin"); ok("panel without an owner goes to setup", "/admin/setup" in o.url)
        async def setup(code):
            await o.fill("[name=code]", code); await o.fill("[name=name]", "Pronari"); await o.fill("[name=email]", "owner@example.com"); await o.fill("[name=password]", PW); await o.click("button:has-text('Krijo')")
        await setup("guess"); await expect(o.get_by_role("alert").first).to_contain_text("Kodi"); ok("a stranger without the setup code can't become owner", True)
        await setup("local-setup-code"); await o.wait_for_url("**/admin/settings**"); ok("owner account created", True)
        await o.fill("[name=whatsapp][placeholder]", "+383 49 999 888"); await o.locator("form:has([name=dailySummary]) button").click(); await o.wait_for_url("**saved=1"); await asyncio.sleep(1); ok("saved WhatsApp number stays visible", await o.input_value("[name=whatsapp][placeholder]") == "+383 49 999 888")
        await o.get_by_role("button", name="Dërgo email prove").click(); await expect(o.get_by_text("U dërgua te owner@example.com.")).to_be_visible(); ok("test email button", msgs()[-1]["ch"] == "email")
        await o.get_by_role("button", name="Dërgo WhatsApp prove").click(); await expect(o.get_by_text("U dërgua te +383 49 999 888.")).to_be_visible(); ok("test WhatsApp button", msgs()[-1]["body"]["to"] == "38349999888")


        # ---- a guest books
        p = await page(); await p.goto(BASE + "/en"); ok("home offers free times straight away", await p.locator("#tonight a.slot").count() >= 1)
        await p.locator("#tonight").get_by_role("button", name="+").click(); await expect(p.locator("#tonight output")).to_have_text("3 people"); await expect(p.locator("#tonight a.slot").first).to_have_attribute("href", re.compile("party=3")); ok("party size changes the offered times", True)
        full = await slots(2); ok("times follow opening hours and last seating", list(full)[0] == "12:00" and list(full)[-1] == ("22:30" if D.weekday() in (4, 5) else "21:30"), list(full)); ok("2 people: 13 tables fit (2 to 5 seats)", full["19:30"] == 13, full["19:30"]); ok("8 people: only the big table", (await slots(8))["19:30"] == 1)
        await p.goto(BASE + "/en/book"); await expect(p.locator(f"[data-day='{MON}']")).to_be_disabled(); ok("closed Mondays can't be chosen", True)
        await p.get_by_role("button", name="4 people", exact=True).click(); await p.locator(f"[data-day='{DAY}']").click(); await expect(p.locator(".ticket")).to_contain_text(str(D.day)); await asyncio.sleep(.6)
        ok("no time chosen yet: the button waits", await p.locator("form button.btn-hot").is_disabled())
        await p.locator("[data-time='19:30']").click(); await p.get_by_text("Birthday", exact=True).click(); await p.fill("[name=notes]", "Nut allergy"); await guest(p, phone="12"); await p.fill("[name=phone]", "12"); await p.locator("form button.btn-hot").click(); await expect(p.locator("[aria-invalid=true]")).to_have_count(1); ok("a wrong phone is explained and nothing is lost", await p.input_value("[name=notes]") == "Nut allergy")
        await p.fill("[name=phone]", "+383 49 111 222"); await p.locator("form button.btn-hot").click(); await p.wait_for_url("**/en/booking/**"); link = p.url.replace("&new=1", ""); ref = await p.locator("[data-ref]").inner_text(); body = await p.inner_text("main")
        ok("confirmed at once, with code and details", re.match(r"^\w{5}$", ref) and all(x in body for x in ["19:30", "4 people", "Birthday", "Nut allergy", "Confirmed"])); await p.screenshot(path=SHOTS + "/done.png", full_page=True)
        await until(lambda: len([m for m in msgs() if ref in json.dumps(m)]) >= 3); m = [x for x in msgs() if ref in json.dumps(x)]
        ow = [x for x in m if x.get("to") == "owner@example.com"]; cu = [x for x in m if x.get("to") == "arta@example.com"]; wa = [x for x in m if x["ch"] == "whatsapp"]
        ok("owner gets an email with everything needed", len(ow) == 1 and all(s in ow[0]["text"] for s in ["Arta Test", "+383 49 111 222", "19:30", "4 veta", "Nut allergy", "/admin/bookings/", "wa.me/38349111222"]))
        ok("owner gets a WhatsApp", len(wa) == 1 and len(wa[0]["body"]["template"]["components"][0]["parameters"]) == 6)
        ok("guest gets an email in English with the private link", len(cu) == 1 and "The table is yours" in cu[0]["text"] and link in cu[0]["text"])
        r = await p.request.get(link.replace("?", "/ics?")); t = await r.text(); ok("calendar file", "BEGIN:VEVENT" in t and f"DTSTART:{DAY.replace('-', '')}T183000Z" in t)
        x = await page(); r = await x.goto(link[:-4] + "AAAA"); ok("wrong private link shows nothing", r.status == 404)
        await x.goto(BASE + "/en/manage"); await x.fill("[name=ref]", ref.lower()); await x.fill("[name=phone]", "049 111 222"); await x.locator("main button").click(); await x.wait_for_url("**/en/booking/**"); ok("find a booking with code and phone", ref in await x.inner_text("main"))
        s2 = await slots(4); ok("that table is taken for the whole stay, others stay free", s2["19:30"] == full4(s2) - 1 and s2["17:30"] == full4(s2) and s2["18:00"] == full4(s2) - 1 and s2["21:30"] == full4(s2), s2)

        # ---- never two parties on one table
        ps = [await page() for _ in range(4)]
        for i, z in enumerate(ps): await z.goto(f"{BASE}/de/book?party=8&day={DAY}&time=20:00"); await guest(z, phone=f"+383 44 000 10{i}", email="")
        ok("time chosen on the home page is already filled in; last table is marked", "20:00" in await ps[0].locator(".ticket").inner_text() and await ps[0].locator("[data-time='20:00']").get_by_text("letzter").count() == 1)
        await asyncio.gather(*[z.locator("form button.btn-hot").click() for z in ps]); await asyncio.sleep(3)
        won = sum("/booking/" in z.url for z in ps); lost = [z for z in ps if await z.get_by_text("gerade voll geworden").count() > 0]; ok("4 parties want the last table in the same second: 1 gets it, 3 are told", (won, len(lost)) == (1, 3), (won, len(lost)))
        z = lost[0]; ok("the losers keep what they typed and see fresh times", await z.input_value("[name=name]") == "Arta Test" and await z.locator("[data-time='20:00']").is_disabled() and await z.locator("[data-time='16:30']").is_enabled())
        # someone cheating with the form
        await z.locator("[data-time='16:30']").click(); await z.evaluate("document.querySelector('input[name=time]').value='03:00'"); await z.locator("form button.btn-hot").click(); await expect(z.locator(".err")).to_be_visible(); ok("a time outside opening hours is refused by the server", "/booking/" not in z.url)

        # ---- the owner's day
        await o.goto(f"{BASE}/admin?day={DAY}"); body = await o.inner_text("main"); ok("the day shows bookings, guests and tables", "Arta Test" in body and "Nut allergy" in body and await o.locator(".tl-b").count() == 2)
        await o.screenshot(path=SHOTS + "/day.png", full_page=True); await o.goto(BASE + "/admin/bookings"); await expect(o.locator("main ul li")).to_have_count(2); await o.screenshot(path=SHOTS + "/list.png", full_page=True); await o.fill("[name=q]", "111 222"); await o.get_by_role("button", name="Filtro").click(); await o.wait_for_url("**q=**"); ok("search by part of the phone number", await o.locator("main ul li").count() == 1)
        await o.locator("main ul a").first.click(); await o.wait_for_url(re.compile(r"/admin/bookings/[0-9a-f-]{36}")); bid = o.url.split("/")[-1]; await expect(o.get_by_role("button", name="U ulën në tavolinë")).to_be_visible(); await o.screenshot(path=SHOTS + "/detail.png", full_page=True)
        # move to another time and table, guest is told
        await o.goto(f"{BASE}/admin/bookings/{bid}/edit"); await o.wait_for_timeout(700); await o.fill("[name=time]", "20:00"); await expect(o.locator(".tbl.busy")).to_have_count(1); ok("the form shows which tables are taken", True)
        old = await o.locator(".tbl.on b").inner_text(); await o.locator(".tbl.on").click(); await o.locator(".tbl:not(.busy)", has_text="4 veta").last.click(); await o.wait_for_timeout(300); new = await o.locator(".tbl.on b").inner_text(); await o.screenshot(path=SHOTS + "/edit.png", full_page=True); await o.get_by_role("button", name="Ruaj ndryshimet").click(); await o.wait_for_url("**saved=1"); body = await o.inner_text("main")
        ok("moved to another table and time", new != old and new in body and "20:00" in body, (old, new)); ok("guest told about the change", await until(lambda: any("changed" in x.get("subject", "") for x in msgs())))
        # phone booking for a group on two tables, then someone else can't have them
        await o.goto(f"{BASE}/admin/bookings/new?day={DAY}"); await o.fill("[name=party]", "12"); await o.fill("[name=time]", "13:00"); await o.fill("[name=name]", "Grupi Drita"); six = o.locator(".tbl", has_text="6 veta"); await six.nth(0).click(); await six.nth(1).click(); await expect(o.get_by_text("12 ulëse për 12")).to_be_visible(); await o.get_by_role("button", name="Ruaj rezervimin").click(); await o.wait_for_url(re.compile(r"/admin/bookings/[0-9a-f-]{36}")); ok("group on two tables", "," in await o.locator("dl").first.inner_text())
        ok("those tables are gone from the website", (await slots(6))["13:00"] == 1, await slots(6))
        # walk-in, seated, left
        await o.goto(f"{BASE}/admin/bookings/new?walk=1"); await o.fill("[name=party]", "2"); await o.get_by_role("button", name="Ulini në tavolinë").click(); await o.wait_for_url(re.compile(r"/admin(\?|$)")); await expect(o.get_by_text("Pa rezervim").nth(1)).to_be_visible(); await o.get_by_role("button", name="U larguan").click(); await expect(o.locator("main").get_by_text("Mbaroi", exact=True)).to_be_visible(); ok("walk-in: seated, then left, table free again", True)
        # ---- menu
        await o.goto(BASE + "/admin/menu"); row = o.locator("li", has_text="Oktapod në prush"); await row.get_by_role("button", name="Mbaroi").click(); await expect(row.get_by_role("button", name="Ka prapë")).to_be_visible(); await o.screenshot(path=SHOTS + "/menu.png", full_page=True); await p.goto(BASE + "/en/menu"); ok("sold out shows on the site at once", await p.locator(".dish.off", has_text="Grilled octopus").count() == 1); await row.get_by_role("button", name="Ka prapë").click()
        await o.goto(BASE + "/admin/menu/new"); await o.fill("[name=name_sq]", "Pjata e shefit"); await o.fill("[name=price]", "18,5"); await o.get_by_label("susam").check(); await o.set_input_files("input[type=file][accept]", "public/img/steak.jpg"); await o.wait_for_selector("img[src^=blob]"); await o.screenshot(path=SHOTS + "/dish.png", full_page=True); await o.get_by_role("button", name="Ruaj pjatën").click(); await o.wait_for_url("**/admin/menu?**"); await p.goto(BASE + "/de/menu"); d = p.locator(".dish", has_text="Pjata e shefit"); src = await d.locator("img").get_attribute("src"); r = await p.request.get(BASE + src); ok("new dish with photo, price and allergen is on the site", "18,50 €" in await d.inner_text() and "Sesam" in await d.inner_text() and r.status == 200 and "image/" in r.headers["content-type"])
        o.on("dialog", lambda d: asyncio.ensure_future(d.accept())); await o.locator("li", has_text="Pjata e shefit").get_by_role("link").click(); await o.get_by_role("button", name="Fshi pjatën").click(); await o.wait_for_url("**/admin/menu?**"); await p.reload(); ok("deleted dish is gone", await p.locator(".dish", has_text="Pjata e shefit").count() == 0)
        await o.goto(BASE + "/admin/qr"); ok("QR page for the tables", await o.locator("svg path").count() >= 4 and await o.locator("main svg").count() == 8); await o.screenshot(path=SHOTS + "/qr.png", full_page=True)
        # ---- hours, special day, rules
        await o.goto(BASE + "/admin/room"); await o.screenshot(path=SHOTS + "/room.png", full_page=True); N = next(d for d in (D + timedelta(days=i) for i in range(1, 9)) if d.weekday() != 0).isoformat(); f = o.locator("form:has([name=note])"); await f.locator("[name=day]").fill(N); await f.locator("[name=note]").fill("Festë"); await f.get_by_role("button").click(); await o.wait_for_url("**saved=1"); ok("a holiday closes that day on the site", (await p.request.get(f"{BASE}/api/slots?party=2&day={N}")).ok and next(q for q in json.load(urllib.request.urlopen(f"{BASE}/api/slots?party=2&day={N}"))["days"] if q["d"] == N)["state"] == "closed")
        f = o.locator("form:has([name=note])"); await f.locator("[name=day]").fill(DAY); await f.get_by_role("button").click(); await expect(o.get_by_role("alert").first).to_contain_text("ka rezervime"); ok("closing a day with bookings warns and shows them", "Arta Test" in await o.inner_text("main")); await o.goto(BASE + "/admin/room"); await o.locator("li", has_text="mbyllur").first.get_by_role("button").click(); await o.wait_for_url("**saved=1")
        f = o.locator("form:has([name=hold])"); await f.locator("[name=hold]").fill("20"); await f.get_by_role("button").click(); await asyncio.sleep(1.2); ok("saved rule stays visible", await o.input_value("[name=hold]") == "20"); await p.goto(BASE + "/en"); ok("the site's text follows the rule by itself", "20 minutes" in await p.inner_text(".facts"))
        await o.goto(BASE + "/admin/texts"); await o.locator("[name='hero.title__en']").fill("A *new* headline"); await o.get_by_role("button", name="Ruaj tekstet").click(); await o.wait_for_url("**saved=1"); await p.goto(BASE + "/en"); ok("owner edits the headline, starred word glows", await p.inner_text("h1 em") == "new")

        # ---- notifications survive a broken mail server
        open(FAKE + "/down", "w").close(); n = len(msgs()); z = await page(v={"width": 390, "height": 844}); await z.goto(f"{BASE}/sq/book?party=2&day={DAY}&time=18:30"); await guest(z, "Blerim Down", "+383 45 123 123", "blerim@example.com"); await z.locator("form button.btn-hot").click(); await z.wait_for_url("**/sq/booking/**"); lref = await z.locator("[data-ref]").inner_text(); blink = z.url.replace("&new=1", ""); ok("mail server down: the booking still works, on a phone", True); await asyncio.sleep(2)
        await o.goto(BASE + "/admin/messages"); ok("the panel shows the messages are waiting", await o.locator("li", has_text=lref).count() == 3 and len(msgs()) == n)
        os.remove(FAKE + "/down"); await o.get_by_role("button", name="Dërgo tani çka pret").click(); ok("when it is back, all are delivered once", await until(lambda: len([m for m in msgs() if lref in json.dumps(m)]) == 3))
        # ---- guest cancels
        bf = (await slots(2))["18:30"]; await z.goto(blink); await z.locator("details.cancel summary").click(); await z.get_by_role("button", name="Po, anuloje").click(); await expect(z.locator(".status")).to_have_text("Anuluar"); ok("guest cancels; owner is told", await until(lambda: any("anuloi" in x.get("subject", "") for x in msgs()))); ok("the table is free again", (await slots(2))["18:30"] == bf + 1)
        # ---- cron
        await o.goto(f"{BASE}/admin/bookings/new"); await o.fill("[name=time]", "23:50"); await o.fill("[name=name]", "Sonte Vonë"); await o.get_by_role("button", name="Ruaj rezervimin").click(); await o.wait_for_url(re.compile(r"/admin/bookings/[0-9a-f-]{36}"))
        ok("daily job refuses a wrong key", cron("no") == 401); ok("daily job runs", cron() == 200); d = lambda: len([m for m in msgs() if "Lista e sotme" in m.get("text", "")]); a1 = d(); cron(); ok("daily list is sent once, not twice", a1 == 1 and d() == 1, (a1, d()))

        # ---- access
        s = await page()
        for u in ["/admin", "/admin/bookings", f"/admin/bookings/{bid}", f"/admin/bookings/{bid}/edit", "/admin/customers", "/admin/menu", "/admin/room", "/admin/messages", "/admin/qr", "/admin/settings"]: await s.goto(BASE + u); assert "/admin/login" in s.url, u
        ok("every panel page needs a login", (await s.request.get(BASE + "/admin/export")).status == 403 and (await s.request.get(BASE + "/admin/api/new")).status == 401 and (await s.request.get(BASE + "/admin/api/tables")).status == 401)
        await o.goto(BASE + "/admin/settings"); await o.get_by_text("+ Shto person").click(); sf = o.locator("form:has([name=role])"); await sf.locator("[name=name]").fill("Stafi"); await sf.locator("[name=email]").fill("staff@example.com"); await sf.locator("[name=password]").fill(PW2); await sf.get_by_role("button").click(); await o.wait_for_url("**saved=1")
        await s.goto(BASE + "/admin/login"); await s.fill("[name=email]", "staff@example.com"); await s.fill("[name=password]", PW2); await s.click("button:has-text('Hyr')"); await s.wait_for_url(BASE + "/admin"); 
        for u in ["/admin/room", "/admin/menu/1", "/admin/texts"]: await s.goto(BASE + u); assert s.url == BASE + "/admin", u
        ok("staff can't change dishes, tables, texts or open the export", (await s.request.get(BASE + "/admin/export")).status == 403)
        r = await o.request.get(BASE + "/admin/export"); ok("export opens in Excel with all bookings", ref in await r.text() and "'+383" in await r.text())
        # password reset signs out old sessions
        n = len(msgs()); await x.goto(BASE + "/admin/forgot"); await x.fill("[name=email]", "staff@example.com"); await x.click("button"); await until(lambda: len(msgs()) > n); url = re.search(r"http\S+/admin/reset\?t=\S+", msgs()[-1]["text"])[0]; await x.goto(url); await x.fill("[name=password]", PW); await x.click("button"); await x.wait_for_url(BASE + "/admin"); await s.goto(BASE + "/admin"); ok("password reset by email works and signs out the old device", "/admin/login" in s.url)
        await s.goto(url); await s.fill("[name=password]", PW2); await s.click("button"); await expect(s.get_by_role("alert").first).to_contain_text("skaduar"); ok("a reset link works only once", True)
        # login link by email
        n = len(msgs()); g = await page(v={"width": 390, "height": 844}); await g.goto(BASE + "/sq"); await g.get_by_role("link", name="Hyrja për stafin").click(); await g.wait_for_url("**/admin/login"); await g.screenshot(path=SHOTS + "/login.png")
        await g.fill("[name=password]", "abc"); await g.get_by_role("button", name="Shfaq").click(); ok("password can be shown", await g.get_attribute("[name=password]", "type") == "text")
        await g.get_by_role("link", name="Hyr me lidhje në email").click(); await g.wait_for_url("**/admin/link"); await g.fill("[name=email]", "nobody@example.com"); await g.get_by_role("button").click(); await expect(g.get_by_role("status")).to_be_visible(); await asyncio.sleep(1); ok("unknown email gets the same answer and no link", len(msgs()) == n)
        await g.fill("[name=email]", "owner@example.com"); await g.get_by_role("button").click(); await until(lambda: len(msgs()) > n); lk = re.search(r"http\S+/admin/enter\?t=\S+", msgs()[-1]["text"])[0]; await g.goto(lk); await g.goto(lk); await g.get_by_role("button").click(); await g.wait_for_url(BASE + "/admin"); ok("one tap on the emailed link logs in, without a password", await g.get_by_role("heading", name="Sot").count() == 1)
        await s.goto(lk); await s.get_by_role("button").click(); await expect(s.get_by_role("alert").first).to_contain_text("skaduar"); await s.goto(lk.replace("/enter", "/reset")); await s.fill("[name=password]", PW2); await s.get_by_role("button", name="Ruaj").click(); await expect(s.get_by_role("alert").first).to_contain_text("skaduar"); ok("the link works once and can't change the password", True)
        for _ in range(9): await s.goto(BASE + "/admin/login"); await s.fill("[name=email]", "owner@example.com"); await s.fill("[name=password]", "wrong-password"); await s.click("button:has-text('Hyr')"); await expect(s.get_by_role("alert").first).not_to_be_empty()
        ok("password guessing is stopped", "Shumë tentime" in await s.inner_text("main")); await s.goto(BASE + "/admin/setup"); ok("setup page is closed once an owner exists", "/admin/login" in s.url)
        ok("no browser errors on any page", not [e for e in errs if "404" not in e and "403" not in e], errs[:4])
        await br.close()
    print(f"\n{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
asyncio.run(main())
