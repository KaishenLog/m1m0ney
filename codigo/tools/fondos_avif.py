#!/usr/bin/env python3
"""2.28 · Pasa los fondos del cielo de WebP a AVIF (un 40 % menos con el mismo aspecto). Uso, una vez: python3 tools/fondos_avif.py
Cada versión de libavif mide la calidad a su manera: compara el aspecto antes de cambiarla (aquí, libavif 1.2.1)."""
import pathlib
from PIL import Image
D = pathlib.Path(__file__).resolve().parent.parent / "src" / "fondos"
for f in sorted(D.glob("*.webp")):
    a = f.with_suffix(".avif"); Image.open(f).convert("RGB").save(a, "AVIF", quality=52, speed=4, max_threads=1); print(a.name, f.stat().st_size, a.stat().st_size); f.unlink()
