#!/usr/bin/env python3
"""
Projektseite für GitHub Pages bauen: site/ + alle Wallpaper (laufen direkt im Browser) → _site/

  python tools/build_site.py [Ausgabeordner]

Ergebnis: /  (Englisch) und /de/  (Deutsch), jeweils mit library/, features/, community/ und faq/, dazu sitemap.xml und wallpapers.json.
Kopf, Fuß und Vollbild-Ansicht stehen einmal in site/_parts/.
Die Texte stehen in tools/site_texts.py und werden fest in die Seiten geschrieben, damit Suchmaschinen sie finden.
Community-Beiträge kommen aus community/layouts/*.json und community/wallpapers/*/.
"""
import datetime, hashlib, html, json, os, re, shutil, sys, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from site_texts import ANDROID, LINUX, CATS, ED_TILES, FAQ, FEATURED, FEATURES, STATS, SYNONYMS, T  # noqa: E402
from privacy_texts import PRIVACY, UPDATED

OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "_site"))
BASE = "https://samet04.github.io/AsciiLive/"
REPO = "https://github.com/samet04/AsciiLive"
WINGET = ""  # erst eintragen, wenn das Paket angenommen ist: "winget install samet04.AsciiLive"
LANGS = {"en": 0, "de": 1}
esc = lambda s: html.escape(str(s), quote=True)
js = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/").replace("<!--", "<\\!--")
read = lambda *p: open(os.path.join(ROOT, *p), encoding="utf-8").read()

if os.path.isdir(OUT):
    shutil.rmtree(OUT)
shutil.copytree(os.path.join(ROOT, "site"), OUT, ignore=shutil.ignore_patterns("*.html", "_parts", "sitemap.xml"))
shutil.copy(os.path.join(ROOT, "site", "googlec2994f061b538e49.html"), OUT)  # Bestätigung für die Google Search Console
shutil.copytree(os.path.join(ROOT, "wallpapers"), os.path.join(OUT, "wallpapers"), ignore=shutil.ignore_patterns("_vorlage", "__pycache__"))
os.makedirs(os.path.join(OUT, "img"), exist_ok=True)
for f in ("title.jpg", "gallery.jpg", "wallpapers.jpg"):
    src = os.path.join(ROOT, "docs", f)
    if os.path.exists(src):
        shutil.copy(src, os.path.join(OUT, "img", f))

shutil.copy(os.path.join(ROOT, "android", "app", "src", "main", "assets", "thumbs", "skorpion.webp"), os.path.join(OUT, "img", "phone.webp"))
shutil.copy(os.path.join(ROOT, "site", "linux.webp"), os.path.join(OUT, "img", "linux.webp"))

# ---------------------------------------------------------------- Wallpaper
items = []
for d in sorted(os.listdir(os.path.join(ROOT, "wallpapers"))):
    p = os.path.join(ROOT, "wallpapers", d, "wallpaper.json")
    if d.startswith("_") or not os.path.exists(p):
        continue
    m = json.load(open(p, encoding="utf-8"))
    if m.get("hidden"):
        continue
    en = (m.get("i18n") or {}).get("en") or {}
    items.append({
        "id": d, "category": m.get("category", "Eigene"),
        "name": {"de": m.get("name", d), "en": en.get("name") or m.get("name", d)},
        "desc": {"de": m.get("description", ""), "en": en.get("description") or m.get("description", "")},
        "tags": " ".join(sorted({x for tag in m.get("tags", []) for x in [tag, *SYNONYMS.get(tag, "").split()] if x})),
        "mouse": bool(m.get("mouse")), "audio": bool(m.get("audio")), "editor": bool(m.get("editor")), "network": bool(m.get("network")),
    })
json.dump(items, open(os.path.join(OUT, "wallpapers.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
N = str(len(items))

# ---------------------------------------------------------------- Community
SLUG = re.compile(r"^[a-z0-9][a-z0-9-]{0,50}$")
layouts = []
os.makedirs(os.path.join(OUT, "community", "layouts"), exist_ok=True)
for f in sorted(os.listdir(os.path.join(ROOT, "community", "layouts"))):
    slug, ext = os.path.splitext(f)
    if ext != ".json":
        continue
    if not SLUG.match(slug):
        sys.exit(f"community/layouts/{f}: Name nur aus a-z, 0-9 und -")
    o = json.load(open(os.path.join(ROOT, "community", "layouts", f), encoding="utf-8"))
    if o.get("format") != "asciilive-layout" or not isinstance(o.get("layout", {}).get("tiles"), list):
        sys.exit(f"community/layouts/{f}: kein gültiges Layout")
    desc = o.get("description") or ""
    desc = desc if isinstance(desc, dict) else {"en": str(desc)}
    s = o.get("settings") or {}
    p = {"layout": json.dumps(o["layout"], ensure_ascii=False, separators=(",", ":"))}
    p.update({k: s[k] for k in ("fontSize", "glow") if isinstance(s.get(k), (int, float))})
    json.dump(o, open(os.path.join(OUT, "community", "layouts", slug + ".asciilive"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    layouts.append({"slug": slug, "name": str(o.get("name") or slug), "author": str(o.get("author") or "?"), "desc": desc,
                    "query": "p=" + urllib.parse.quote(json.dumps(p, ensure_ascii=False, separators=(",", ":")))})
json.dump([{"id": x["slug"], "query": x["query"]} for x in layouts], open(os.path.join(OUT, "community", "layouts.json"), "w"))

CSP = ('<meta http-equiv="Content-Security-Policy" content="default-src \'self\' blob: data:; script-src \'self\' \'unsafe-inline\'; style-src \'self\' \'unsafe-inline\'; '
       'connect-src \'self\' blob: data:; worker-src \'self\' blob:; frame-src \'none\'; object-src \'none\'; form-action \'none\'; base-uri \'none\'">')
# Steht vor allem anderen in der Datei: Der Browser legt den Kopf dann selbst an, und kein Kommentar oder Skript des Wallpapers kommt der Regel
# zuvor. Direkt aufgerufen (ohne den abgeschotteten Rahmen der Galerie) bricht die Seite auf der Website ab, bevor fremder Code läuft.
GUARD = ('<!doctype html><meta charset="utf-8">' + CSP + '<script>if(location.hostname==="samet04.github.io"&&self.origin!=="null"){window.stop();location.replace("/AsciiLive/community/")}</script>\n')
TYPES = {".html", ".js", ".json", ".css", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".txt", ".md", ".woff2", ".mp4", ".webm"}  # wie in den Apps


def check_files(root):
    """Nur Dateien, die auch die Apps laden, und keine SVG-Bilder mit Skripten (die liefen beim direkten Öffnen)."""
    for r, _, fs in os.walk(root):
        for f in fs:
            p = os.path.join(r, f)
            if os.path.splitext(f)[1].lower() not in TYPES:
                sys.exit(f"{p}: Dateityp nicht erlaubt")
            if f.lower().endswith(".svg") and re.search(r"<\s*([\w.-]+:)?(script|foreignobject|iframe|handler)|\son\w+\s*=|javascript:|<!entity|<\?xml-stylesheet", open(p, encoding="utf-8").read(), re.I):
                sys.exit(f"{p}: SVG mit Skript")


cwall = []
# Brücke für „Handy und PC verbinden“: eine Seite ohne Vorlage, der QR-Code zeigt auf /connect/#…
os.makedirs(os.path.join(OUT, "connect"), exist_ok=True)
shutil.copy(os.path.join(ROOT, "site", "connect.html"), os.path.join(OUT, "connect", "index.html"))
shutil.move(os.path.join(OUT, "connect-page.js"), os.path.join(OUT, "connect", "connect-page.js"))
src = os.path.join(ROOT, "community", "wallpapers")
for d in sorted(os.listdir(src)) if os.path.isdir(src) else []:
    if not os.path.exists(os.path.join(src, d, "wallpaper.json")):
        continue
    if not SLUG.match(d):
        sys.exit(f"community/wallpapers/{d}: Name nur aus a-z, 0-9 und -")
    m = json.load(open(os.path.join(src, d, "wallpaper.json"), encoding="utf-8"))
    check_files(os.path.join(src, d))
    dest = os.path.join(OUT, "community", "wallpapers", d)
    shutil.copytree(os.path.join(src, d), dest)
    shutil.make_archive(dest, "zip", src, d)
    for r, _, fs in os.walk(dest):  # fremder Code: auf der Website genauso ohne Internet wie in der App
        for f in fs:
            if f.lower().endswith((".html", ".htm")):
                h = open(os.path.join(r, f), encoding="utf-8-sig").read()
                open(os.path.join(r, f), "w", encoding="utf-8", newline="").write(GUARD + h)
    ml = lambda k: {l: ((m.get("i18n") or {}).get(l) or {}).get(k) or m.get(k, "") for l in LANGS}
    files = sorted(os.path.relpath(os.path.join(r, f), dest).replace(os.sep, "/") for r, _, fs in os.walk(dest) for f in fs)
    entry = lambda f: (lambda b: {"path": f, "size": len(b), "sha256": hashlib.sha256(b).hexdigest()})(open(os.path.join(dest, f), "rb").read())
    cwall.append({"slug": d, "name": ml("name"), "author": str(m.get("author", "?")), "desc": ml("description"), "version": str(m.get("version", "1.0.0")), "files": [entry(f) for f in files]})
# Verzeichnis für die Community-Seite in der App: Die App lädt nur Dateien, deren Größe und Prüfsumme hier stehen
json.dump({"version": 1,
           "wallpapers": [{"id": x["slug"], "name": x["name"], "author": x["author"], "description": x["desc"], "version": x["version"], "thumb": f"../thumbs/community-{x['slug']}.webp", "files": x["files"]} for x in cwall],
           "layouts": [{"id": x["slug"], "name": x["name"], "author": x["author"], "description": x["desc"], "thumb": f"../thumbs/layout-{x['slug']}.webp"} for x in layouts]},
          open(os.path.join(OUT, "community", "index.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
if cwall:  # Wallpaper laden ../_shared/ascii.js
    shutil.copytree(os.path.join(ROOT, "wallpapers", "_shared"), os.path.join(OUT, "community", "wallpapers", "_shared"))

# ---------------------------------------------------------------- Seiten
REDIRECT = ('<script>try{var l=localStorage.getItem("al-lang");if(l==="de"||(!l&&/^de/i.test(navigator.language||"")))'
            'location.replace("de/"+location.search+location.hash)}catch(e){}</script>')


def head(lang, title, desc, path, og_title, og_desc, data=(), redirect=False):
    url = BASE + ("de/" if lang == "de" else "") + path
    img = BASE + f"img/social-{lang}.jpg"
    out = [f"<title>{esc(title)}</title>", f'<meta name="description" content="{esc(desc)}">', f'<link rel="canonical" href="{url}">',
           f'<link rel="alternate" hreflang="en" href="{BASE + path}">', f'<link rel="alternate" hreflang="de" href="{BASE}de/{path}">', f'<link rel="alternate" hreflang="x-default" href="{BASE + path}">',
           '<meta property="og:type" content="website">', '<meta property="og:site_name" content="ascii//live">', f'<meta property="og:url" content="{url}">',
           f'<meta property="og:locale" content="{"de_DE" if lang == "de" else "en_US"}">', f'<meta property="og:title" content="{esc(og_title)}">', f'<meta property="og:description" content="{esc(og_desc)}">',
           f'<meta property="og:image" content="{img}">', '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">', f'<meta property="og:image:alt" content="{esc(og_title)}">',
           '<meta name="twitter:card" content="summary_large_image">', f'<meta name="twitter:image" content="{img}">']
    out += [f'<script type="application/ld+json">{js(d)}</script>' for d in data]
    if redirect:
        out.insert(0, REDIRECT)
    return "\n".join("  " + x for x in out)


PARTS = {k.upper(): read("site", "_parts", k + ".html").rstrip() for k in ("nav", "foot", "viewer")}


def page(template, lang, path, head_html, parts):
    i, depth = LANGS[lang], (1 if lang == "de" else 0) + (1 if path else 0)
    root, tx = "../" * depth, {k: v.replace("{N}", N) for k, v in T[lang].items()}
    other = "de" if lang == "en" else "en"
    to = root + ("de/" if other == "de" else "") + path or "./"
    out = template.replace("<!--HEAD-->", head_html.lstrip())
    for k, f in PARTS.items():
        out = out.replace(f"  <!--{k}-->", f)
    out = out.replace(f'data-page="{path}"', 'aria-current="page"')
    out = re.sub(r' data-page="[^"]*"', "", out)
    out = out.replace("<!--LANG-->", f'<a class="lang" id="lang" data-to="{other}" href="{to or "./"}" hreflang="{other}" title="{esc(tx["langTitle"])}">{tx["langLabel"]}</a>')
    out = out.replace("<!--MENULANG-->", f'<a class="menu-lang" data-to="{other}" href="{to or "./"}" hreflang="{other}">{tx["langName"]}</a>')
    for k, v in parts.items():
        out = out.replace(f"<!--{k}-->", v)
    home = root + ("de/" if lang == "de" else "") or "./"
    out = out.replace("{{LANG}}", lang).replace("{{ROOT}}", root).replace("{{HOME}}", home).replace("{{N}}", N)
    for k, p in (("COMMUNITY", "community/"), ("LIBRARY", "library/"), ("FEATURES", "features/"), ("FAQPAGE", "faq/"), ("PRIVACYPAGE", "privacy/")):
        out = out.replace("{{" + k + "}}", (home if home != "./" else "") + p)
    out = re.sub(r"\{\{T:(\w+)\}\}", lambda m: esc(tx[m[1]]), out)
    out, n = re.subn(r'(<(\w+)[^>]*?) data-t="(\w+)"([^>]*>)(</\2>)', lambda m: m[1] + m[4] + esc(tx[m[3]]) + m[5], out)
    # Prüfsumme an CSS und JS: Nach einer Änderung lädt der Browser sie neu, statt die alte Fassung aus dem Cache zu nehmen
    out = re.sub(r'(style\.css|site\.js|scroll\.js|community\.js)"', lambda m: f'{m[1]}?v={hashlib.sha256(open(os.path.join(ROOT, "site", m[1]), "rb").read()).hexdigest()[:10]}"', out)
    left = re.findall(r"\{\{\w[^}]*\}\}|data-t=\"\w+\"", out)
    if left:
        sys.exit(f"Platzhalter übrig ({lang}/{path}): {left[:5]}")
    d = os.path.join(OUT, "de" if lang == "de" else "", path)
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, "index.html"), "w", encoding="utf-8").write(out)


strip = lambda s: html.unescape(re.sub(r"<[^>]+>", "", s))
index, community, library, features, faqpage, privacy = (read("site", f + ".html") for f in ("index", "community", "library", "features", "faq", "privacy"))
if os.path.exists(os.path.join(OUT, "promo.mp4")):
    index = index.replace('id="video" hidden', 'id="video"')
order = list(CATS)
missing = [x for x in FEATURED if x not in {w["id"] for w in items}]
if missing:
    sys.exit(f"FEATURED: unbekannt {missing}")
for lang, i in LANGS.items():
    tx = {k: v.replace("{N}", N) for k, v in T[lang].items()}
    root = "../" if lang == "de" else ""
    mine = sorted(({**w, "name": w["name"][lang], "desc": w["desc"][lang]} for w in items), key=lambda w: (order.index(w["category"]) if w["category"] in order else 99, w["name"].lower()))
    app = {"@context": "https://schema.org", "@type": "SoftwareApplication", "name": "AsciiLive", "alternateName": "ascii//live", "applicationCategory": "DesktopEnhancementApplication", "operatingSystem": "Windows 10, Windows 11, Linux, Android 8.0+",
           "description": tx["description"], "url": BASE + ("de/" if lang == "de" else ""), "downloadUrl": REPO + "/releases/latest", "image": BASE + f"img/social-{lang}.jpg", "inLanguage": ["de", "en", "tr", "es", "fr", "it", "pt", "nl", "pl", "ru", "ja", "ko", "zh"],
           "license": "https://creativecommons.org/licenses/by-nc-sa/4.0/", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"}, "author": {"@type": "Person", "name": "samet04", "url": "https://github.com/samet04"}}
    faq = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q[i], "acceptedAnswer": {"@type": "Answer", "text": strip(q[2 + i])}} for q in FAQ]}
    root2 = root + "../"
    grid = lambda ws, r: "".join(f'<div class="tile"><div class="thumb"><img loading="lazy" width="640" height="360" src="{r}thumbs/{w["id"]}.webp" alt="{esc(w["name"])} – ASCII Live Wallpaper" title="{esc(w["desc"])}"></div>'
                                 f'<div class="name">{esc(w["name"])}</div><div class="cat">{esc(CATS.get(w["category"], (w["category"],) * 2)[i])}</div></div>' for w in ws)
    texts = {k: tx[k] for k in ("all", "mouse", "live", "editor", "heroNow", "viewerMouse", "viewerAudio", "viewerNet")}
    data = lambda path, r, **more: "<script>window.SITE=" + js({"lang": lang, "root": r, "page": path, "cats": {k: v[i] for k, v in CATS.items()}, "t": texts, **more}) + "</script>"
    feats = lambda fs: "".join(f'<div class="feature"><div class="glyph">{esc(f[0])}</div><h3>{esc(f[1 + i])}</h3><p>{esc(f[3 + i])}</p></div>' for f in fs)
    by_id = {w["id"]: w for w in mine}
    best = [by_id[x] for x in FEATURED]
    groups = [(c, [w for w in mine if w["category"] == c]) for c in dict.fromkeys(w["category"] for w in mine)]
    page(index, lang, "", head(lang, tx["title"], tx["description"], "", tx["ogTitle"], tx["ogDesc"], (app,), redirect=lang == "en"), {
        "GRID": grid(best, root), "FEATURES": feats(FEATURES[:3]), "ANDROIDLIST": "".join(f"<li>{esc(x[i])}</li>" for x in ANDROID), "LINUXLIST": "".join(f"<li>{esc(x[i])}</li>" for x in LINUX),
        "STATS": "".join(f'<div class="stat"><div class="v">{s[0].replace("{N}", N)}</div><div class="l">{esc(s[1 + i])}</div></div>' for s in STATS),
        "WINGET": f'<p class="winget">{esc(tx["wingetLabel"])} <code>{esc(WINGET)}</code></p>' if WINGET else "",
        "DATA": data("", root, wallpapers=best, keepOrder=True, hero={w["id"]: w["name"] for w in mine}),
    })
    page(library, lang, "library/", head(lang, tx["lbTitleTag"], tx["lbDescription"], "library/", tx["lbTitleTag"], tx["lbDescription"]), {
        "GRID": "".join(f'<h2 class="group">{esc(CATS.get(c, (c,) * 2)[i])}<span>{len(ws)}</span></h2>' + grid(ws, root2) for c, ws in groups), "DATA": data("library/", root2, wallpapers=mine, library=True)})
    page(features, lang, "features/", head(lang, tx["ftTitleTag"], tx["ftDescription"], "features/", tx["ftTitleTag"], tx["ftDescription"]), {
        "FEATURES": feats(FEATURES), "EDLIST": "".join(f"<li>{esc(x[i])}</li>" for x in ED_TILES), "DATA": data("features/", root2)})
    page(faqpage, lang, "faq/", head(lang, tx["fqTitleTag"], tx["fqDescription"], "faq/", tx["fqTitleTag"], tx["fqDescription"], (faq,)), {
        "FAQ": "".join(f'<details{" id=android" if "Android app?" in q[0] and "install" in q[0] else ""}><summary>{esc(q[i])}</summary><div class="a">{q[2 + i]}</div></details>' for q in FAQ), "DATA": data("faq/", root2)})
    page(privacy, lang, "privacy/", head(lang, tx["pvTitleTag"], tx["pvDescription"], "privacy/", tx["pvTitleTag"], tx["pvDescription"]), {
        "PRIVACY": "".join(f"<h2>{esc(p[i])}</h2><p>{p[2 + i]}</p>" for p in PRIVACY), "UPDATED": tx["pvUpdated"] + " " + UPDATED[i], "DATA": data("privacy/", root2)})
    card = lambda name, author, desc, thumb, live, dl, fname: (
        f'<div class="tile"><div class="thumb" data-live="{esc(live)}"><img loading="lazy" width="640" height="360" src="{esc(thumb)}" alt="{esc(name)}"></div>'
        f'<div class="name">{esc(name)}</div><p class="desc">{esc(desc)}</p><div class="row"><span class="cat">{esc(tx["cmBy"])} {esc(author)}</span><a class="link" href="{esc(dl)}" download="{esc(fname)}">{esc(tx["cmGet"])}</a></div></div>')
    lay = "".join(card(x["name"], x["author"], x["desc"].get(lang) or x["desc"].get("en") or "", f'{root2}thumbs/layout-{x["slug"]}.webp', f'{root2}wallpapers/kacheln/index.html?lang={lang}&preview=1&{x["query"]}',
                       f'{root2}community/layouts/{x["slug"]}.asciilive', x["slug"] + ".asciilive") for x in layouts)
    wal = "".join(card(x["name"][lang], x["author"], x["desc"][lang], f'{root2}thumbs/community-{x["slug"]}.webp', f'{root2}community/wallpapers/{x["slug"]}/index.html?lang={lang}&preview=1',
                       f'{root2}community/wallpapers/{x["slug"]}.zip', x["slug"] + ".zip") for x in cwall)
    page(community, lang, "community/", head(lang, tx["cmTitleTag"], tx["cmDescription"], "community/", tx["cmTitleTag"], tx["cmDescription"]), {
        "DATA": data("community/", root2), "LAYOUTS": lay, "CMWALLPAPERS": f'<div class="grid wide">{wal}</div>' if wal else f'<p class="none">{esc(tx["cmNoWallpapers"])}</p>'})

# ---------------------------------------------------------------- Sitemap
today = datetime.date.today().isoformat()
urls = ""
for path in ("", "library/", "features/", "community/", "faq/", "privacy/"):
    alt = "".join(f'<xhtml:link rel="alternate" hreflang="{h}" href="{BASE}{p}{path}"/>' for h, p in (("en", ""), ("de", "de/"), ("x-default", "")))
    for p in ("", "de/"):
        urls += f"  <url><loc>{BASE}{p}{path}</loc><lastmod>{today}</lastmod>{alt}</url>\n"
open(os.path.join(OUT, "sitemap.xml"), "w").write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + urls + "</urlset>\n")
# Texte für das Vorschaubild (build_thumbs.py)
json.dump({l: {"title": T[l]["ogTitle"].split("–")[1].strip(), "sub": f"{N} " + ("Wallpaper · Windows, Linux & Android · kostenlos" if l == "de" else "wallpapers · Windows, Linux & Android · free")} for l in LANGS}, open(os.path.join(OUT, "social.json"), "w", encoding="utf-8"), ensure_ascii=False)
open(os.path.join(OUT, ".nojekyll"), "w").close()
print(f"{OUT}: {N} Wallpaper, {len(layouts)} Community-Layouts, {len(cwall)} Community-Wallpaper")
