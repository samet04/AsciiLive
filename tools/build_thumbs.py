#!/usr/bin/env python3
"""
Vorschaubilder der Projektseite erzeugen (läuft nach build_site.py, im GitHub-Workflow automatisch).

  pip install playwright pillow
  python tools/build_thumbs.py [_site]

_site/thumbs/<id>.webp   640x360, für die Galerie
_site/thumbs/hero-<id>.webp  1600x900, erscheint oben sofort, bis das echte Wallpaper läuft
"""
import asyncio, functools, http.server, io, json, os, re, sys, threading
from PIL import Image
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "_site"))
DEST = os.path.join(OUT, "thumbs")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


async def shoot(browser, base, wid, dest, w, h, scale, query, quality):
    ctx = await browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=scale)
    try:
        page = await ctx.new_page()
        await page.goto(f"{base}/wallpapers/{wid}/index.html?lang=en&{query}", wait_until="load", timeout=30000)
        await page.wait_for_timeout(700)
        png = await page.screenshot(timeout=30000)
        im = Image.open(io.BytesIO(png)).convert("RGB")
        im.save(dest, "WEBP", quality=quality, method=6)
    finally:
        await ctx.close()


async def main():
    os.makedirs(DEST, exist_ok=True)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=OUT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_port}"
    items = json.load(open(os.path.join(OUT, "wallpapers.json"), encoding="utf-8"))
    js = open(os.path.join(OUT, "site.js"), encoding="utf-8").read()
    heroes = re.findall(r'"([a-z0-9-]+)"', re.search(r"const HERO = \[(.*?)\]", js, re.S).group(1))
    jobs = [(w["id"], f"{w['id']}.webp", 320, 180, 2, "preview=1&still=1", 72) for w in items]
    jobs += [(h, f"hero-{h}.webp", 1600, 900, 1, "still=1&renderer=canvas", 60) for h in heroes]
    failed = []
    async with async_playwright() as p:
        exe = os.environ.get("CHROME", "")
        kw = {"executable_path": exe} if exe else {"channel": "chrome"}
        browser = await p.chromium.launch(args=["--no-sandbox"], **kw)
        gate = asyncio.Semaphore(3)

        async def run(job):
            wid, name, w, h, s, q, qual = job
            async with gate:
                try:
                    await shoot(browser, base, wid, os.path.join(DEST, name), w, h, s, q, qual)
                except Exception as e:  # ein fehlendes Bild ist kein Drama: die Seite lädt dann das Wallpaper selbst
                    failed.append(name)
                    print("FEHLT", name, str(e)[:120])

        await asyncio.gather(*(run(j) for j in jobs))
        await browser.close()
    size = sum(os.path.getsize(os.path.join(DEST, f)) for f in os.listdir(DEST))
    print(f"{len(jobs) - len(failed)}/{len(jobs)} Bilder, {size / 1e6:.1f} MB")
    if len(failed) > len(jobs) // 2:
        sys.exit(1)


asyncio.run(main())
