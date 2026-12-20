"""Flow: Lenis is off on the Circle room after an in-app transition from the reveal screen.
Needs the preview server on 127.0.0.1:4173. Exits 1 on any failed assertion."""
from playwright.sync_api import sync_playwright

def html_class(pg):
    return pg.evaluate("() => document.documentElement.className")

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844})
    pg = ctx.new_page()
    pg.goto("http://127.0.0.1:4173/login", wait_until="networkidle")
    pg.get_by_label("College email").fill("riya@college.edu")
    pg.get_by_role("button", name="Send magic link").click()
    pg.get_by_role("button", name="Open link (demo)").click()
    pg.wait_for_url("**/onboarding")
    pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('stc-demo-v1') || '{}'); s.signedIn = true; s.onboarded = true; localStorage.setItem('stc-demo-v1', JSON.stringify(s)); }")
    pg.goto("http://127.0.0.1:4173/join", wait_until="networkidle")
    pg.wait_for_timeout(800)
    assert "lenis" in html_class(pg), "precondition: Lenis should be on the join page"
    pg.get_by_role("button", name="Continue to my Circle").click()
    pg.wait_for_url("**/circle/reveal")
    pg.wait_for_timeout(7500)
    pg.get_by_role("button", name="Enter your Circle").click()
    pg.wait_for_url("**/circle/circle-demo-1")
    pg.wait_for_timeout(9000)
    assert "lenis" not in html_class(pg), f"Lenis still active on room: '{html_class(pg)}'"
    b.close()
print("PASS: Lenis disabled on chat route")
