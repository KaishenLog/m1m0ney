#!/usr/bin/env python3
"""2.10.3 · Arreglos pequeños: salto a participaciones, calculadora que recuerda, filas sin «…». Servir /home/claude/site en :8765."""
import asyncio, json, os
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json"))
res = []
def ok(n, c, d=""): res.append(bool(c)); print(("✓ " if c else "✗ ") + n + (" · " + str(d)[:240] if d != "" else ""))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={"width": 390, "height": 844}, locale="es-ES", has_touch=True)
        d = json.loads(json.dumps(DEMO)); d["settings"]["entradaVista"] = "2.11.0"
        await c.add_init_script("if(!localStorage.getItem('m1m0ney2.v1')){localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(d)) + ");}")
        pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await pg.goto(URL); await pg.wait_for_timeout(2500); J = pg.evaluate
        # 1 · salto al campo de participaciones
        await J("flujoMovimiento(null,{verbo:'movi'}); 0"); await pg.wait_for_timeout(300)
        await pg.click('#flujo [data-f="elegir:desde"]'); await pg.wait_for_timeout(250); await pg.click('#hoja [data-h="elegir:p-nom"]'); await pg.wait_for_timeout(250)
        await pg.click('#flujo [data-f="elegir:hacia"]'); await pg.wait_for_timeout(250); await pg.click('#hoja [data-h="elegir:p-msci"]'); await pg.wait_for_timeout(250)
        for k in "300": await pg.click('#flujo [data-f="k:%s"]' % k)
        r = await J("document.querySelector('#flujo [data-f=\"campo:uds\"]').innerText")
        ok("1 · en una compra de una posición con participaciones, el campo sale abierto y dice «Hacen falta»", "Hacen falta" in r, r)
        n0 = await J("S.movimientos.length")
        await pg.click("#apPrim"); await pg.wait_for_timeout(400)
        r = await J("[S.movimientos.length, !!document.querySelector('#flujo .ap-campo.on[data-f=\"campo:uds\"]')]")
        ok("2 · al pulsar sin ellas, no se guarda y el teclado salta solo a participaciones", r == [n0, True], r)
        await pg.click('#flujo [data-f="k:4"]'); await pg.click("#apPrim"); await pg.wait_for_timeout(500)
        r = await J("(()=>{const m=S.movimientos[S.movimientos.length-1];return [S.movimientos.length,m.units,m.amount]})()")
        ok("3 · tecleando 4 y pulsando otra vez, se guarda con sus 4 participaciones", r == [n0 + 1, 4, 30000], r)
        await J("cerrarFlujo(); 0")
        # 4 · calculadora
        await J("irA('patrimonio'); ui.sub='analisis'; ui.lab='calculadora'; pintar(); 0"); await pg.wait_for_timeout(600)
        has = await J("!!document.querySelector('[data-calc=capital]')")
        if has:
            await pg.fill('[data-calc="capital"]', "23.456"); await pg.wait_for_timeout(200)
            await pg.reload(); await pg.wait_for_timeout(2500)
            await J("irA('patrimonio'); ui.sub='analisis'; ui.lab='calculadora'; pintar(); 0"); await pg.wait_for_timeout(600)
            r = await J("document.querySelector('[data-calc=capital]').value")
        else: r = "sin calculadora en pantalla"
        ok("4 · la calculadora recuerda lo que pusiste al volver a abrir la app", r == "23.456", r)
        # 5 · filas sin «…»
        await J("irA('patrimonio'); ui.sub='movimientos'; pintar(); 0"); await pg.wait_for_timeout(600)
        r = await J("[...document.querySelectorAll('.fila .txt strong, .fila .txt small')].filter(e=>getComputedStyle(e).textOverflow==='ellipsis'&&e.scrollWidth>e.clientWidth+1).length")
        ok("5 · en el historial ningún título ni subtítulo de fila se corta con «…»", r == 0, r)
        ok("6 · sin errores en la consola", not errs, errs[:3])
        await b.close()
    print("\n%d de %d bien" % (sum(res), len(res)))
asyncio.run(main())
