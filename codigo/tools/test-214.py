#!/usr/bin/env python3
"""2.14 · Inicio que solo anima lo nuevo y «Qué ha cambiado». Playwright, 390×844. Servir /home/claude/site en :8765."""
import asyncio, json, os, re
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json"))
SHOT = "/home/claude/rev/f214/"
res = []
def ok(n, cond, det=""): res.append((n, bool(cond), det)); print(("✓ " if cond else "✗ ") + n + (" · " + str(det)[:400] if det != "" else ""))
def datos(reducido=False):
    d = json.loads(json.dumps(DEMO)); d["settings"]["entradaVista"] = "2.28.1"; d["settings"]["reducirMovimiento"] = reducido
    for pl in d["plantillas"]: pl.pop("dia", None)
    return d
async def abre(b, reducido=False, fecha="2026-11-20T10:00:00", movimiento="no-preference"):
    c = await b.new_context(viewport={"width": 390, "height": 844}, locale="es-ES", has_touch=True, device_scale_factor=2, reduced_motion=movimiento)
    await c.clock.install(time=fecha)
    await c.add_init_script("if(!localStorage.getItem('m1m0ney2.v1')){localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(datos(reducido))) + ");localStorage.setItem('m1m0ney2.ultimaApertura','" + fecha[:10] + "');}")
    pg = await c.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
    pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:300]))
    await arranca(pg)
    return c, pg, errs
async def arranca(pg):
    await pg.goto(URL); await pg.wait_for_timeout(700)
    await pg.clock.run_for(2500); await pg.wait_for_timeout(400)
CIFRA = "(()=>{const e=document.querySelector('#cifra');return e?e.innerText.replace(/\\s+/g,' ').trim():null})()"
TOTAL = "totales(S,estadoAlDia(S)).val"
FILAS = "[...document.querySelectorAll('.cp-fila')].map(f=>[f.dataset.parte,f.classList.contains('espera'),f.querySelector('b').innerText])"
def cent(t): 
    t = t.replace("\u2212", "-").replace("\xa0", " "); m = re.search(r"[-+]?[\d.]+,\d\d", t); return int(round(float(m.group(0).replace(".", "").replace(",", ".")) * 100))

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c, pg, errs = await abre(b)
        v0 = await pg.evaluate(TOTAL)
        ok("primera visita: sin tarjeta ni chip", await pg.evaluate("!document.querySelector('.cp-nuevo')"))
        ok("primera visita: la cifra es el total", cent(await pg.evaluate(CIFRA)) == v0, (await pg.evaluate(CIFRA), v0))
        ok("con cosas pendientes no dice «Todo al día»", await pg.evaluate("tareasInicio().length>0&&!document.querySelector('.cp-estado')"))
        await pg.screenshot(path=SHOT + "1-primera.png")
        # pasan cosas: un ingreso de 31 € y una compra con 1 € de comisión
        await pg.evaluate("""(()=>{const cta=S.posiciones.find(p=>esParado(S,p)&&p.currency==='EUR'), f=S.posiciones.find(p=>p.id==='p-msci');
          S.movimientos.push({id:'t1',date:'2026-11-20',createdAt:new Date().toISOString(),kind:'in',amount:3100,posId:cta.id,counterId:null,currency:'EUR'});
          const pu=ultimoCorte(S).v['p-msci'].unitPrice;
          S.movimientos.push({id:'t2',date:'2026-11-20',createdAt:new Date().toISOString(),kind:'buy',amount:20000,fee:100,units:pu?20000/pu:undefined,posId:f.id,counterId:cta.id,currency:'EUR'});
          guardar();})()""")
        await pg.clock.fast_forward("05:00:00")
        await pg.goto(URL); await pg.wait_for_selector('#cifra'); 
        v1 = await pg.evaluate(TOTAL)
        ini = await pg.evaluate(CIFRA); filas = await pg.evaluate(FILAS)
        ok("al volver la cifra arranca donde la dejaste", cent(ini) == v0, (ini, v0, v1, filas))
        ok("las filas nuevas aún esperan", filas and all(f[1] for f in filas), filas)
        await pg.screenshot(path=SHOT + "2-llega.png")
        await pg.clock.run_for(1400); await pg.wait_for_timeout(350); await pg.screenshot(path=SHOT + "3-rodando.png")
        await pg.clock.run_for(5000); await pg.wait_for_timeout(700)
        fin = await pg.evaluate(CIFRA); filas = await pg.evaluate(FILAS)
        ok("la cifra termina en el total de hoy", cent(fin) == v1 and 2800 < v1 - v0 <= 3000, (fin, v0, v1))
        ok("las filas suman el cambio", sum(cent(f[2]) for f in filas) == v1 - v0 and not any(f[1] for f in filas), filas)
        chip = await pg.evaluate("document.querySelector('.cp-nuevo').innerText")
        ok("la tarjeta dice desde cuándo", "RATO" in chip.upper(), chip)
        await pg.screenshot(path=SHOT + "4-final.png")
        await pg.evaluate("irA('patrimonio')"); await pg.wait_for_timeout(300); await pg.evaluate("irA('inicio')"); await pg.wait_for_timeout(150)
        filas = await pg.evaluate(FILAS)
        ok("al volver de otra pestaña no se vuelve a animar", cent(await pg.evaluate(CIFRA)) == v1 and not any(f[1] for f in filas), filas)
        await pg.goto(URL); await pg.wait_for_timeout(700); await pg.clock.run_for(1800); await pg.wait_for_timeout(100)
        filas = await pg.evaluate(FILAS)
        ok("al reabrir en la misma visita: ya vista, quieta", cent(await pg.evaluate(CIFRA)) == v1 and filas and not any(f[1] for f in filas), filas)
        await pg.click(".cp-nuevo"); await pg.wait_for_timeout(300); await pg.clock.run_for(1500); await pg.wait_for_timeout(900)
        txt = await pg.evaluate("document.querySelector('#hoja').innerText")
        ok("cascada desde la última visita", "Qué ha cambiado" in txt and "En total" in txt and "+28,81" in txt, txt[:300])
        await pg.screenshot(path=SHOT + "5-cascada.png")
        for r in ("foto", "anio"):
            if await pg.query_selector('#hoja [data-h="r:%s"]' % r):
                await pg.click('#hoja [data-h="r:%s"]' % r); await pg.wait_for_timeout(300); await pg.clock.run_for(1500); await pg.wait_for_timeout(900)
                suma = await pg.evaluate("(()=>{const rs=referenciasCambio().find(x=>x.id==='%s'); const d=cambiosDesde(S,rs.h); return [partesCambio(d).reduce((a,x)=>a+x.cent,0), d.total, d.ahora, partesCambio(d).map(x=>x.id+':'+x.cent)]})()" % r)
                ok("cascada «%s»: las partes suman el total" % r, suma[0] == suma[1] and suma[2] == v1, suma)
                await pg.screenshot(path=SHOT + "6-%s.png" % r)
        ok("sin errores", not errs, errs); await c.close()
        c, pg, errs = await abre(b, movimiento="reduce")
        v0 = await pg.evaluate(TOTAL)
        await pg.evaluate("(()=>{const cta=S.posiciones.find(p=>esParado(S,p)&&p.currency==='EUR');S.movimientos.push({id:'t1',date:'2026-11-20',createdAt:new Date().toISOString(),kind:'in',amount:3100,posId:cta.id,counterId:null,currency:'EUR'});guardar();})()")
        await pg.evaluate("pintar()"); await pg.wait_for_timeout(100)
        filas = await pg.evaluate(FILAS)
        ok("reducir movimiento: todo quieto y correcto", cent(await pg.evaluate(CIFRA)) == v0 + 3100 and not any(f[1] for f in filas) and await pg.evaluate("document.querySelector('.ini-cambio').innerText.includes('+31')"), filas)
        ok("sin errores (reducido)", not errs, errs); await c.close()
        await b.close()
    print("\n%d bien, %d mal" % (sum(1 for r in res if r[1]), sum(1 for r in res if not r[1])))
if __name__ == "__main__": asyncio.run(main())
