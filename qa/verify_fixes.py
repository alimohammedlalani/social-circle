from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:4173"
OUT = "/home/user/st-circles/qa/shots"

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 1440, "height": 900})
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))

    # Onboarding step counter, reached through the real flow.
    pg.goto(BASE + "/login", wait_until="networkidle")
    pg.get_by_label("College email").fill("riya@college.edu")
    pg.get_by_role("button", name="Send magic link").click()
    pg.get_by_role("button", name="Open link (demo)").click()
    pg.wait_for_url("**/onboarding")
    pg.get_by_role("button", name="Begin").click()
    pg.wait_for_timeout(700)
    pg.get_by_role("button", name="film photography").click()
    pg.get_by_role("button", name="Next").click()
    pg.wait_for_timeout(900)
    print("step counter (interests -> college):", pg.locator("text=/Step \\d+ of \\d+/").first.inner_text())
    pg.screenshot(path=f"{OUT}/fix-onboarding-step.png")

    # Profile toggle knob: should move from right (on) to left (off) when clicked.
    pg.goto(BASE + "/profile", wait_until="networkidle")
    pg.wait_for_timeout(900)
    sw = pg.get_by_role("switch", name="Share interests")
    knob = sw.locator("span.absolute").first
    print("interests on  -> knob x:", knob.bounding_box()["x"], "switch x:", sw.bounding_box()["x"])
    sw.click()
    pg.wait_for_timeout(600)
    print("interests off -> knob x:", knob.bounding_box()["x"], "switch x:", sw.bounding_box()["x"])
    pg.screenshot(path=f"{OUT}/fix-profile-toggle.png")

    # Room members panel: tags should stay on whole lines.
    pg.goto(BASE + "/circle/circle-demo-1", wait_until="networkidle")
    pg.wait_for_timeout(1500)
    members = pg.get_by_role("heading", name="Members").locator("xpath=ancestor::div[contains(@class,'rounded-card')][1]")
    members.scroll_into_view_if_needed()
    pg.wait_for_timeout(500)
    members.screenshot(path=f"{OUT}/fix-members-panel.png")

    b.close()
    print("page errors:", errs)
