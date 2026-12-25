"""Alle Texte neu erzeugen, nachdem Übersetzungen geändert wurden."""
import os, runpy
for f in ("apply_i18n.py", "build_ui.py", "build_more.py"):
    runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), f), run_name="__main__")
