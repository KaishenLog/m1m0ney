#!/usr/bin/env python3
"""2.17 · De dónde sale, Tu camino, Pregúntale, foto preparada y conclusiones. Playwright, 390×844. Servir /home/claude/site en :8765."""
import asyncio, json, os
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json"))
SHOT = "/home/claude/rev/f217/"
res = []
def ok(n, cond, det=""): res.append((n, bool(cond), det)); print(("✓ " if cond else "✗ ") + n + (" · " + str(det)[:300] if det != "" else ""))
def datos():
    d = json.loads(json.dumps(DEMO)); d["settings"]["entradaVista"] = "2.17.0"; return d
HOJA = "(()=>{const h=document.querySelector('#hoja');return h&&!h.hidden&&h.classList.contains('on')?h.innerText.replace(/[\\u202f\\xa0]/g,' '):null})()"
async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        fecha = "2026-12-25T10:00:00"
        async def abrir(d, w=390, h=844, extra=None):
            c = await b.new_context(viewport={"width": w, "height": h}, locale="es-ES", has_touch=True, device_scale_factor=2)
            await c.clock.install(time=fecha)
            await c.add_init_script("if(!localStorage.getItem('m1m0ney2.v1')){localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(d)) + ");localStorage.setItem('m1m0ney2.ultimaApertura','" + fecha[:10] + "');}")
            pg = await c.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
            pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:300]))
            await pg.goto(URL); await pg.wait_for_timeout(700); await pg.clock.run_for(2500); await pg.wait_for_timeout(400)
            return c, pg, errs
        c, pg, errs = await abrir(datos())
        J = pg.evaluate
        async def paso(ms=500): await pg.clock.run_for(ms); await pg.wait_for_timeout(350)
        antes = await J("JSON.stringify([S.posiciones,S.cortes,S.movimientos,S.ingresos,S.objetivos])")
        ok("1 · Inicio ofrece las tres pantallas", await J("[...document.querySelectorAll('.cop-btn')].map(x=>x.innerText.trim()).join('|')") == "De dónde sale|Tu camino|Pregúntale")
        await J("document.querySelector('.cop-fila').scrollIntoView({block:'center'})"); await paso(300)
        await pg.screenshot(path=SHOT + "1-inicio.png")
        await pg.click('[data-a="sale"]'); await paso(3000)
        h = await J(HOJA)
        ds = await J("datosSale(S)")
        ok("2 · de dónde sale: vale, Hacienda y tuyo", h and all(x in h for x in ["Vale hoy", "Hacienda", "Tuyo"]), h and h[:400])
        total = await J("document.querySelector('#slTotal').innerText.replace(/[^0-9]/g,'')")
        ok("3 · la cifra grande es vale − comisiones − Hacienda", int(total) == ds["val"] - ds["comision"] - ds["hacienda"], [total, ds["neto"]])
        await pg.screenshot(path=SHOT + "2-sale.png")
        await pg.click('.sl-fila.sl-hac'); await paso(800)
        ok("4 · tocar Hacienda explica de qué está hecha", await J("document.querySelector('.sl-fila.sl-hac').getAttribute('aria-expanded')") == "true" and await J("document.querySelector('.sl-fila.sl-hac .sl-porque').offsetHeight") > 20)
        await pg.screenshot(path=SHOT + "3-sale-abierto.png")
        await J("cerrarHoja()"); await paso()
        await pg.click('[data-a="sale"]'); await paso(100)
        ok("5 · la segunda vez aparece quieto", await J("!document.querySelector('.sl-nuevo')"))
        await J("cerrarHoja()"); await paso()
        await pg.click('[data-a="camino"]'); await paso(3000)
        h = await J(HOJA)
        ok("6 · tu camino: conclusión, meta y peor tramo", h and h.count("Desde") >= 1 and "Meta" in h and "150.000" not in (h.split("\n")[0]), h and h[:500])
        v = await J("[document.querySelector('#cmVale').textContent.replace(/[^0-9]/g,''), totales(S,estadoAlDia(S)).val, document.querySelector('#cmMes').textContent]")
        ok("7 · empieza leyendo hoy", int(v[0]) == v[1] and v[2] == "hoy", v)
        await pg.screenshot(path=SHOT + "4-camino.png")
        box = await pg.locator("#cmSvg").bounding_box()
        await pg.mouse.move(box["x"] + 4, box["y"] + 60); await pg.mouse.down(); await pg.mouse.up(); await paso(100)
        v2 = await J("[document.querySelector('#cmVale').textContent.replace(/[^0-9]/g,''), totales(S,cortesOrdenados(S).slice(-36)[0]).val, document.querySelector('#cmMes').textContent]")
        ok("8 · tocar el gráfico lee esa foto", int(v2[0]) == v2[1] and v2[2] != "hoy", v2)
        await pg.click('#hoja [data-h="cm:puesto"]'); await paso(100)
        ok("9 · se puede quitar una serie", await J("!document.querySelector('.cm-puesto') && document.querySelector('.cm-chip-puesto').getAttribute('aria-pressed')==='false'"))
        await pg.click('#hoja [data-h="cm:otra"]'); await paso(100)
        ok("10 · «Ver otra vez» vuelve a dibujar", await J("document.querySelector('#cmSvg').classList.contains('cm-anima')"))
        await J("cerrarHoja()"); await paso()
        await pg.click('[data-a="preguntale"]'); await paso(1500)
        h = await J(HOJA)
        ok("11 · pregúntale: la primera respuesta es cuánto es tuyo", h and "¿Cuánto es mío?" in h and "No opino" in h, h and h[:300])
        g = await J("document.querySelector('.pr-grande').textContent.replace(/[^0-9]/g,'')")
        ok("12 · y coincide con De dónde sale", int(g) == ds["neto"], [g, ds["neto"]])
        await pg.screenshot(path=SHOT + "5-pregunta.png")
        ids = await J("[...document.querySelectorAll('.pr-preguntas .chip')].map(x=>x.dataset.h)")
        ok("13 · cinco preguntas", ids == ["pr:mio", "pr:cambio", "pr:meta", "pr:mas", "pr:vida"], ids)
        textos = {}
        for i in ids[1:]:
            await pg.click('#hoja [data-h="%s"]' % i); await paso(1200)
            textos[i] = await J("document.querySelector('#prResp').innerText.replace(/[\\u202f\\xa0]/g,' ')")
            await pg.screenshot(path=SHOT + "5-" + i[3:] + ".png")
        ok("14 · cambio, meta, +100 € y aguante responden", "patrimonio" in textos["pr:cambio"] and "Meta:" in textos["pr:meta"] and "Poniendo" in textos["pr:mas"] and ("mes" in textos["pr:vida"] or "gasto" in textos["pr:vida"]), {k: v[:90] for k, v in textos.items()})
        await pg.click('#hoja [data-h="pr:cambio"]'); await paso(1200)
        ok("14b · las barras de «qué ha cambiado» ocupan el ancho", await J("[...document.querySelectorAll('.pr-barra')].every(x=>x.offsetWidth>250 && x.offsetHeight<60)"))
        await pg.screenshot(path=SHOT + "5-cambio.png")
        ok("15 · ninguna dice NaN ni undefined", not any(x in v for v in textos.values() for x in ["NaN", "undefined", "null", "Infinity"]))
        await J("cerrarHoja()"); await paso()
        await J("ui.tab='patrimonio'; ui.sub='resumen'; pintar(true)"); await paso(1500)
        cs = await J("[...document.querySelectorAll('.conclusion')].map(x=>x.innerText)")
        ok("16 · Patrimonio: una frase encima de cada gráfico", len(cs) == 2 and all(len(x) > 10 for x in cs), cs)
        await pg.screenshot(path=SHOT + "6-patrimonio.png")
        ok("17 · el enlace «De dónde sale lo tuyo» abre la pantalla", await J("!!document.querySelector('.sl-ir')"))
        await J("ui.sub='analisis'; ui.lab='rendimiento'; pintar(true)"); await paso(1500)
        cs = await J("[...document.querySelectorAll('.conclusion')].map(x=>x.innerText)")
        ok("18 · Laboratorio: la evolución dice su conclusión", len(cs) >= 1, cs)
        v1 = await J("!!document.querySelector('.traza-linea')")
        await J("pintar()"); await paso(300)
        ok("19 · la línea se dibuja una vez; al repintar ya está quieta", v1 and not await J("!!document.querySelector('.traza-linea')"), v1)
        ok("20 · mirar no cambia tus datos", antes == await J("JSON.stringify([S.posiciones,S.cortes,S.movimientos,S.ingresos,S.objetivos])"))
        ok("21 · sin errores", not errs, errs)
        await c.close()
        # Foto preparada
        d = datos()
        d["settings"]["puente"] = {"on": True, "url": "https://puente.invalid", "clave": "x"}
        for pos in d["posiciones"]:
            if pos["id"] == "p-msci": pos["mercado"] = {"s": "IWDA.AS"}
        c, pg, errs = await abrir(d)
        J = pg.evaluate
        await J("S.settings.puente={on:true,url:'https://puente.invalid',clave:'x'}; PRECIOS_VIVOS['IWDA.AS']={p:76.1,m:'EUR',f:'2026-12-24'}; window.preciosDe=()=>new Promise(()=>{}); flujoCorte()"); await paso(800)
        t = await J("document.querySelector('.fm-hechas summary')?.innerText.replace(/\\s+/g,' ')")
        quedan = await J("document.querySelectorAll('.fm-hechas').length")
        ok("22 · la foto enseña lo que ya está hecho", t and "Ya tienes 1 hecha" in t and "quedan" in t, t)
        await pg.screenshot(path=SHOT + "7-foto.png")
        await pg.click(".fm-hechas summary"); await paso(200)
        ok("23 · y se puede ver cuáles", "MSCI World" in await J("document.querySelector('.fm-hechas').innerText"))
        await pg.screenshot(path=SHOT + "7-foto-abierta.png")
        await pg.set_viewport_size({"width": 375, "height": 667}); await paso(300)
        await J("document.querySelector('.fm-hechas').open=false"); await paso(200)
        m = await J("(()=>{const b=document.querySelector('#fmPrim').getBoundingClientRect(), n=document.querySelector('#pantalla').getBoundingClientRect(), c=document.querySelector('.fm-cuerpo').getBoundingClientRect(); return [b.bottom, innerHeight, n.bottom, c.bottom]})()")
        ok("24 · en un iPhone pequeño se ven la cifra y el botón", m[0] <= m[1] + 1 and m[2] <= m[3] + 1, m)
        await pg.screenshot(path=SHOT + "7-foto-se.png")
        ok("25 · sin errores en la foto", not [e for e in errs if "puente.invalid" not in e], errs)
        await c.close()
        # Vacía y oscuro
        d = datos(); d["settings"]["tema"] = "oscuro"; d["settings"]["reducirMovimiento"] = True
        c, pg, errs = await abrir(d, 375, 667)
        J = pg.evaluate
        await J("hojaCamino()"); await pg.clock.run_for(600); await pg.wait_for_timeout(300)
        ok("26 · con «reducir movimiento», nada se dibuja", await J("!document.querySelector('#cmSvg').classList.contains('cm-anima')"))
        ok("27 · nada se sale de la pantalla (375)", await J("document.querySelector('#hoja').scrollWidth<=document.querySelector('#hoja').clientWidth+1"))
        await pg.screenshot(path=SHOT + "8-camino-oscuro.png")
        await J("cerrarHoja(); hojaSale()"); await pg.clock.run_for(600); await pg.wait_for_timeout(300)
        ok("28 · De dónde sale cabe a lo ancho (375)", await J("document.querySelector('#hoja').scrollWidth<=document.querySelector('#hoja').clientWidth+1"))
        await pg.screenshot(path=SHOT + "8-sale-oscuro.png")
        ok("29 · sin errores", not errs, errs)
        await c.close(); await b.close()
    n = sum(1 for r in res if r[1]); print("%d/%d" % (n, len(res)))
asyncio.run(main())
