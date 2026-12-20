"""Browser smoke test for the Social Circles demo build.

Usage: python3 smoke.py <width> <height> <tag>
Walks onboarding -> profile -> join -> reveal -> circle room -> communities -> admin -> styleguide.
Checks per step: page errors, console errors and warnings, failed or 4xx/5xx responses,
horizontal overflow, and content assertions. Writes qa/results-<tag>.json and exits 1 on any failure.
"""
import json
import os
import re
import sys

from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:4173"
QA = "/home/user/st-circles/qa"
OUT = f"{QA}/shots"
os.makedirs(OUT, exist_ok=True)

failures: list[str] = []
checks: list[dict] = []


def check(step: str, name: str, ok: bool, detail: str = "") -> None:
    checks.append({"step": step, "check": name, "ok": bool(ok), "detail": detail})
    if not ok:
        failures.append(f"[{step}] {name}: {detail}")


def visible_text(pg) -> str:
    return pg.evaluate("() => document.body.innerText || ''")


def run(width: int, height: int, tag: str) -> None:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        reduced = os.environ.get("REDUCED") == "1"
        ctx = browser.new_context(
            viewport={"width": width, "height": height},
            device_scale_factor=1,
            reduced_motion="reduce" if reduced else "no-preference",
        )
        pg = ctx.new_page()
        step = {"name": "boot"}
        pg.on("pageerror", lambda e: check(step["name"], "no page error", False, str(e)))
        pg.on("console", lambda m: check(step["name"], f"no console {m.type}", False, m.text)
              if m.type in ("error", "warning") else None)
        pg.on("requestfailed", lambda r: check(step["name"], "no failed request", False, f"{r.url} {r.failure}")
              if "favicon" not in r.url else None)
        pg.on("response", lambda r: check(step["name"], "no 4xx/5xx response", False, f"{r.status} {r.url}")
              if r.status >= 400 and BASE in r.url else None)

        def at(name: str) -> None:
            step["name"] = name

        def lenis_active() -> bool:
            return pg.evaluate("() => document.documentElement.className.includes('lenis')")

        def shot(name: str) -> None:
            pg.wait_for_timeout(900)
            overflow = pg.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
            check(step["name"], "no horizontal overflow", overflow <= 1, f"overflow {overflow}px at {width}")
            text = visible_text(pg)
            check(step["name"], "brand is Social Circles", "st. Circles" not in text, "found legacy brand 'st. Circles'")
            pg.screenshot(path=f"{OUT}/{tag}-{name}.png", full_page=False)

        at("landing")
        pg.goto(BASE + "/", wait_until="networkidle")
        check("landing", "brand name shown", "Social Circles" in visible_text(pg), "Social Circles missing")
        shot("landing")

        at("login")
        pg.goto(BASE + "/login", wait_until="networkidle")
        pg.get_by_label("College email").fill("riya@college.edu")
        pg.get_by_role("button", name="Send magic link").click()
        pg.get_by_role("button", name="Open link (demo)").click()
        pg.wait_for_url("**/onboarding")

        at("onboarding")
        shot("intro")
        pg.get_by_role("button", name="Begin").click()
        pg.wait_for_timeout(700)
        pg.get_by_role("button", name="film photography").click()
        pg.get_by_role("button", name="Next").click()
        pg.wait_for_timeout(700)
        box = pg.get_by_role("combobox")
        box.fill("Vijayawada college")
        pg.wait_for_selector('[role="option"][data-kind="osm"]', timeout=15000)
        pg.locator('[role="option"][data-kind="osm"]').first.click()
        pg.get_by_role("button", name="Next").click()
        pg.wait_for_timeout(700)
        pg.get_by_role("button", name="Friends").click()
        pg.get_by_role("button", name="Next").click()
        pg.wait_for_timeout(700)
        pg.get_by_role("button", name="Sat evening").click()
        pg.get_by_role("button", name="Next").click()
        pg.wait_for_timeout(700)
        pg.get_by_role("button", name="English", exact=True).click()
        pg.get_by_role("button", name="Next").click()
        pg.wait_for_timeout(700)
        pg.get_by_role("button", name="Skip for now").first.click()
        pg.wait_for_timeout(700)
        pg.get_by_role("button", name="join in").click()
        pg.get_by_role("button", name="Next").click()
        pg.wait_for_timeout(700)
        pg.get_by_label("Anything else you are into or working on?").fill("I shoot on my phone and want to learn film.")
        pg.get_by_role("button", name="Continue").click()
        pg.wait_for_timeout(1500)
        shot("tags")
        tags_text = visible_text(pg)
        check("onboarding", "no fabricated 'curiosity' tag", "curiosity" not in tags_text, "fallback tag present")
        pg.get_by_role("button", name="Looks right").click()
        pg.wait_for_url("**/profile")

        at("profile")
        shot("profile")
        pg.get_by_role("button", name="Looks right").click()
        pg.wait_for_url("**/join")
        pg.wait_for_timeout(900)

        at("join")
        shot("join")
        pg.get_by_role("button", name="Continue to my Circle").click()
        pg.wait_for_url("**/circle/reveal")
        pg.wait_for_timeout(6000)

        at("reveal")
        shot("reveal")
        pg.get_by_role("button", name="Enter your Circle").click()
        pg.wait_for_url("**/circle/circle-demo-1")
        pg.wait_for_timeout(9000)

        at("room")
        shot("room")
        room = visible_text(pg)
        check("room", "AI messages carry AI facilitator label", "AI facilitator" in room, "label missing")
        check("room", "demo members labelled", "Demo member" in room, "label missing")

        at("room-lenis")
        check("room-lenis", "Lenis disabled on chat route", not lenis_active(), "html class: " + pg.evaluate("() => document.documentElement.className") + " url: " + pg.url)

        at("communities")
        pg.goto(BASE + "/communities", wait_until="networkidle")
        pg.wait_for_timeout(600)
        check("communities", "Lenis state matches motion preference", lenis_active() != reduced,
              f"lenis={lenis_active()} reduced={reduced}")
        shot("communities")

        at("admin")
        pg.goto(BASE + "/admin", wait_until="networkidle")
        pg.wait_for_timeout(600)
        check("admin", "non-moderator is gated", "Moderator access required" in visible_text(pg), "gate not shown")
        pg.goto(BASE + "/login", wait_until="networkidle")
        pg.get_by_role("button", name="Moderator (demo)").click()
        pg.wait_for_url("**/admin")
        pg.wait_for_timeout(600)
        check("admin", "moderator sees queue", "Moderator queue" in visible_text(pg), "queue missing")
        shot("admin")

        at("styleguide")
        pg.goto(BASE + "/styleguide", wait_until="networkidle")
        pg.wait_for_timeout(1200)
        shot("styleguide")
        browser.close()


if __name__ == "__main__":
    w, h, t = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
    try:
        run(w, h, t)
    except Exception as exc:  # a broken click or missing element is a failure, not a crash
        failures.append(f"[flow] {type(exc).__name__}: {str(exc).splitlines()[0]}")
    report = {"width": w, "height": h, "tag": t, "reduced_motion": os.environ.get("REDUCED") == "1", "checks": len(checks), "failures": failures}
    with open(f"{QA}/results-{t}.json", "w") as fh:
        json.dump(report, fh, indent=1)
    print(json.dumps(report, indent=1))
    sys.exit(1 if failures else 0)
