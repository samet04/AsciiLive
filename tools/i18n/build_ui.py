"""Erzeugt ui/i18n.js aus ui_strings.py (UI-Texte) und translations.py (Kategorien).

Weitere Sprachen: siehe more.py.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ui_strings import UI
from translations import CATEGORIES
from more import MORE, tr

ALL = ["de", "en", "tr", "es", "fr"]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "ui", "i18n.js")

strings = {l: {k: v[i] for k, v in UI.items()} for i, l in enumerate(ALL)}
cats = {"de": {k: k for k in CATEGORIES}}
for i, l in enumerate(ALL[1:]):
    cats[l] = {k: v[i] for k, v in CATEGORIES.items()}

for l in MORE:
    strings[l] = {k: tr(v[1], l) for k, v in UI.items()}
    cats[l] = {k: tr(v[0], l) for k, v in CATEGORIES.items()}
ALL += MORE

TAIL = '  const SUPPORTED = ' + json.dumps(ALL) + ';\n  let lang = "de";\n  window.I18N = {\n    supported: SUPPORTED,\n    get lang() { return lang; },\n    set(l) { lang = SUPPORTED.includes(l) ? l : "en"; document.documentElement.lang = lang; },\n    t(key, ...args) {\n      let s = (STRINGS[lang] && STRINGS[lang][key]) || STRINGS.en[key] || key;\n      args.forEach((a, i) => { s = s.replace("{" + i + "}", a); });\n      return s;\n    },\n    category(de) { return (CATEGORIES[lang] && CATEGORIES[lang][de]) || de; },\n    /** Wendet data-i18n / data-i18n-title / data-i18n-placeholder auf das Dokument an. */\n    apply(root) {\n      (root || document).querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = this.t(el.dataset.i18n); });\n      (root || document).querySelectorAll("[data-i18n-title]").forEach((el) => { el.title = this.t(el.dataset.i18nTitle); el.setAttribute("aria-label", el.title); });\n      (root || document).querySelectorAll("[data-i18n-placeholder]").forEach((el) => { el.placeholder = this.t(el.dataset.i18nPlaceholder); el.setAttribute("aria-label", el.placeholder); });\n    },\n  };\n})();\n'

js = ("/* AsciiLive – Oberflächentexte. Erzeugt von tools/i18n/build_ui.py – nicht von Hand bearbeiten. */\n"
      "(function () {\n  \"use strict\";\n"
      "  const STRINGS = " + json.dumps(strings, ensure_ascii=False, indent=1) + ";\n"
      "  const CATEGORIES = " + json.dumps(cats, ensure_ascii=False, indent=1) + ";\n" + TAIL)
open(OUT, "w", encoding="utf-8").write(js)
print("ui/i18n.js:", len(UI), "Texte,", len(ALL), "Sprachen")
