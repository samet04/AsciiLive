import json, glob, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from translations import *
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "wallpapers")
missing = set()
def tr_label(de, i):
    if de in LABELS: return LABELS[de][i]
    missing.add(de); return de
def tr_opt(de, i):
    if de in OPTIONS: return OPTIONS[de][i]
    missing.add("OPT " + de); return de
def build(m, slug, i, lang):
    out = {}
    if slug in WALLPAPERS:
        out["name"], out["description"] = WALLPAPERS[slug][lang]
    elif slug == "TEMPLATE":
        out["description"] = PHOTO_TEMPLATE[lang]
    elif slug == "VIDEO":
        out["description"] = VIDEO_TEMPLATE[lang]
    labels, options = {}, {}
    for k, v in m.get("properties", {}).items():
        labels[k] = tr_label(v.get("label", k), i)
        if v.get("options"): options[k] = {o["value"]: tr_opt(o["label"], i) for o in v["options"]}
    out["labels"] = labels
    if options: out["options"] = options
    return out
for p in sorted(glob.glob(W + "/*/wallpaper.json")):
    slug = p.split("/")[-2]
    if slug.startswith("_") and slug != "_vorlage": continue
    m = json.load(open(p))
    if slug not in WALLPAPERS: print("FEHLT Wallpaper:", slug)
    m["i18n"] = {lang: build(m, slug, i, lang) for i, lang in enumerate(LANGS)}
    json.dump(m, open(p, "w"), ensure_ascii=False, indent=2); open(p, "a").write("\n")
for name, slug in (("photo", "TEMPLATE"), ("video", "VIDEO")):
    tp = W + "/_shared/" + name + "-template.json"
    m = json.load(open(tp))
    m["i18n"] = {lang: build(m, slug, i, lang) for i, lang in enumerate(LANGS)}
    json.dump(m, open(tp, "w"), ensure_ascii=False, indent=2)
print("fehlende Übersetzungen:", missing or "keine")
