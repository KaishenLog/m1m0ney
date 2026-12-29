#!/usr/bin/env python3
"""Genera dist/index.html: un solo archivo con CSS, JS, fotos del cielo e iconos dentro.

Uso: python3 tools/build.py
Las fotos del cielo se leen de src/cielo/{amanecer,dia,atardecer,noche}.(webp|jpg|png).
Para cambiar una foto basta con sustituir el archivo y volver a ejecutar este script.
"""
import base64, pathlib, re, sys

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


def escala_texto(css):
    """2.19 · «Texto más grande»: cada tamaño de letra (y el alto de los botones) se multiplica por --tx.
    El gráfico a pantalla completa, el Campo, la cinemática, el cerrojo y la rueda guardan sus medidas."""
    fuera = re.compile(r"#hud|\.hud|\.dib|\.cmp|\.cz-|#mesaapp #ms-mesa|#patio|\.pt-|#cine|\.cn\b|#cerrojo|\.cerrojo|#carga|#puerta|\.logo-m|\.txt-p|#rueda|\.rueda|#visor|\.eje|text\b|#tabbar|\.tabbar|@")
    letra = re.compile(r"(font-size:\s*|font:[^;{}]*?\s)((?:\d*\.)?\d+)(px|rem)\b")
    alto = re.compile(r"(min-height:\s*)((?:\d*\.)?\d+)(px)\b")
    def regla(m):
        sel, cuerpo = m.group(1), m.group(2)
        if fuera.search(sel): return m.group(0)
        cuerpo = letra.sub(lambda x: "%scalc(%s%s * var(--tx, 1))" % x.groups(), cuerpo)
        if re.search(r"\.btn\b|\.chip\b|\.fila\b|\.ajuste\b", sel): cuerpo = alto.sub(lambda x: "%scalc(%s%s * var(--tx, 1))" % x.groups(), cuerpo)
        return sel + "{" + cuerpo + "}"
    return re.sub(r"([^{}]*)\{([^{}]*)\}", regla, css)


def main():
    html = (SRC / "index.html").read_text(encoding="utf8")
    css = (SRC / "styles.css").read_text(encoding="utf8")
    css = escala_texto(css)
    js = "\n".join((SRC / n).read_text(encoding="utf8") for n in ("core.js", "intercambio.js", "icons.js", "sol.js", "ui.js", "puertas.js", "arrastre.js", "paginas.js", "formularios.js", "objetivos.js", "imagine.js", "plan.js", "entrada.js", "arena.js", "cerrojo.js", "patio.js", "lab.js", "precios.js", "cifras.js", "comodidad.js", "copiloto.js", "futuro.js", "cuentas.js", "portadas.js", "dime.js", "resguardo.js", "informe.js", "ir.js", "atajos.js", "mesa.js", "flujos.js"))
    # 2.27 · Lo que solo se usa a pantalla completa va aparte, sin ejecutar: puertas.js lo carga al abrirlo
    modulos = ""
    for mid, partes in (("mod-graficos", ("hud.js", "dibujo.js", "mezcla.js")), ("mod-mesa", ("mesa-motor.js",)), ("mod-patio", ("patio-motor.js",))):
        t = "\n".join((SRC / n).read_text(encoding="utf8") for n in partes)
        assert "</script" not in t.lower() and "<!--" not in t, mid
        modulos += '<script type="text/plain" id="%s">\n%s\n</script>\n' % (mid, t)
    fotos = "{%s}" % ",".join('"%s":"%s"' % (k, cielo(k)) for k in ("amanecer", "dia", "atardecer", "noche"))
    # Fondos por lugar y franja (Ajustes → Fondo): src/fondos/<lugar>-<alba|dia|tarde|noche>.avif (o .webp)
    lugares = {}
    for f in sorted((SRC / "fondos").glob("*.*")):
        lugar, fr = f.stem.rsplit("-", 1)
        lugares.setdefault(lugar, {})[fr] = "data:image/%s;base64," % f.suffix[1:] + base64.b64encode(f.read_bytes()).decode()
    fuentes = ""
    for fam, arch in (("Geist", "Geist.woff2"), ("Geist Mono", "GeistMono.woff2")):
        p = SRC / "fuentes" / arch
        if p.exists():
            fuentes += '@font-face{font-family:"%s";src:url(data:font/woff2;base64,%s) format("woff2");font-weight:100 900;font-display:swap}\n' % (fam, base64.b64encode(p.read_bytes()).decode())
    import json as _json
    if lugares: fotos = "{}"  # los 4 cielos antiguos solo hacen falta si no hay fondos por lugar
    out = (html.replace("/*@CSS*/", fuentes + css)
               .replace("<!--@MODULOS-->", modulos)
               .replace("/*@JS*/", "var CIELO = " + fotos + ";\nvar FONDOS = " + _json.dumps(lugares) + ";\n" + js))
    DIST.mkdir(exist_ok=True)
    (DIST / "index.html").write_text(out, encoding="utf8")
    import shutil
    for f in (ROOT / "static").iterdir():
        shutil.copy(f, DIST / f.name)
    print("dist/index.html", len(out.encode("utf8")), "bytes")


if __name__ == "__main__":
    sys.exit(main())
