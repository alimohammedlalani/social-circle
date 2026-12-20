from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width":1440,"height":900})
    pg.goto("http://127.0.0.1:4173/login", wait_until="networkidle")
    pg.get_by_role("button", name="Ananya").click()
    pg.wait_for_timeout(800)
    pg.goto("http://127.0.0.1:4173/profile", wait_until="networkidle"); pg.wait_for_timeout(900)
    print("switches:", pg.get_by_role("switch").count())
    print(pg.get_by_role("switch").first.evaluate("e => e.outerHTML.slice(0,600)"))
    b.close()
