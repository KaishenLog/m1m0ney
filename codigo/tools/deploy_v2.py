#!/usr/bin/env python3
"""Prepara deploy/v2 para GitHub Pages (la v2 vive en /m1m0ney/v2/ y usa los iconos de la raíz, compartidos con la v1).
Uso: python3 tools/build.py && python3 tools/deploy_v2.py"""
import json, pathlib
R = pathlib.Path(__file__).resolve().parent.parent; D = R / "dist"; O = R / "deploy" / "v2"; O.mkdir(parents=True, exist_ok=True)
h = (D / "index.html").read_text(encoding="utf8")
for a, b in [('href="favicon-64.png"', 'href="../favicon-64.png"'), ('href="icon-180.png"', 'href="../icon-180.png"'),
             ('content="M1M0NEY">', 'content="M1M0NEY 2">'), ('<title>M1M0NEY</title>', '<title>M1M0NEY 2</title>')]:
    assert h.count(a) == 1, a; h = h.replace(a, b)
(O / "index.html").write_text(h, encoding="utf8")
m = json.loads((D / "manifest.webmanifest").read_text())
m.update(name="M1M0NEY 2", short_name="M1M0NEY 2", background_color="#04060a", theme_color="#04060a")
for i in m["icons"]: i["src"] = "../" + i["src"]
(O / "manifest.webmanifest").write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n")
s = (D / "sw.js").read_text().replace('"./icon-', '"../icon-').replace('"./favicon-', '"../favicon-')
(O / "sw.js").write_text(s)
print("deploy/v2 listo:", (O / "index.html").stat().st_size, "bytes")

# 2.27 · La dirección principal (/m1m0ney/) sirve la misma app. Sus cachés llevan otro nombre («m1m0ney2raiz-…») para que
# la app instalada en /v2/ y la de la raíz no se borren la caché una a otra. También retira la de la v1, que ahora vive en /v1/.
P = R / "deploy" / "raiz"; P.mkdir(parents=True, exist_ok=True)
(P / "index.html").write_text((D / "index.html").read_text(encoding="utf8"), encoding="utf8")
m0 = json.loads((D / "manifest.webmanifest").read_text()); m0.update(background_color="#04060a", theme_color="#04060a"); m0.pop("id", None)
(P / "manifest.webmanifest").write_text(json.dumps(m0, ensure_ascii=False, indent=2) + "\n")
s0 = (D / "sw.js").read_text(); assert s0.count("m1m0ney2-") == 3, s0.count("m1m0ney2-")
s0 = s0.replace('"m1m0ney2-', '"m1m0ney2raiz-').replace("«m1m0ney2-…»", "«m1m0ney2raiz-…»").replace('k.startsWith("m1m0ney2raiz-") && k !== CACHE', '(k.startsWith("m1m0ney2raiz-") || k.startsWith("m1m0ney-")) && k !== CACHE')
assert 'startsWith("m1m0ney-")' in s0; (P / "sw.js").write_text(s0)
print("deploy/raiz listo")
