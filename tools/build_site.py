#!/usr/bin/env python3
"""
Projektseite für GitHub Pages bauen: site/ + alle Wallpaper (laufen direkt im Browser) → _site/

  python tools/build_site.py [Ausgabeordner]

Erzeugt außerdem _site/wallpapers.json (Name, Kategorie, Beschreibung auf Englisch und Deutsch).
"""
import json, os, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "_site"))

if os.path.isdir(OUT):
    shutil.rmtree(OUT)
shutil.copytree(os.path.join(ROOT, "site"), OUT)
shutil.copytree(os.path.join(ROOT, "wallpapers"), os.path.join(OUT, "wallpapers"),
                ignore=shutil.ignore_patterns("_vorlage", "__pycache__"))
os.makedirs(os.path.join(OUT, "img"), exist_ok=True)
for f in ("title.jpg", "gallery.jpg", "wallpapers.jpg"):
    src = os.path.join(ROOT, "docs", f)
    if os.path.exists(src):
        shutil.copy(src, os.path.join(OUT, "img", f))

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
        "id": d,
        "category": m.get("category", "Eigene"),
        "name": {"de": m.get("name", d), "en": en.get("name") or m.get("name", d)},
        "desc": {"de": m.get("description", ""), "en": en.get("description") or m.get("description", "")},
        "mouse": bool(m.get("mouse")),
        "audio": bool(m.get("audio")),
        "editor": bool(m.get("editor")),
        "network": bool(m.get("network")),
    })
json.dump(items, open(os.path.join(OUT, "wallpapers.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)

# Liste direkt in die Seite schreiben (spart eine Anfrage) und Video-Abschnitt nur zeigen, wenn es das Video gibt
page = os.path.join(OUT, "index.html")
html = open(page, encoding="utf-8").read()
data = json.dumps(items, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
html = html.replace("<!--WALLPAPERS-->", "<script>window.WALLPAPERS=" + data + "</script>")
if os.path.exists(os.path.join(OUT, "promo.mp4")):
    html = html.replace('id="video" hidden', 'id="video"')
open(page, "w", encoding="utf-8").write(html)
open(os.path.join(OUT, ".nojekyll"), "w").close()
print(f"{OUT}: {len(items)} Wallpaper")
