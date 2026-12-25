"""Piezas comunes de las pruebas de interfaz desde la 2.18. Servir /home/claude/site en :8765."""
import json, os
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json"))
VER = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../src/core.js")).read().split('APP_VERSION = "')[1].split('"')[0]
FECHA = "2026-12-25T10:00:00"
HOJA = "(()=>{const h=document.querySelector('#hoja');return h&&!h.hidden&&h.classList.contains('on')?h.innerText.replace(/[\\u202f\\xa0]/g,' '):null})()"
class Res:
    def __init__(s): s.r = []
    def ok(s, n, c, d=""): s.r.append(bool(c)); print(("✓ " if c else "✗ ") + n + ("" if c and len(str(d)) > 160 else " · " + str(d)[:700] if d != "" else ""))
    def fin(s): print("%d/%d" % (sum(s.r), len(s.r)))
def datos(**aj):
    d = json.loads(json.dumps(DEMO)); d["settings"]["entradaVista"] = VER; d["settings"].update(aj); return d
def con_yahoo(d, ids=("p-msci",)):
    d["settings"]["puente"] = {"on": True, "url": "https://precios.prueba.workers.dev", "clave": ""}
    for p in d["posiciones"]:
        if p["id"] in ids: p["mercado"] = {"s": "IWDA.AS", "n": "MSCI World", "m": "EUR", "x": "AMS"}
    return d
async def abrir(b, d, w=390, h=844, extra=None, fecha=FECHA, precio=None, **kw):
    c = await b.new_context(viewport={"width": w, "height": h}, locale="es-ES", timezone_id="Europe/Madrid", has_touch=True, device_scale_factor=2, **kw)
    await c.clock.install(time=fecha)
    await c.add_init_script("if(!localStorage.getItem('m1m0ney2.v1')){localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(d)) + ");localStorage.setItem('m1m0ney2.ultimaApertura','" + fecha[:10] + "');}" + (extra or ""))
    pg = await c.new_page(); errs = []; pg.pedidos = []
    if precio is not None:
        async def ruta(r):
            pg.pedidos.append(r.request.url)
            if precio["v"] is None: return await r.abort()
            await r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"}, body=json.dumps({"ok": True, "precios": {"IWDA.AS": {"p": precio["v"], "m": "EUR", "f": fecha[:10], "s": "IWDA.AS", "n": "MSCI"}}}))
        await c.route("**/*.workers.dev/**", ruta)
    pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
    pg.on("console", lambda m: m.type == "error" and "ERR_FAILED" not in m.text and errs.append(m.text[:300]))
    await pg.goto(URL); await pg.wait_for_timeout(700); await pg.clock.run_for(2500); await pg.wait_for_timeout(400)
    return c, pg, errs
