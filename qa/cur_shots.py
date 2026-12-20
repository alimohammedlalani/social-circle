import sys
from playwright.sync_api import sync_playwright
ROUTES = {
 'onboarding': '/onboarding', 'join': '/join', 'reveal': '/circle/reveal', 'communities': '/communities',
 'community': '/communities/c-film', 'room': '/circle/circle-demo-1', 'notes': '/notes', 'profile': '/profile',
 'settings': '/settings', 'thread': '/threads/t-1',
}
W = [(390,844,'m'),(1440,900,'d')]
with sync_playwright() as p:
    b = p.chromium.launch()
    for w,h,tag in W:
        ctx = b.new_context(viewport={"width": w, "height": h})
        pg = ctx.new_page()
        pg.goto("http://127.0.0.1:4173/", wait_until="networkidle")
        pg.evaluate("() => localStorage.setItem('stc-demo-v1', JSON.stringify({signedIn: true, onboarded: true}))")
        for name, route in ROUTES.items():
            pg.goto("http://127.0.0.1:4173"+route, wait_until="networkidle")
            pg.wait_for_timeout(1500)
            ov = pg.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
            print(tag, name, pg.url.replace("http://127.0.0.1:4173",""), "overflow", ov)
            pg.screenshot(path=f"/home/user/st-circles/qa/shots/after-{tag}-{name}.png", full_page=True)
        ctx.close()
    b.close()
