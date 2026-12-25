#!/usr/bin/env python3
"""2.15 · Guardián de cifras, resumen del mes y «Tu próximo mes». Playwright, 390×844. Servir /home/claude/site en :8765."""
import asyncio, json, os, re
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json"))
SHOT = "/home/claude/rev/f215/"
res = []
def ok(n, cond, det=""): res.append((n, bool(cond), det)); print(("✓ " if cond else "✗ ") + n + (" · " + str(det)[:300] if det != "" else ""))
def datos():
    d = json.loads(json.dumps(DEMO)); d["settings"]["entradaVista"] = "2.17.0"; d["settings"]["recordatorio"] = None
    for k, pl in enumerate(d["plantillas"]): pl["dia"] = [5, 12, 28][k]
    return d
async def abre(b, fecha="2026-11-30T10:00:00", movimiento="no-preference"):
    c = await b.new_context(viewport={"width": 390, "height": 844}, locale="es-ES", has_touch=True, device_scale_factor=2, reduced_motion=movimiento, accept_downloads=True)
    await c.clock.install(time=fecha)
    await c.add_init_script("if(!localStorage.getItem('m1m0ney2.v1')){localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(datos())) + ");localStorage.setItem('m1m0ney2.ultimaApertura','" + fecha[:10] + "');}")
    pg = await c.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
    pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:300]))
    await pg.goto(URL); await pg.wait_for_timeout(700); await pg.clock.run_for(2500); await pg.wait_for_timeout(400)
    return c, pg, errs
async def paso(pg, ms=600):
    await pg.clock.run_for(ms); await pg.wait_for_timeout(250)
HOJA = "(()=>{const h=document.querySelector('#hoja');return h&&!h.hidden&&h.classList.contains('on')?h.innerText:null})()"
TOTAL = "totales(S,estadoAlDia(S)).val"

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---------- Tu próximo mes ----------
        c, pg, errs = await abre(b); J = pg.evaluate
        v0 = await J(TOTAL)
        r = await J("[...document.querySelectorAll('.pm .pm-fila')].map(f=>f.innerText.replace(/\\s+/g,' '))")
        ok("1 · Inicio enseña las tres primeras fechas", len(r) == 3 and r[0].startswith("1 ") and "Aportación" in r[1] , r)
        await pg.locator(".panel.pm").scroll_into_view_if_needed(); await pg.screenshot(path=SHOT + "1-inicio.png")
        await pg.click('[data-a="proximoMes"]'); await paso(pg)
        h = await J(HOJA)
        ok("2 · la hoja dice cuánto vas a meter", h and "500" in h and "en aportaciones" in h, h and h[:200])
        await pg.screenshot(path=SHOT + "2-mes.png")
        async with pg.expect_download() as d:
            await J("navigator.canShare = undefined; 0"); await pg.click('#hoja [data-h="calendario"]')
        ruta = await (await d.value).path(); ics = open(ruta, encoding="utf-8").read()
        ok("3 · el archivo de calendario lleva todas las fechas", ics.count("BEGIN:VEVENT") == len(await J("agendaMes(S)")), ics.count("BEGIN:VEVENT"))
        await J("cerrarHoja()"); await paso(pg)
        # ---------- Guardián: hoja de ingreso ----------
        await J("hojaIngreso(null)"); await paso(pg)
        n0 = await J("S.ingresos.length")
        await pg.fill('#hoja [name="net"]', "26.000")
        await pg.click('#hoja [type="submit"]'); await paso(pg)
        h = await J(HOJA)
        ok("4 · nómina con un cero de más: pregunta y no guarda", h and "¿Un cero de más?" in h and await J("S.ingresos.length") == n0, h and h[:300])
        ok("5 · lo escrito sigue ahí", await pg.input_value('#hoja [name="net"]') == "26.000")
        await pg.screenshot(path=SHOT + "3-ingreso.png")
        await pg.fill('#hoja [name="net"]', "2.600"); await pg.click('#hoja [type="submit"]'); await paso(pg)
        ok("6 · corregido, guarda sin preguntar", await J("S.ingresos.length") == n0 + 1)
        await J("cerrarHoja()"); await paso(pg)
        await J("hojaIngreso(null)"); await paso(pg)
        await pg.fill('#hoja [name="net"]', "26.000"); await pg.click('#hoja [type="submit"]'); await paso(pg, 900)
        await pg.click('#hoja [type="submit"]'); await paso(pg)
        ok("7 · si es verdad, se confirma con un segundo toque", await J("S.ingresos.length") == n0 + 2 and await J("S.ingresos[S.ingresos.length-1].net") == 2600000)
        await J("S.ingresos.pop(); guardar(); cerrarHoja(); pintar()"); await paso(pg)
        # ---------- Guardián: movimiento (hoja de edición) ----------
        nm = await J("S.movimientos.length")
        await J("hojaMovimiento('in', null, {posId:'p-nom'})"); await paso(pg)
        await pg.fill('#hoja [name="amount"]', "100"); await pg.fill('#hoja [name="date"]', "2027-11-30"); await pg.click('#hoja [type="submit"]'); await paso(pg)
        h = await J(HOJA)
        ok("8 · fecha del futuro: pregunta", h and "futuro" in h and await J("S.movimientos.length") == nm, h and h[-250:])
        await J("cerrarHoja()"); await paso(pg)
        # ---------- Guardián: paso a paso de movimiento ----------
        await J("flujoMovimiento('buy')"); await paso(pg)
        await pg.screenshot(path=SHOT + "4-flujo-mov.png")
        await J("cerrarFlujo(); pintar()"); await paso(pg)
        # ---------- Guardián y resumen: la foto ----------
        await J("flujoCorte()"); await paso(pg)
        async def pantalla(): return await J("document.querySelector('#flujo').innerText")
        for _ in range(4):
            if "Cambio de hoy" in await pantalla(): await pg.keyboard.press("Enter"); await paso(pg)
        nombre = await J("document.querySelector('#flujo h3').innerText")
        val = await J("(n)=>{const x=S.posiciones.find(p=>p.name===n);const e=estadoAlDia(S).v[x.id];return e.nat!=null?e.nat:e.val}", nombre)
        precio = await J("(n)=>{const x=S.posiciones.find(p=>p.name===n);return ultimoCorte(S).v[x.id].unitPrice||null}", nombre)
        unidad = bool(precio) and "participación" in (await pantalla()).lower()
        ref = precio if unidad else val
        malo = str(int(round(ref / 10)))  # céntimos/10 leído como euros = diez veces lo de antes
        for k in malo: await pg.keyboard.press(k)
        await paso(pg, 200); await pg.keyboard.press("Enter"); await paso(pg)
        h = await J(HOJA)
        ok("9 · en la foto, un cero de más abre la pregunta", h and ("cero" in h or "veces" in h) and nombre in h, (nombre, unidad, h and h[:200]))
        await pg.screenshot(path=SHOT + "5-foto.png")
        await pg.click('#hoja [data-h="__cerrar"].btn'); await paso(pg)
        ok("10 · «Corregir» deja la cifra para cambiarla", await J("document.querySelector('#flujo h3').innerText") == nombre and await J("document.querySelector('#pantalla').innerText.replace(/\\D/g,'')") == malo)
        for k in malo: await pg.keyboard.press("Backspace")
        bueno = "{:.2f}".format(ref * 1.04 / 100).replace(".", ",")
        for k in bueno: await pg.keyboard.press(k)
        await pg.keyboard.press("Enter"); await paso(pg, 300)
        for i in range(60):
            t = await pantalla()
            if "Guardar la foto" in t: break
            await pg.keyboard.press("Enter"); await paso(pg, 300)
            if await J(HOJA): await pg.click('#hoja [data-h="si"]'); await paso(pg)
        # una cifra cambia de verdad para que el resumen tenga algo que contar
        await J("(()=>{return 0})()")
        await pg.click('#flujo [data-f="guardar"]'); await paso(pg, 3500)
        t = await pantalla()
        ok("11 · al guardar sale el resumen con tres tarjetas", "Resumen de" in t and await J("document.querySelectorAll('.rs-tarjeta').length") == 3, t[:400])
        await pg.wait_for_timeout(2500); await pg.screenshot(path=SHOT + "6-resumen.png")
        v1 = await J("totales(S,ultimoCorte(S)).val")
        cifra = await J("document.querySelector('#cifraPost').innerText.replace(/[^0-9,]/g,'')")
        ok("12 · la cifra del resumen es la de la foto guardada", int(round(float(cifra.replace(',', '.')) * 100)) == v1, (cifra, v1))
        await pg.locator('.rs-tarjeta').nth(2).scroll_into_view_if_needed(); await pg.screenshot(path=SHOT + "7-resumen-meta.png")
        await pg.click('#flujo [data-f="seguir"]'); await paso(pg)
        ok("13 · «Seguir» continúa como antes", "Resumen de" not in await pantalla())
        ok("14 · sin errores", not errs, errs[:4])
        await c.close()
        await b.close()
    print("%d bien, %d mal" % (sum(1 for r in res if r[1]), sum(1 for r in res if not r[1])))
if __name__ == "__main__": asyncio.run(main())
