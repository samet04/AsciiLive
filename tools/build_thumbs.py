#!/usr/bin/env python3
"""
Vorschaubilder der Projektseite erzeugen (läuft nach build_site.py, im GitHub-Workflow automatisch).

  pip install playwright pillow
  python tools/build_thumbs.py [_site]

_site/thumbs/<id>.webp   640x360, für die Galerie
_site/thumbs/hero-<id>.webp  1600x900, erscheint oben sofort, bis das echte Wallpaper läuft
_site/thumbs/layout-<name>.webp, community-<name>.webp  für die Community-Seite
_site/img/social-<sprache>.jpg  1200x630, Vorschaubild beim Teilen (Reddit, Discord, WhatsApp …)
"""
import asyncio, functools, http.server, io, json, os, re, shutil, sys, threading
from PIL import Image
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "_site"))
DEST = os.path.join(OUT, "thumbs")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


# Bild für geteilte Links: ein echtes Wallpaper, davor Name und ein Satz
SOCIAL = """<!doctype html><meta charset="utf-8"><style>
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;background:#0f0f10;color:#ececee;font-family:"Segoe UI",Inter,"Helvetica Neue",Arial,sans-serif}
iframe{position:absolute;inset:0;width:1200px;height:630px;border:0}
.s{position:absolute;inset:0;background:linear-gradient(90deg,rgba(15,15,16,.95) 0%,rgba(15,15,16,.82) 38%,rgba(15,15,16,0) 70%)}
.t{position:absolute;left:72px;top:0;height:630px;width:640px;display:flex;flex-direction:column;justify-content:center;gap:26px}
.w{font:700 46px "Cascadia Mono","DejaVu Sans Mono",Menlo,monospace}.w b{color:#e9be43}
h1{font-size:64px;line-height:1.08;letter-spacing:-.02em;font-weight:600}p{font-size:25px;color:#a8a8b0}</style>
<iframe src="/wallpapers/WALL/index.html?lang=en&renderer=canvas&still=1&p=%7B%22fontSize%22%3A12%7D"></iframe><div class="s"></div>
<div class="t"><div class="w">ascii<b>//</b>live</div><h1>TITLE</h1><p>SUB</p></div>"""


async def social(browser, base):
    texts = json.load(open(os.path.join(OUT, "social.json"), encoding="utf-8"))
    for lang, x in texts.items():
        tmp = os.path.join(OUT, "_social.html")
        open(tmp, "w", encoding="utf-8").write(SOCIAL.replace("WALL", "kirschbluete").replace("TITLE", x["title"][0].upper() + x["title"][1:]).replace("SUB", x["sub"]))
        ctx = await browser.new_context(viewport={"width": 1200, "height": 630})
        page = await ctx.new_page()
        await page.goto(f"{base}/_social.html", wait_until="load", timeout=30000)
        await page.wait_for_timeout(1500)
        im = Image.open(io.BytesIO(await page.screenshot())).convert("RGB")
        im.save(os.path.join(OUT, "img", f"social-{lang}.jpg"), quality=86)
        await ctx.close()
        os.remove(tmp)


async def shoot(browser, base, wid, dest, w, h, scale, query, quality):
    ctx = await browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=max(1, scale))
    try:
        page = await ctx.new_page()
        await page.goto(f"{base}/{wid}/index.html?lang=en&{query}", wait_until="load", timeout=30000)
        await page.wait_for_timeout(700)
        png = await page.screenshot(timeout=30000)
        im = Image.open(io.BytesIO(png)).convert("RGB")
        if scale < 1:  # groß aufnehmen und sauber verkleinern
            im = im.resize((int(w * scale), int(h * scale)), Image.LANCZOS)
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
    jobs = [("wallpapers/" + w["id"], f"{w['id']}.webp", 320, 180, 2, "preview=1&still=1", 72) for w in items]
    jobs += [("wallpapers/" + h, f"hero-{h}.webp", 1600, 900, 1, "still=1&renderer=canvas", 60) for h in heroes]
    lay = json.load(open(os.path.join(OUT, "community", "layouts.json")))
    jobs += [("wallpapers/kacheln", f"layout-{x['id']}.webp", 1280, 720, 0.75, "preview=1&" + x["query"], 78) for x in lay]
    cw = os.path.join(OUT, "community", "wallpapers")
    jobs += [("community/wallpapers/" + d, f"community-{d}.webp", 320, 180, 2, "preview=1&still=1", 72) for d in (sorted(os.listdir(cw)) if os.path.isdir(cw) else [])
             if os.path.exists(os.path.join(cw, d, "wallpaper.json"))]
    failed = []
    async with async_playwright() as p:
        exe = os.environ.get("CHROME", "")
        kw = {"executable_path": exe} if exe else {"channel": "chrome"}
        gl = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
        browser = await p.chromium.launch(args=["--no-sandbox", *gl], **kw)
        # Community-Wallpaper sind fremder Code: eigener Browser ohne Internet und, wo der Rechner es erlaubt, mit Sandbox
        lock = [*gl, "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1", "--force-webrtc-ip-handling-policy=disable_non_proxied_udp"]
        try:
            foreign = await p.chromium.launch(args=lock, chromium_sandbox=True, **kw)
        except Exception:
            foreign = await p.chromium.launch(args=["--no-sandbox", *lock], **kw)
        gate = asyncio.Semaphore(3)

        async def run(job):
            wid, name, w, h, s, q, qual = job
            async with gate:
                try:
                    await shoot(foreign if wid.startswith("community/") else browser, base, wid, os.path.join(DEST, name), w, h, s, q, qual)
                except Exception as e:  # ein fehlendes Bild ist kein Drama: die Seite lädt dann das Wallpaper selbst
                    failed.append(name)
                    print("FEHLT", name, str(e)[:120])

        await asyncio.gather(*(run(j) for j in jobs))
        try:
            await social(browser, base)
        except Exception as e:  # dann das Titelbild nehmen, damit der Link nicht ins Leere zeigt
            print("Vorschaubild:", str(e)[:120])
            for lang in ("en", "de"):
                shutil.copy(os.path.join(OUT, "img", "title.jpg"), os.path.join(OUT, "img", f"social-{lang}.jpg"))
        await foreign.close()
        await browser.close()
    size = sum(os.path.getsize(os.path.join(DEST, f)) for f in os.listdir(DEST))
    print(f"{len(jobs) - len(failed)}/{len(jobs)} Bilder, {size / 1e6:.1f} MB")
    if len(failed) > len(jobs) // 2:
        sys.exit(1)


asyncio.run(main())
