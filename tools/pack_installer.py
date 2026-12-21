#!/usr/bin/env python3
"""
Setup-EXE zusammensetzen: Installer-Programm + ZIP der App + 16 Byte Kennung.

  python tools/pack_installer.py <AsciiLiveSetup.exe> <App-Ordner> <Version> <Ausgabe.exe>

Der Installer erkennt den Anhang an "ASCIILV1" am Dateiende; ohne Anhang arbeitet dieselbe
Datei als Deinstaller (so wird sie auch als Uninstall.exe in den Programmordner kopiert).
"""
import io, json, os, struct, sys, zipfile

stub, src, version, out = sys.argv[1:5]
buf = io.BytesIO()
with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    z.writestr("_setup.json", json.dumps({"version": version}))
    for root, _, files in os.walk(src):
        for f in sorted(files):
            p = os.path.join(root, f)
            z.write(p, os.path.relpath(p, src).replace(os.sep, "/"))
stub_bytes = open(stub, "rb").read()
with open(out, "wb") as o:
    o.write(stub_bytes)
    o.write(buf.getvalue())
    o.write(struct.pack("<q", len(stub_bytes)))
    o.write(b"ASCIILV1")
print(f"{out}: {os.path.getsize(out) / 1e6:.1f} MB")
