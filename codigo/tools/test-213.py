#!/usr/bin/env python3
"""2.13 · Comisiones: aportaciones, propuestas, fechas, foto que se retoma, partidas y «Lo próximo». Playwright, 390×844. Servir /home/claude/site en :8765."""
import asyncio, json, os, re
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json"))
FECHA = os.environ.get("FECHA", "2026-12-18T10:00:00")
PUENTE = "https://puente-prueba.workers.dev"
SHOT = "/home/claude/rev/f213/"
res = []
def ok(n, cond, det=""): res.append((n, bool(cond), det)); print(("✓ " if cond else "✗ ") + n + (" · " + str(det)[:300] if det != "" else ""))

PRECIOS = {"NDQ.F": {"p": 80.12345, "m": "EUR", "f": "2026-12-17", "n": "Fondo Nasdaq de prueba", "x": "Frankfurt"},
           "NEW.F": {"p": 52.5, "m": "EUR", "f": "2026-12-17", "n": "Fondo nuevo", "x": "Frankfurt"},
           "USDX": {"p": 10.0, "m": "USD", "f": "2026-12-17", "n": "En dólares", "x": "NYSE"}}
VAL_AUTO = 3952576          # round(8012,345 × 493,3107)
INV_FICHA = 3206520         # round(6500 × 493,3107)
CONF = {"on": True, "url": PUENTE, "clave": ""}

async def nueva(b, puente=CONF, prep=None):
    c = await b.new_context(viewport={"width": 390, "height": 844}, locale="es-ES", has_touch=True, device_scale_factor=2)
    # 2.15 · estas pruebas meten cifras «raras» a propósito: el guardián se confirma solo
    await c.add_init_script("new MutationObserver(function(){var b=document.querySelector('#hoja.on .guardian ~ .botonera [data-h=si]');if(b&&!b.dataset.x){b.dataset.x=1;window.__guardian=(window.__guardian||0)+1;setTimeout(function(){b.click()},60);}}).observe(document,{subtree:true,childList:true,attributes:true});")
    await c.clock.install(time=FECHA)
    d = json.loads(json.dumps(DEMO)); d["settings"]["entradaVista"] = "2.15.0"
    if puente: d["settings"]["puente"] = puente
    for p in d["posiciones"]:
        if p["id"] == "p-msci": p["mercado"] = {"s": "NDQ.F", "n": "Fondo Nasdaq de prueba", "m": "EUR", "x": "Frankfurt"}; p["precio"] = 6500; p["units"] = 493.3107
    if prep: prep(d)
    await c.add_init_script("if(!sessionStorage.getItem('t')){sessionStorage.setItem('t',1);localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(d)) + ");localStorage.setItem('m1m0ney2.ultimaApertura','" + FECHA[:10] + "');}")
    pedidas = []
    async def ruta(route, req):
        u = urlparse(req.url); q = parse_qs(u.query)
        pedidas.append({"url": req.url, "metodo": req.method})
        cab = {"Access-Control-Allow-Origin": "http://localhost:8765", "Access-Control-Allow-Headers": "X-Clave", "Access-Control-Allow-Methods": "GET, OPTIONS", "Content-Type": "application/json"}
        if req.method == "OPTIONS": return await route.fulfill(status=204, headers=cab, body="")
        if u.path == "/precios": body = {"ok": True, "precios": {s: PRECIOS.get(s, {"error": "Yahoo respondió 404"}) for s in q.get("s", [""])[0].split(",")}}
        elif u.path == "/buscar": body = {"ok": True, "resultados": [dict(PRECIOS["NEW.F"], s="NEW.F", t="fondo")]}
        else: body = {"ok": True, "nombre": "puente-m1m0ney", "version": "2.10.0"}
        await route.fulfill(status=200, headers=cab, body=json.dumps(body))
    await c.route(PUENTE + "/**", ruta)
    pg = await c.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
    pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:300]))
    await pg.goto(URL); await pg.wait_for_timeout(1500)
    await pg.clock.run_for(2000); await pg.wait_for_timeout(600)
    return c, pg, errs, pedidas



def prep(d):
    for pl in d["plantillas"]: pl.pop("dia", None)

T = "(()=>{const t=totales(S,estadoAlDia(S));return [t.val,t.inv]})()"
txt = lambda sel: "(document.querySelector('%s')||{}).innerText||''" % sel

async def teclea(pg, s):
    for ch in s:
        await pg.click('#flujo [data-f="k:%s"]' % ch)
    await pg.wait_for_timeout(250)

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c, pg, errs, ped = await nueva(b, puente=None, prep=prep); W = pg.wait_for_timeout
        async def J(x):
            r = await pg.evaluate(x)
            return json.loads(json.dumps(r, ensure_ascii=False).replace("\u202f", " ").replace("\xa0", " "))
        t0 = await J(T)
        # ---- ficha y plantillas
        await J("hojaVerPos('p-sp')"); await W(700)
        f = await J(txt("#hoja"))
        ok("1 · la ficha enseña Comisiones", "Sin comisiones apuntadas" in f and "Añadir comisiones" in f)
        await pg.click('#hoja [data-h="comisiones"]'); await W(600)
        await pg.screenshot(path=SHOT + "1-hoja.png")
        await pg.click('#hoja [data-h="plcom:tr"]'); await W(400)
        v = await J("[document.querySelector('#hoja [name=c_fijo]').value, document.querySelector('#hoja [name=v_fijo]').value]")
        ok("2 · la plantilla rellena compra y venta", v == ["1,00", "1,00"], v)
        await pg.fill('#hoja [name=ter]', "0,12")
        await pg.evaluate("document.querySelector('#hoja form').requestSubmit()"); await W(800)
        com = await J("porId(S.posiciones,'p-sp').com")
        ok("3 · guardada", com and com["compra"] == {"fijo": 100} and com["venta"] == {"fijo": 100} and com["ter"] == 0.12, com)
        ok("4 · configurar no mueve el patrimonio", await J(T) == t0, t0)
        f = await J(txt("#hoja"))
        ok("5 · la ficha las resume", "Al comprar" in f and "1,00 €" in f and "Coste del fondo" in f and "ya está descontado" in f, f[f.find("COMIS"):][:600])
        await pg.screenshot(path=SHOT + "2-ficha.png", full_page=True)
        await J("cerrarHoja(); 0"); await W(400)
        # ---- compra de 1.000 con 1 € propuesto
        await J("flujoMovimiento('buy', {desde:'p-rem', hacia:'p-sp'})"); await W(700)
        await teclea(pg, "1000")
        fee = await J("""(document.querySelector('#flujo [data-f="campo:fee"]')||{}).innerText||''""")
        cv = await J(txt("#flujo #conv"))
        ok("6 · comisión propuesta", "PROPUESTA" in fee.upper() and "1,00 €" in fee, fee)
        ok("7 · dice lo que pagas", "Pagas 1.001,00 €" in cv and "comisión 1,00 €" in cv, cv)
        await pg.screenshot(path=SHOT + "3-compra.png")
        await pg.click('#flujo #apPrim'); await W(1200)
        m = await J("S.movimientos[S.movimientos.length-1]")
        t1 = await J(T)
        ok("8 · se guarda con fee", m["fee"] == 100 and m["amount"] == 100000, m)
        ok("9 · el patrimonio baja 1 € y lo aportado no cambia", [t1[0] - t0[0], t1[1] - t0[1]] == [-100, 0], [t1[0] - t0[0], t1[1] - t0[1]])
        # ---- va dentro del importe
        await J("flujoMovimiento('buy', {desde:'p-rem', hacia:'p-sp'})"); await W(700)
        await teclea(pg, "500")
        await pg.click('#flujo [data-f="feeDentro"]'); await W(400)
        cv = await J(txt("#flujo #conv"))
        ok("10 · dentro del importe: se invierten 499", "Se invierten 499,00 €" in cv, cv)
        await pg.click('#flujo #apPrim'); await W(1200)
        m = await J("S.movimientos[S.movimientos.length-1]")
        ok("11 · importe 499 y fee 1", [m["amount"], m["fee"]] == [49900, 100], [m["amount"], m.get("fee")])
        t2 = await J(T)
        ok("12 · otra vez solo baja 1 €", [t2[0] - t1[0], t2[1] - t1[1]] == [-100, 0], [t2[0] - t1[0], t2[1] - t1[1]])
        # ---- venta
        await J("flujoMovimiento('sell', {posId:'p-sp'})"); await W(700)
        await teclea(pg, "200")
        await pg.click('#flujo #apPrim'); await W(800)
        v = await J(txt("#flujo"))
        ok("13 · «Revisa la venta» enseña la comisión", "COMISIÓN" in v.upper() and "1,00 €" in v, v[:600])
        await pg.screenshot(path=SHOT + "4-venta.png", full_page=True)
        await pg.click('#flujo [data-f="apuntar"]'); await W(1200)
        m = await J("S.movimientos[S.movimientos.length-1]")
        t3 = await J(T)
        ok("14 · venta con comisión: baja 1 €", m["kind"] == "sell" and m["fee"] == 100 and t3[0] - t2[0] == -100, [m["kind"], m.get("fee"), t3[0] - t2[0]])
        # ---- editar
        await J("hojaMovimiento(null, porId(S.movimientos, '%s'))" % m["id"]); await W(700)
        ev = await J("(document.querySelector('#hoja [name=fee]')||{}).value")
        ok("15 · al editar sale la comisión", ev == "1,00", ev)
        await pg.evaluate("document.querySelector('#hoja form').requestSubmit()"); await W(900)
        ok("16 · guardar sin tocar no mueve nada", await J(T) == t3, [await J(T), t3])
        # ---- custodia en Lo próximo
        await J("porId(S.posiciones,'p-sp').com.cargo={fijo:500,cada:3,desde:'2026-03-31',de:'p-rem'}; guardar(); pintar(); 0"); await W(500)
        l = await J("tareasInicio().filter(x=>x.tipo==='cargo')")
        ok("17 · la custodia aparece en Lo próximo", len(l) == 1 and "5,00 €" in l[0]["texto"] and "30/9" in l[0]["sub"], l)
        await J("ACC.cargoSi('p-sp')"); await W(700)
        await pg.screenshot(path=SHOT + "5-custodia.png")
        t4a = await J(T)
        await pg.click('#hoja [data-h="cargoOk:p-sp"]'); await W(1400)
        m = await J("S.movimientos[S.movimientos.length-1]")
        t4 = await J(T)
        ok("18 · se apunta como comisión", m.get("cargo") is True and m["amount"] == 500 and m["date"] == "2026-09-30", m)
        ok("19 · de septiembre, ya en la foto: hoy no se resta otra vez", t4 == t4a, [t4a, t4])
        ok("20 · y deja de preguntar", await J("tareasInicio().filter(x=>x.tipo==='cargo').length") == 0)
        await J("hojaVerPos('p-sp')"); await W(700)
        f = await J(txt("#hoja"))
        ok("21 · «Pagadas hasta hoy» suma todo (1+1+1+5)", "8,00 €" in f, f[-400:])
        await J("cerrarHoja(); 0"); await W(400)
        # ---- si vendieras hoy
        r = await J("(()=>{const u=estadoAlDia(S);return [totales(S,u).val-impuestoLatente(S,u).total, comisionSalida(S,u)]})()")
        await J("ui.hacienda=true; irA('patrimonio'); ui.sub='resumen'; pintar(); 0"); await W(800)
        v = await J("document.body.innerText")
        ok("22 · «Si vendieras hoy» descuenta la comisión de venta", r[1] == 100 and "comisiones de venta" in v, r)
        await J("irA('patrimonio'); ui.sub='movimientos'; pintar(); 0"); await W(800)
        v = await J(txt("#vista"))
        ok("23 · el historial enseña «comisión» y «Comisión ·»", "comisión 1,00 €" in v and "Comisión · " in v, v[:500])
        await pg.screenshot(path=SHOT + "6-historial.png", full_page=True)
        ok("24 · sin errores en consola", not errs, errs[:3])
        await c.close(); await b.close()
    print(sum(1 for r in res if r[1]), "bien,", sum(1 for r in res if not r[1]), "mal")

asyncio.run(main())
