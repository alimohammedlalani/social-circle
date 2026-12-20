"""Flow: onboarding multi-select rules and live OpenStreetMap college search.
Needs the preview server on 127.0.0.1:4173 and network access to nominatim.openstreetmap.org.
Exits 1 on any failed assertion."""
import sys
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:4173"
W = int(sys.argv[1]) if len(sys.argv) > 1 else 390
H = int(sys.argv[2]) if len(sys.argv) > 2 else 844
TAG = sys.argv[3] if len(sys.argv) > 3 else "m"

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": W, "height": H})
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(BASE + "/", wait_until="networkidle")
    pg.evaluate("() => localStorage.setItem('stc-demo-v1', JSON.stringify({signedIn: true, onboarded: false}))")
    pg.goto(BASE + "/onboarding", wait_until="networkidle")
    pg.get_by_role("button", name="Begin").click()
    pg.wait_for_timeout(700)

    # Interests: "pick any 3" stops at three.
    for name in ["film photography", "startups", "chess", "poetry"]:
        pg.get_by_role("button", name=name, exact=True).click(force=True)
        pg.wait_for_timeout(150)
    picked = pg.evaluate("() => JSON.parse(localStorage.getItem('stc-demo-v1')).picks?.interests || []")
    assert len(picked) == 3, f"expected 3 interests, got {picked}"
    pg.screenshot(path=f"/home/user/st-circles/qa/shots/onb-{TAG}-interests.png", full_page=True)
    pg.get_by_role("button", name="Next").click()
    pg.wait_for_timeout(700)

    # College: live search.
    box = pg.get_by_role("combobox")
    box.click()
    box.fill("Vijayawada college")
    pg.wait_for_selector('[role="option"][data-kind="osm"]', timeout=15000)
    opts = pg.get_by_role("option")
    real = pg.locator('[role="option"][data-kind="osm"]')
    assert real.count() > 0, "no OpenStreetMap college suggestions returned"
    for i in range(real.count()):
        assert "road" not in real.nth(i).inner_text().lower(), "street leaked into college results"
    pg.screenshot(path=f"/home/user/st-circles/qa/shots/onb-{TAG}-college.png", full_page=False)
    lines = [l.strip() for l in real.first.inner_text().splitlines() if l.strip() and l.strip() not in ("🎓", "＋")]
    first = lines[0]
    real.first.click()
    pg.wait_for_timeout(500)
    college = pg.evaluate("() => JSON.parse(localStorage.getItem('stc-demo-v1')).picks?.college || ''")
    assert college and first in college, f"college not stored: {college!r}"
    pg.get_by_role("button", name="Next").click()
    pg.wait_for_timeout(700)

    # Goal, availability, language (multi).
    pg.get_by_role("button", name="Friends", exact=True).click()
    pg.get_by_role("button", name="Next").click(); pg.wait_for_timeout(600)
    pg.get_by_role("button", name="Sat evening", exact=True).click()
    pg.get_by_role("button", name="Next").click(); pg.wait_for_timeout(600)
    pg.get_by_role("button", name="English", exact=True).click()
    pg.get_by_role("button", name="Telugu", exact=True).click()
    langs = pg.evaluate("() => JSON.parse(localStorage.getItem('stc-demo-v1')).picks?.language || []")
    assert langs == ["English", "Telugu"], f"multi-select language failed: {langs}"
    pg.screenshot(path=f"/home/user/st-circles/qa/shots/onb-{TAG}-language.png", full_page=True)

    assert not errs, f"page errors: {errs}"
    b.close()
print(f"PASS onboarding {TAG} {W}x{H}")
