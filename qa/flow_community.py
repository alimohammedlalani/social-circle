"""Flow: community creation is real: visible at once, shows its description, survives reload.
Needs the preview server on 127.0.0.1:4173. Exits 1 on any failed assertion."""
from playwright.sync_api import sync_playwright

NAME, DESC = "Tamil Film Club", "Weekly screenings and talk."
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport={"width": 1440, "height": 900}).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:4173/", wait_until="networkidle")
    pg.evaluate("() => localStorage.setItem('stc-demo-v1', JSON.stringify({signedIn: true, onboarded: true}))")
    pg.goto("http://127.0.0.1:4173/communities", wait_until="networkidle")
    pg.wait_for_timeout(500)
    pg.get_by_role("button", name="Create community").click()
    pg.get_by_label("Name").fill(NAME)
    pg.get_by_label("What is it about?").fill(DESC)
    pg.get_by_role("button", name="Create", exact=True).click()
    pg.wait_for_timeout(1200)
    assert NAME in pg.evaluate("() => document.body.innerText"), "new community not shown after create"
    pg.reload(wait_until="networkidle")
    pg.wait_for_timeout(3000)
    pg.get_by_role("tab", name="Joined").click()
    pg.wait_for_timeout(500)
    text = pg.evaluate("() => document.body.innerText")
    assert NAME in text, "community lost after reload"
    assert DESC in text, "description not shown"
    assert not errs, f"page errors: {errs}"
    b.close()
print("PASS: community creation persists with description")
