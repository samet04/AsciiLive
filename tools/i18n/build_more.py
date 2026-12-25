"""Schreibt die weiteren Sprachen (more.py) in die Windows-App, den Installer und die Kacheln."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from more import CANVAS, MORE, tr
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
LIT = r'"((?:[^"\\]|\\.)*)"'
read = lambda *p: open(os.path.join(ROOT, *p), encoding="utf-8-sig").read()


def write(text, *p):
    open(os.path.join(ROOT, *p), "w", encoding="utf-8").write(text)


def csharp(src, dest, ns, cls, where=""):
    rows = re.findall(r'\["(\w+)"\] = new\[\] \{(.*?)\},?\s*(?=\n)', read(*src), re.S)
    out = [f"// Erzeugt von tools/i18n/build_more.py – nicht von Hand bearbeiten.", "using System.Collections.Generic;", "", f"namespace {ns}", "{", f"    internal static class {cls}", "    {",
           "        /// <summary>Sprache → Schlüssel → Text</summary>", "        public static readonly Dictionary<string, Dictionary<string, string>> T = new Dictionary<string, Dictionary<string, string>>", "        {"]
    for l in MORE:
        out.append(f'            ["{l}"] = new Dictionary<string, string>')
        out.append("            {")
        for key, arr in rows:
            en = json.loads('"' + re.findall(LIT, arr)[1] + '"')
            out.append(f'                ["{key}"] = {json.dumps(tr(en, l, where), ensure_ascii=False)},')
        out.append("            },")
    out += ["        };", "    }", "}", ""]
    write("\n".join(out), *dest)
    return len(rows)


a = csharp(("src", "AsciiLive", "Settings", "Loc.cs"), ("src", "AsciiLive", "Settings", "LocMore.cs"), "AsciiLive.Settings", "LocMore")
b = csharp(("installer", "Setup", "Strings.cs"), ("installer", "Setup", "StringsMore.cs"), "AsciiLiveSetup", "StringsMore", "setup")
tiles = read("wallpapers", "kacheln", "tiles.js")
ens = []
for m in re.finditer(r'(?<![\w.])L\(((?:"(?:[^"\\]|\\.)*",?\s*){5})\)', tiles):
    en = json.loads('"' + re.findall(LIT, m[1])[1] + '"')
    if en not in ens: ens.append(en)
table = {en: {l: tr(en, l) for l in MORE if tr(en, l) != en} for en in ens}
write("/* Weitere Sprachen der Kacheln. Erzeugt von tools/i18n/build_more.py – nicht von Hand bearbeiten. */\nwindow.AsciiTileLang = " + json.dumps(table, ensure_ascii=False, separators=(",", ":")).replace('},"', '},\n"') + ";\n", "wallpapers", "kacheln", "lang.js")

# Texte, die in Hintergründen stehen: Wetter, Silvester, Café, eigener Text, Video
W = dict(klar="Clear", heiter="Mostly clear", wolkig="Partly cloudy", bedeckt="Overcast", nebel="Fog", niesel="Drizzle", regen="Rain", starkregen="Heavy rain", schauer="Showers", schnee="Snow",
         schneeschauer="Snow showers", gewitter="Thunderstorm", loading="Loading weather …", failed="Weather unavailable")
texts = {l: {"weather": {k: tr(v, l) for k, v in W.items()}, "here": tr("My location", l), "newyear": [tr(x, l) for x in ("days to", "day to", "until", "Happy New Year!")],
             "open": tr("OPEN", l), "hint": tr("Add your own text in the gallery.", l), "novideo": tr("This video cannot be played.", l)} for l in CANVAS}
src = read("wallpapers", "_shared", "ascii.js")
block = "  AW.texts = " + json.dumps(texts, ensure_ascii=False, separators=(",", ":")).replace('},"', '},\n    "') + ";\n"
src, n = re.subn(r"(  // <texte>[^\n]*\n).*?(  // </texte>)", lambda m: m[1] + block + m[2], src, flags=re.S)
assert n == 1
write(src, "wallpapers", "_shared", "ascii.js")
print(f"App {a}, Installer {b}, Kacheln {len(table)} Texte in {len(MORE)} weiteren Sprachen")
