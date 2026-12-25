#!/usr/bin/env python3
"""Genera dist/index.html: un solo archivo con CSS, JS, fotos del cielo e iconos dentro.

Uso: python3 tools/build.py
Las fotos del cielo se leen de src/cielo/{amanecer,dia,atardecer,noche}.(webp|jpg|png).
Para cambiar una foto basta con sustituir el archivo y volver a ejecutar este script.
"""
import base64, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
DIST = ROOT / "dist"
MIMES = {".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png"}


def cielo(nombre):
    for ext, mime in MIMES.items():
        f = SRC / "cielo" / (nombre + ext)
        if f.exists():
            return "data:%s;base64,%s" % (mime, base64.b64encode(f.read_bytes()).decode())
    return ""  # sin foto: la app dibuja un degradado


def main():
    html = (SRC / "index.html").read_text(encoding="utf8")
    css = (SRC / "styles.css").read_text(encoding="utf8")
    js = "\n".join((SRC / n).read_text(encoding="utf8") for n in ("core.js", "intercambio.js", "icons.js", "sol.js", "ui.js", "formularios.js", "objetivos.js", "imagine.js", "plan.js", "hud.js", "dibujo.js", "entrada.js", "cerrojo.js", "patio-motor.js", "patio.js", "lab.js", "precios.js", "copiloto.js", "futuro.js", "cuentas.js", "flujos.js"))
    fotos = "{%s}" % ",".join('"%s":"%s"' % (k, cielo(k)) for k in ("amanecer", "dia", "atardecer", "noche"))
    # Fondos por lugar y franja (Ajustes → Fondo): src/fondos/<lugar>-<alba|dia|tarde|noche>.webp
    lugares = {}
    for f in sorted((SRC / "fondos").glob("*.webp")):
        lugar, fr = f.stem.rsplit("-", 1)
        lugares.setdefault(lugar, {})[fr] = "data:image/webp;base64," + base64.b64encode(f.read_bytes()).decode()
    fuentes = ""
    for fam, arch in (("Geist", "Geist.woff2"), ("Geist Mono", "GeistMono.woff2")):
        p = SRC / "fuentes" / arch
        if p.exists():
            fuentes += '@font-face{font-family:"%s";src:url(data:font/woff2;base64,%s) format("woff2");font-weight:100 900;font-display:swap}\n' % (fam, base64.b64encode(p.read_bytes()).decode())
    import json as _json
    if lugares: fotos = "{}"  # los 4 cielos antiguos solo hacen falta si no hay fondos por lugar
    out = (html.replace("/*@CSS*/", fuentes + css)
               .replace("/*@JS*/", "var CIELO = " + fotos + ";\nvar FONDOS = " + _json.dumps(lugares) + ";\n" + js))
    DIST.mkdir(exist_ok=True)
    (DIST / "index.html").write_text(out, encoding="utf8")
    import shutil
    for f in (ROOT / "static").iterdir():
        shutil.copy(f, DIST / f.name)
    print("dist/index.html", len(out.encode("utf8")), "bytes")


if __name__ == "__main__":
    sys.exit(main())
