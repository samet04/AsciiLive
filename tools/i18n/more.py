"""Weitere Sprachen: tools/i18n/langs/<code>.json, je { englischer Text: Übersetzung }.

Deutsch, Englisch, Türkisch, Spanisch und Französisch stehen direkt in ui_strings.py, translations.py, Loc.cs, Strings.cs und tiles.js.
Alle weiteren Sprachen hängen am englischen Text. Fehlt eine Übersetzung, erscheint der englische Text.

Neue Sprache: langs/<code>.json anlegen, hier in MORE eintragen, dann  python tools/i18n/build_all.py
"""
import json, os
MORE = ["it", "pt", "nl", "pl", "ru", "ja", "ko", "zh"]
CANVAS = ["it", "pt", "nl", "pl", "ru"]  # Texte im Zeichenraster: chinesische, japanische und koreanische Zeichen sind dafür zu breit
_D = {l: json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "langs", l + ".json"), encoding="utf-8")) for l in MORE}


def tr(en, lang, where=""):
    """where="setup": Eintrag "setup:<Text>" geht vor, falls ein Wort im Installer anders heißen muss."""
    return _D[lang].get(where + ":" + en) or _D[lang].get(en, en)
