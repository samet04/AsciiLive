#!/usr/bin/env python3
"""
Vorschaubilder für die Galerie der App erzeugen: ui/thumbs/<id>.webp

  pip install playwright pillow
  python tools/build_ui_thumbs.py

Nach jedem neuen oder geänderten Hintergrund einmal ausführen und die Bilder mit einchecken.
Baut dafür die Website in einen temporären Ordner und übernimmt deren Vorschaubilder.
"""
import json, os, shutil, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEST = os.path.join(ROOT, "ui", "thumbs")
with tempfile.TemporaryDirectory() as tmp:
    out = os.path.join(tmp, "site")
    for script in ("build_site.py", "build_thumbs.py"):
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", script), out], check=True)
    ids = [w["id"] for w in json.load(open(os.path.join(out, "wallpapers.json"), encoding="utf-8"))]
    shutil.rmtree(DEST, ignore_errors=True)
    os.makedirs(DEST)
    for i in ids:
        shutil.copy(os.path.join(out, "thumbs", i + ".webp"), DEST)
print(f"{len(ids)} Bilder in ui/thumbs")
