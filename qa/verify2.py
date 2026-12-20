from playwright.sync_api import sync_playwright
BASE="http://127.0.0.1:4173"; OUT="/home/user/st-circles/qa/shots"
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width":1440,"height":900}); pg = ctx.new_page()
    errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE+"/login", wait_until="networkidle")
    pg.get_by_role("button", name="Ananya").click(); pg.wait_for_timeout(800)
    pg.goto(BASE+"/settings", wait_until="networkidle"); pg.wait_for_timeout(900)
    sw = pg.get_by_role("switch", name="Share interests")
    knob = sw.locator("span.absolute").first
    print("on  -> aria-checked", sw.get_attribute("aria-checked"), "knob x", round(knob.bounding_box()["x"],1), "switch x", round(sw.bounding_box()["x"],1))
    sw.click(); pg.wait_for_timeout(700)
    print("off -> aria-checked", sw.get_attribute("aria-checked"), "knob x", round(knob.bounding_box()["x"],1), "switch x", round(sw.bounding_box()["x"],1))
    sw.locator("xpath=..").screenshot(path=f"{OUT}/fix-toggle-off.png")
    pg.goto(BASE+"/circle/circle-demo-1", wait_until="networkidle"); pg.wait_for_timeout(1500)
    h = pg.get_by_role("heading", name="Members")
    card = h.locator("xpath=ancestor::div[contains(@class,'rounded-card')][1]")
    card.scroll_into_view_if_needed(); pg.wait_for_timeout(400)
    card.screenshot(path=f"{OUT}/fix-members-panel.png")
    b.close(); print("page errors:", errs)
