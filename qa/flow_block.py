"""Flow: blocking a member hides their messages, including quotes of them in replies.
Needs the preview server on 127.0.0.1:4173. Exits 1 on any failed assertion."""
from playwright.sync_api import sync_playwright

ANANYA_TEXT = "Hi everyone! I saw we all picked film"
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(viewport={"width": 390, "height": 844}).new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:4173/", wait_until="networkidle")
    pg.evaluate("() => localStorage.setItem('stc-demo-v1', JSON.stringify({signedIn: true, onboarded: true}))")
    pg.goto("http://127.0.0.1:4173/circle/circle-demo-1", wait_until="networkidle")
    pg.wait_for_timeout(12000)
    assert ANANYA_TEXT in pg.evaluate("() => document.body.innerText"), "precondition: Ananya's message not in chat"
    blocked = False
    for i in range(pg.get_by_role("button", name="Message options").count()):
        pg.get_by_role("button", name="Message options").nth(i).click()
        pg.wait_for_timeout(300)
        if pg.get_by_role("button", name="Block this person").count():
            pg.get_by_role("button", name="Block this person").click()
            blocked = True
            break
        pg.keyboard.press("Escape")
        pg.wait_for_timeout(200)
    assert blocked, "no message offered a block option"
    pg.wait_for_timeout(800)
    stored = pg.evaluate("() => JSON.parse(localStorage.getItem('stc-demo-v1') || '{}').blockedIds || []")
    assert "ananya" in stored, f"block not stored: {stored}"
    assert ANANYA_TEXT not in pg.evaluate("() => document.body.innerText"), "blocked text still visible (message or quote)"
    assert not errs, f"page errors: {errs}"
    b.close()
print("PASS: blocked member's text hidden, including quotes")
