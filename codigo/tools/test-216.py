#!/usr/bin/env python3
"""2.16 · ¿Y si…?, Máquina del tiempo, Meses de vida y borrador de la renta. Playwright, 390×844. Servir /home/claude/site en :8765."""
import asyncio, json, os, re
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json"))
SHOT = "/home/claude/rev/f216/"
res = []
def ok(n, cond, det=""): res.append((n, bool(cond), det)); print(("✓ " if cond else "✗ ") + n + (" · " + str(det)[:300] if det != "" else ""))
def datos():
    d = json.loads(json.dumps(DEMO)); d["settings"]["entradaVista"] = "2.22.0"; d["settings"]["gastoMensual"] = None
    return d
HOJA = "(()=>{const h=document.querySelector('#hoja');return h&&!h.hidden&&h.classList.contains('on')?h.innerText.replace(/[\\u202f\\xa0]/g,' '):null})()"
async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        fecha = "2027-04-10T10:00:00"
        c = await b.new_context(viewport={"width": 390, "height": 844}, locale="es-ES", has_touch=True, device_scale_factor=2, accept_downloads=True)
        await c.clock.install(time=fecha)
        d = datos()
        d["movimientos"].append({"id": "vx", "kind": "sell", "posId": "p-msci", "counterId": "p-rem", "amount": 200000, "gain": 45000, "date": "2026-10-20", "createdAt": "2026-10-20T10:00:00Z", "currency": "EUR"})
        await c.add_init_script("if(!localStorage.getItem('m1m0ney2.v1')){localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(d)) + ");localStorage.setItem('m1m0ney2.ultimaApertura','" + fecha[:10] + "');}")
        pg = await c.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
        pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:300]))
        await pg.goto(URL); await pg.wait_for_timeout(700); await pg.clock.run_for(2500); await pg.wait_for_timeout(400)
        J = pg.evaluate
        async def paso(ms=500): await pg.clock.run_for(ms); await pg.wait_for_timeout(350)
        antes = await J("JSON.stringify([S.posiciones,S.cortes,S.movimientos,S.ingresos,S.objetivos])")
        ok("1 · en abril, Inicio ofrece el borrador de la renta", await J("tareasInicio().some(t=>t.accion==='borradorRenta:2026')"))
        await J("ui.tab='imagine'; pintar(true)"); await paso()
        ok("2 · Imagine enseña las tres herramientas", await J("['ysi','maquina','vida'].filter(a=>document.querySelector('.pag-carta [data-a='+a+']')).length") == 3)
        await pg.screenshot(path=SHOT + "1-imagine.png")
        await pg.click('[data-a="ysi"]'); await paso()
        h = await J(HOJA)
        ok("3 · vender: enseña Hacienda, lo que llega y el patrimonio", h and all(x in h for x in ["Hacienda, estimado", "Te llegaría", "→"]), h and h[:300])
        await pg.screenshot(path=SHOT + "2-vender.png")
        await J("(()=>{const r=document.querySelector('#hoja [name=parte]');r.value=100;r.dispatchEvent(new Event('input',{bubbles:true}))})()"); await paso(100)
        v = await J("(()=>{const id=document.querySelector('#hoja [name=pos]').value;return [document.querySelector('#hoja [name=imp]').value, centTexto(estadoAlDia(S).v[id].val)]})()")
        ok("4 · al 100 % el importe es todo lo que vale", v[0] == v[1], v)
        await pg.click('#hoja [data-h="modo:mas"]'); await paso()
        h = await J(HOJA); ok("5 · meter más: diferencia y lo puesto", h and "Diferencia" in h and "puesto por ti" in h, h and h[-300:])
        await pg.screenshot(path=SHOT + "3-mas.png")
        await pg.click('#hoja [data-h="modo:caida"]'); await paso()
        h = await J(HOJA); ok("6 · caída del 20 %", h and "Perderías" in h and "20 %" in h, h and h[:300])
        await pg.screenshot(path=SHOT + "4-caida.png")
        await J("cerrarHoja()"); await paso()
        await pg.click('[data-a="maquina"]'); await paso()
        h = await J(HOJA); ok("7 · máquina del tiempo: tres caminos a 5 años", h and "2032" in h and "Prudente" in h and "Optimista" in h, h and h[:250])
        await J("(()=>{const r=document.querySelector('#hoja [name=anios]');r.value=0;r.dispatchEvent(new Event('input',{bubbles:true}))})()"); await paso(100)
        cifra = await J("document.querySelector('.maq-cifra').innerText.replace(/[^0-9,]/g,'')")
        ok("8 · a cero años es tu patrimonio de hoy", int(round(float(cifra.replace(",", ".")) * 100)) == await J("totales(S,estadoAlDia(S)).val"), cifra)
        await pg.click('#hoja [data-h="a:10"]'); await paso(200)
        await pg.screenshot(path=SHOT + "5-maquina.png")
        await J("cerrarHoja()"); await paso()
        await pg.click('[data-a="vida"]'); await paso()
        h = await J(HOJA); ok("9 · sin gasto apuntado, lo pregunta", h and "cuántos meses" in h, h and h[:200])
        await pg.fill('#hoja [name="gasto"]', "1.500"); await pg.click('#hoja [type="submit"]'); await paso()
        h = await J(HOJA); meses = await J("mesesDeVida(S).meses")
        ok("10 · un solo número grande: meses de vida", h and await J("document.querySelector('.vida-num b').innerText") == str(meses), (meses, h and h[:250]))
        await pg.screenshot(path=SHOT + "6-vida.png")
        await J("cerrarHoja()"); await paso()
        await J("ACC.borradorRenta('2026')"); await paso()
        h = await J(HOJA)
        ok("11 · borrador con la venta", h and "MSCI World" in h and "Ganancia" in h and "450,00" in h, h and h[:400])
        await pg.screenshot(path=SHOT + "7-renta.png")
        await J("navigator.canShare = undefined; 0")
        async with pg.expect_download() as dl: await pg.click('#hoja [data-h="archivo"]')
        csv = open(await (await dl.value).path(), encoding="utf-8-sig").read()
        ok("12 · la hoja de cálculo trae la venta", "MSCI World;" in csv and "450,00" in csv, csv[:200])
        ok("13 · visto el borrador, la tarea desaparece", not await J("tareasInicio().some(t=>t.accion==='borradorRenta:2026')"))
        ok("14 · ninguna prueba cambió tus datos", await J("JSON.stringify([S.posiciones,S.cortes,S.movimientos,S.ingresos,S.objetivos])") == antes)
        ok("15 · sin errores", not errs, errs[:4])
        await b.close()
    print("%d bien, %d mal" % (sum(1 for r in res if r[1]), sum(1 for r in res if not r[1])))
if __name__ == "__main__": asyncio.run(main())
