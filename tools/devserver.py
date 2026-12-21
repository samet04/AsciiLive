#!/usr/bin/env python3
"""
Kleiner Entwicklungsserver für AsciiLive – zum Bauen eigener Wallpaper ohne die Windows-App.

    python tools/devserver.py            ->  http://localhost:8080/ui/gallery.html
    python tools/devserver.py 9000       ->  anderer Port

Liefert das Repository als statische Dateien aus und zusätzlich /api/wallpapers,
damit die Galerie im Browser alle Wallpaper aus ./wallpapers anzeigen kann.
Ein einzelnes Wallpaper lässt sich direkt öffnen, z. B.:
    http://localhost:8080/wallpapers/kirschbluete/index.html
    http://localhost:8080/wallpapers/kirschbluete/index.html?p={"petals":3}
"""
import json
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
WALLPAPERS = os.path.join(ROOT, "wallpapers")


def list_wallpapers():
    out = []
    for name in sorted(os.listdir(WALLPAPERS)):
        folder = os.path.join(WALLPAPERS, name)
        manifest_path = os.path.join(folder, "wallpaper.json")
        if name.startswith("_") or not os.path.isfile(manifest_path):
            continue
        try:
            with open(manifest_path, encoding="utf-8") as f:
                manifest = json.load(f)
        except Exception as exc:  # fehlerhaftes JSON anzeigen statt abstürzen
            print(f"[warn] {manifest_path}: {exc}")
            continue
        if manifest.get("hidden"):
            continue  # ausgeblendet (bleibt im Code)
        entry = manifest.get("entry", "index.html")
        out.append({
            "id": "builtin/" + name,
            "source": "builtin",
            "url": f"/wallpapers/{name}/{entry}",
            "manifest": manifest,
            "values": {},
        })
    return out


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        if self.path.split("?")[0] == "/api/wallpapers":
            body = json.dumps(list_wallpapers()).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path in ("/", ""):
            self.send_response(302)
            self.send_header("Location", "/ui/gallery.html")
            self.end_headers()
            return
        super().do_GET()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    print(f"AsciiLive Dev-Server: http://localhost:{port}/ui/gallery.html")
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
