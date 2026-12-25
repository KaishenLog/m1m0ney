#!/usr/bin/env python3
"""2.6 · pruebas de «El patio» (Playwright, 390×844). Servir /home/claude/site en :8765."""
import asyncio, json, os
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json"))
FECHA = os.environ.get("FECHA", "2026-11-23T10:00:00")
SHOT = "/home/claude/rev/patio/"
res = []
def ok(n, cond, det=""): res.append((n, bool(cond), det)); print(("✓ " if cond else "✗ ") + n + (" · " + str(det)[:200] if det != "" else ""))

async def nueva(b, demo=DEMO, hoy_visto=True, reducir=False, cerrojo=False):
    c = await b.new_context(viewport={"width": 390, "height": 844}, locale="es-ES", has_touch=True, reduced_motion="reduce" if reducir else "no-preference")
    await c.clock.install(time=FECHA)
    d = json.loads(json.dumps(demo)); d["settings"]["entradaVista"] = "2.20.0"
    ini = "if(!sessionStorage.getItem('t')){sessionStorage.setItem('t',1);localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(d)) + ");"
    if hoy_visto: ini += "localStorage.setItem('m1m0ney2.ultimaApertura', '" + FECHA[:10] + "');"
    ini += "}"
    await c.add_init_script(ini)
    pg = await c.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:200])); pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:200]))
    if cerrojo:
        await pg.goto(URL); await pg.wait_for_timeout(900)
        await pg.evaluate("(async()=>{const salt=azar(16);const h=await hashPin('123456',salt,1000);cerrojoGuardar({pin:{salt:b64(salt),hash:h,iter:1000},minutos:5});localStorage.removeItem('m1m0ney2.ultimaApertura');})()")
        await pg.wait_for_timeout(300)
        await pg.goto(URL)
    else:
        await pg.goto(URL)
    return c, pg, errs

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        todos_errs = []

        # ---------- La entrada sigue siendo la cinemática de siempre ----------
        c, pg, errs = await nueva(b, hoy_visto=False); J = pg.evaluate
        await pg.wait_for_timeout(2000)
        r = await J("[!!document.getElementById('patio'), !!document.getElementById('cine')]")
        ok("1 · la primera apertura del día entra con la cinemática de siempre, no con el patio", not r[0] and r[1], r)
        await pg.wait_for_timeout(6000)
        ok("2 · al acabar la entrada no se abre el campo", not await J("!!document.getElementById('patio')"))
        await J("abrirCampo({corta:false}); 0"); await pg.wait_for_timeout(1200)
        r = await J("[!!document.getElementById('patio'), PATIO&&PATIO.fase, document.querySelector('#app').inert]")
        ok("3 · la animación completa del campo (↻) arranca y deja la app inerte debajo", r[0] and r[1] == "secuencia" and r[2], r)
        await pg.mouse.click(195, 420); await pg.wait_for_timeout(500)
        ok("4 · un toque durante la animación la salta al momento", await J("PATIO&&PATIO.fase") == "fin")
        await pg.wait_for_timeout(500)
        r = await J("""(()=>{const e=PATIO.e, uc=ultimoCorte(S), t=totales(S,uc).val;
          const inv=S.posiciones.filter(p=>!p.practica&&!esParado(S,p)).reduce((a,p)=>a+((uc.v[p.id]||{}).val||0),0);
          const par=S.posiciones.filter(p=>!p.practica&&esParado(S,p)).reduce((a,p)=>a+((uc.v[p.id]||{}).val||0),0);
          return [e.patrimonio, t, e.valorEn(e.N-1), inv, e.parado, par, e.pos.some(p=>S.posiciones.find(q=>q.id===p.id).practica), document.querySelectorAll('.pt-foco').length, PATIO.d.gasto, PATIO.d.pozo]})()""")
        ok("5 · el campo dice la verdad: patrimonio, árboles (inversiones) y lago (dinero parado) cuadran al céntimo; sin gasto apuntado no se inventa el ahorro", r[0] == r[1] and r[2] == r[3] and r[4] == r[5] and not r[6] and r[7] > 5 and r[8] is None and r[9] == 0, r)
        await pg.click('#patio [data-pt="cerrar"]'); await pg.wait_for_timeout(500)
        r = await J("[!!document.getElementById('patio'), document.querySelector('#app').inert, document.body.classList.contains('con-patio'), PATIO]")
        ok("6 · × cierra el campo y devuelve la app (sin inert, sin restos)", not r[0] and not r[1] and not r[2] and r[3] is None, r)
        todos_errs += errs; await c.close()

        # ---------- Campo desde Patrimonio, paneles, gasto ----------
        c, pg, errs = await nueva(b); J = pg.evaluate
        await pg.wait_for_timeout(800)
        ok("7 · un día ya visto no hay entrada larga", not await J("!!document.getElementById('patio')"))
        await J("irA('patrimonio','resumen'); 0"); await pg.wait_for_timeout(500)
        await pg.click('[data-a="campo"]'); await pg.wait_for_timeout(2600)
        r = await J("[!!document.getElementById('patio'), PATIO&&PATIO.op.corta, PATIO&&PATIO.fase]")
        ok("8 · Patrimonio › Campo abre la versión corta (1,8 s) y queda en reposo", r[0] and r[1] and r[2] == "fin", r)
        focos = await J("Array.from(document.querySelectorAll('.pt-foco')).map(b=>b.getAttribute('aria-label'))")
        async def abre(pref):
            i = next(k for k, f in enumerate(focos) if f.startswith(pref))
            await J(f"document.querySelectorAll('.pt-foco')[{i}].click()"); await pg.wait_for_timeout(600)
            return await J("[document.querySelector('#hoja h2').textContent, getComputedStyle(document.querySelector('#hoja')).zIndex, document.querySelector('#hoja form').innerText]")
        r = await abre("Gastos")
        ok("9 · tocar «Gastos» abre su panel por encima del campo, con el botón para apuntarlo", "Gastos" in r[0] and int(r[1]) > 50 and "Apuntar el gasto" in r[2], r[:2])
        await pg.click('#hoja [data-h="gasto"]'); await pg.wait_for_timeout(500)
        await pg.fill('#hoja input[name="gasto"]', "mil"); await pg.click('#hoja button[type="submit"]'); await pg.wait_for_timeout(400)
        r = await J("[JSON.stringify(S.gastos), document.querySelector('#aviso').textContent]")
        ok("10 · un gasto mal escrito no se guarda y lo dice", r[0] == "{}" and "importe" in r[1], r)
        await pg.fill('#hoja input[name="gasto"]', "1.950,50"); await pg.click('#hoja button[type="submit"]'); await pg.wait_for_timeout(2800)
        r = await J("(()=>{const d=PATIO.d;return [JSON.stringify(S.gastos), d.entra, d.gasto, d.abono, d.pozo, d.entra-d.gasto===d.abono+d.pozo, PATIO.fase]})()")
        ok("11 · «1.950,50» se guarda en céntimos y el campo se rehace: ingresos − gasto = invertido + al lago", r[0] == '{"2026-10":195050}' and r[2] == 195050 and r[5] and r[6] == "fin", r)
        await pg.screenshot(path=SHOT + "t-gasto.png")
        focos = await J("Array.from(document.querySelectorAll('.pt-foco')).map(b=>b.getAttribute('aria-label'))")
        r = await abre("MSCI")
        ok("12 · tocar un árbol enseña sus cifras (vale, pusiste, del mercado) y lleva a su ficha", "MSCI" in r[0] and "Vale" in r[2] and "Aportado" in r[2] and "Ver ficha" in r[2], r[0])
        await pg.click('#hoja [data-h="ficha"]'); await pg.wait_for_timeout(600)
        ok("13 · «Ver ficha» abre la ficha de la posición encima del campo", "MSCI" in await J("document.querySelector('#hoja h2').textContent") and await J("!!document.getElementById('patio')"))
        await J("cerrarHoja()"); await pg.wait_for_timeout(500)
        r = await abre("Familia")
        await pg.wait_for_timeout(400)
        r2 = await J("(()=>{const c=document.querySelector('#hoja canvas[data-parcela]');return c?[c.width,c.height]:null})()")
        ok("14 · tocar un bancal abre la vista de lado de la familia (canvas dibujado)", r2 and r2[0] > 300 and r2[1] > 200, [r[0], r2])
        await pg.screenshot(path=SHOT + "t-parcela.png")
        await J("cerrarHoja()"); await pg.wait_for_timeout(500)
        # Recorrer el tiempo
        await J("(()=>{const r=document.querySelector('#patio input[type=range]');r.value=10;r.dispatchEvent(new Event('input'))})()"); await pg.wait_for_timeout(700)
        r = await J("[PATIO.k, document.querySelector('#patio .pt-k').textContent, document.querySelector('#patio .pt-cifra').textContent, eur(PATIO.e.valorEn(10))]")
        ok("15 · la barra del tiempo lleva el campo a otro mes y la cabecera dice lo invertido entonces", r[0] == 10 and "Inversiones en" in r[1] and r[2] == r[3], r)
        # Reproducir la historia
        await pg.click('#patio [data-pt="play"]'); await pg.wait_for_timeout(1500)
        k1 = await J("PATIO.k"); await pg.click('#patio [data-pt="play"]'); await pg.wait_for_timeout(300)
        ok("16 · ▶ hace crecer el campo mes a mes y ‖ lo para", k1 > 10 and not await J("PATIO.repro"), k1)
        todos_errs += errs; await c.close()

        # ---------- Ajustes del patio ----------
        c, pg, errs = await nueva(b); J = pg.evaluate
        await pg.wait_for_timeout(800)
        antes = await J("(()=>{const t=totales(S,ultimoCorte(S));return [t.val,t.inv]})()")
        await J("ACC.patioAjustes(); 0"); await pg.wait_for_timeout(500)
        cuentas = await J("Array.from(document.querySelectorAll('#hoja [data-h^=\"fondo:\"]')).map(b=>[b.dataset.h,b.innerText])")
        ok("17 · Ajustes › El patio ofrece «Ninguna» y tus cuentas de dinero parado como fondo", len(cuentas) >= 2 and cuentas[0][0] == "fondo:", cuentas)
        fid = cuentas[1][0][6:]
        await pg.fill('#hoja input[name="tam_0"]', "abc"); await pg.click(f'#hoja [data-h="fondo:{fid}"]'); await pg.wait_for_timeout(400)
        r = await J("[document.querySelector('#hoja input[name=tam_0]').value, !!document.querySelector('#hoja [data-h=\"fondo:" + fid + "\"] svg')]")
        ok("18 · elegir la cuenta no borra lo que ya habías escrito", r[0] == "abc" and r[1], r)
        await pg.click('#hoja button[type="submit"]'); await pg.wait_for_timeout(400)
        r = await J("[!!document.querySelector('#hoja input[name=tam_0].mal'), document.querySelector('#hoja [role=alert]')&&document.querySelector('#hoja [role=alert]').textContent, S.settings.patio]")
        ok("19 · un importe mal escrito marca el campo, explica el formato y no guarda nada", r[0] and r[1] and r[2] is None, r)
        await pg.fill('#hoja input[name="tam_0"]', "3.000"); await pg.fill('#hoja input[name="tam_1"]', "2.000"); await pg.click('#hoja button[type="submit"]'); await pg.wait_for_timeout(400)
        r = await J("[document.querySelector('#hoja [role=alert]')&&document.querySelector('#hoja [role=alert]').textContent, S.settings.patio]")
        ok("20 · tamaños que no van de menor a mayor: no se guardan y lo explica", r[0] and "menor a mayor" in r[0] and r[1] is None, r)
        await pg.fill('#hoja input[name="tam_0"]', "1.000"); await pg.fill('#hoja input[name="tam_1"]', "5.000,50"); await pg.fill('#hoja input[name="meses"]', "4"); await pg.fill('#hoja input[name="ben_0"]', "2,5")
        await pg.click('#hoja button[type="submit"]'); await pg.wait_for_timeout(500)
        r = await J("[JSON.stringify(S.settings.patio), JSON.stringify(PatioMotor.ajustes()), JSON.parse(localStorage.getItem('m1m0ney2.v1')).settings.patio]")
        sp = json.loads(r[0]) if r[0] else {}
        ok("21 · los ajustes válidos se guardan (fondo, meses, tamaños en céntimos, %) y el motor los usa", sp.get("fondoId") == fid and sp.get("meses") == 4 and sp["aj"]["tam"][:2] == [100000, 500050] and sp["aj"]["ben"][0] == 2.5 and r[2] and json.loads(r[1])["tam"][1] == 500050, r[0])
        despues = await J("(()=>{const t=totales(S,ultimoCorte(S));return [t.val,t.inv]})()")
        ok("22 · invariante: los ajustes del patio no cambian ni el patrimonio ni lo aportado", antes == despues, [antes, despues])
        await J("abrirCampo({corta:true}); 0"); await pg.wait_for_timeout(2600)
        r = await J("(()=>{const e=PATIO.e, uc=ultimoCorte(S);return [e.sinFondo, e.deposito[e.N-1], (uc.v[S.settings.patio.fondoId]||{}).val, e.mesesObjetivo, e.destino]})()")
        ok("23 · con fondo elegido, el tanque es el saldo de esa cuenta y el objetivo, los meses elegidos", r[0] is False and r[1] == r[2] and r[3] == 4 and r[4] in ("tanque", "lago"), r)
        await J("cerrarCampo(true); 0")
        await J("ACC.patioAjustes(); 0"); await pg.wait_for_timeout(400)
        await pg.click('#hoja [data-h="serie"]'); await pg.wait_for_timeout(300)
        r = await J("[document.querySelector('#hoja input[name=tam_0]').value, document.querySelector('#hoja input[name=ben_0]').value, !!document.querySelector('#hoja [data-h=\"fondo:" + fid + "\"] svg')]")
        ok("24 · «Valores de serie» repone los tamaños y porcentajes sin tocar el fondo elegido", r[0] == "1.500" and r[1] == "5" and r[2], r)
        await J("cerrarHoja()")
        # Copia de ida y vuelta (CSV): gastos y ajustes del patio viajan; el cerrojo no
        await J("S.gastos={'2026-10':195050,'2026-09':180000}; guardar(); 0")
        r = await J("""(()=>{const a=exportarCSVs(S), m={}; a.forEach(x=>m[x.nombre]=x.texto); const S2=importarCSVs(m); sanear(S2);
          return [JSON.stringify(S2.gastos), JSON.stringify(S2.settings.patio)===JSON.stringify(S.settings.patio), a.some(x=>/cerrojo/i.test(x.texto))]})()""")
        ok("25 · la copia lleva el gasto de cada mes y los ajustes del patio, y nunca el cerrojo", r[0] == '{"2026-10":195050,"2026-09":180000}' and r[1] and not r[2], r)
        r = await J("(()=>{const x=JSON.parse(JSON.stringify(S)); x.gastos={'2026-10':'12','mal':5,'2026-11':-3,'2026-08':NaN}; sanear(x); return JSON.stringify(x.gastos)})()")
        ok("26 · al cargar datos raros, el gasto se sanea (solo meses válidos e importes ≥ 0)", r == '{"2026-10":12}', r)
        todos_errs += errs; await c.close()

        # ---------- La altura es proporcional a lo que vale (2.9.2) ----------
        c, pg, errs = await nueva(b); J = pg.evaluate
        await pg.wait_for_timeout(800)
        async def alturas(aj):
            await J("S.settings.patio=" + json.dumps({"fondoId": None, "meses": 6, "aj": aj}) + "; abrirCampo({corta:true}); 0"); await pg.wait_for_timeout(2700)
            r = await J("Object.fromEntries(PATIO.m.cajas.map(b=>[PATIO.e.pos.find(q=>q.id===b.id).et, Math.round(b.h)]))"); await J("cerrarCampo(true); 0"); return r
        base_aj = {"ben": [5, 15, 30, 60], "per": [5, 15, 30, 50], "tope": 0}
        serie_h = await alturas(dict(base_aj, tam=[150000, 600000, 1800000]))
        grandes = await alturas(dict(base_aj, tam=[5000000, 10000000, 20000000]))
        pequenos = await alturas(dict(base_aj, tam=[10000, 20000, 30000]))
        sin_tope = await alturas(dict(base_aj, tam=[150000, 600000, 1000000]))
        tope = await alturas(dict(base_aj, tam=[150000, 600000, 1000000], tope=2000000))
        ok("32 · 2.9.2: la altura no depende del baremo (escalones altos o bajos, mismas alturas) y crece con lo que vale",
           all(grandes[k] == serie_h[k] == pequenos[k] for k in ("Plan de pensiones", "S&P 500", "MSCI World")) and serie_h["MSCI World"] > serie_h["Plan de pensiones"] > serie_h["S&P 500"], [serie_h, grandes, pequenos])
        ok("33 · la altura máxima: con tope en 20.000 €, el plan (13.936 €) y el ETF (11.980 €) crecen hacia el techo y el MSCI (36.620 €) no pasa de él",
           tope["Plan de pensiones"] > sin_tope["Plan de pensiones"] and tope["ETF S&P 500 (dólares)"] > sin_tope["ETF S&P 500 (dólares)"] and tope["MSCI World"] == sin_tope["MSCI World"], [sin_tope, tope])
        todos_errs += errs; await c.close()

        # ---------- Intereses: cuentan como ingreso ----------
        d = json.loads(json.dumps(DEMO))
        fa = next((f for f in d["fuentes"] if f.get("ahorro")), None)
        if not fa:
            fa = {"id": "fu-int", "nombre": "Intereses", "ahorro": True}; d["fuentes"].append(fa)
        parado = next(p for p in d["posiciones"] if any(t["id"] == p["tipoId"] and t.get("parado") for t in d["tipos"]))
        d["ingresos"].append({"id": "i-test", "date": "2026-10-20", "sourceId": fa["id"], "posId": parado["id"], "net": 4321, "gross": 5335, "ret": 19})
        c, pg, errs = await nueva(b, demo=d); J = pg.evaluate
        await pg.wait_for_timeout(800)
        r = await J("(()=>{const e=escenarioPatio(S), x=datosPatio(S,e);return [x.entra, x.agua, JSON.stringify(x.intereses), JSON.stringify(x.ingresos)]})()")
        ok("27 · los intereses suman a lo que entra y se ven aparte (agua)", r[1] >= 4321 and r[0] >= 260000 + 4321 and "4321" in r[2], r)
        todos_errs += errs; await c.close()

        # ---------- Reducir movimiento ----------
        c, pg, errs = await nueva(b, reducir=True); J = pg.evaluate
        await pg.wait_for_timeout(800)
        await J("abrirCampo({corta:true}); 0"); await pg.wait_for_timeout(250)
        ok("28 · con «reducir movimiento», el campo aparece ya en reposo, sin animación de entrada", await J("PATIO&&PATIO.fase") == "fin" and await J("PATIO.m.reducir"))
        todos_errs += errs; await c.close()

        # ---------- Cerrojo con el campo abierto ----------
        c, pg, errs = await nueva(b, cerrojo=True); J = pg.evaluate
        await pg.wait_for_timeout(9000)
        r = await J("[!!document.getElementById('patio'), !!document.getElementById('cerrojo')]")
        ok("29 · con cerrojo, la entrada no abre el campo y el cerrojo aparece", not r[0] and r[1], r)
        for d_ in "123456":
            await J(f"(()=>{{const b=[...document.querySelectorAll('#cerrojo button')].find(x=>x.textContent.trim()==='{d_}');b&&b.click()}})()"); await pg.wait_for_timeout(120)
        await pg.wait_for_timeout(1500)
        await J("abrirCampo({corta:true}); 0"); await pg.wait_for_timeout(2600)
        await J("cerrar({auto:true}); 0"); await pg.wait_for_timeout(600)
        r = await J("[document.getElementById('patio').inert, !!document.getElementById('cerrojo')]")
        ok("30 · si el cerrojo se cierra con el campo abierto, el campo queda tapado e inerte", r[0] and r[1], r)
        for d_ in "123456":
            await J(f"(()=>{{const b=[...document.querySelectorAll('#cerrojo button')].find(x=>x.textContent.trim()==='{d_}');b&&b.click()}})()"); await pg.wait_for_timeout(120)
        await pg.wait_for_timeout(1500)
        r = await J("[!!document.getElementById('cerrojo'), document.getElementById('patio').inert, document.querySelector('#app').inert]")
        ok("31 · al abrir el cerrojo, el campo vuelve a responder y la app sigue inerte debajo", not r[0] and not r[1] and r[2], r)
        todos_errs += errs; await c.close()

        # ---------- Sin fotos: la cinemática de siempre ----------
        d = json.loads(json.dumps(DEMO)); d["cortes"] = []
        c, pg, errs = await nueva(b, demo=d, hoy_visto=False); J = pg.evaluate
        await pg.wait_for_timeout(2300)
        r = await J("[!!document.getElementById('patio'), !!document.getElementById('cine')]")
        ok("34 · sin ninguna foto del mes no hay campo que enseñar: entra la cinemática de siempre", not r[0] and r[1], r)
        todos_errs += errs; await c.close()

        ok("35 · sin errores en la consola", not todos_errs, todos_errs[:5])
        await b.close()
    bien = sum(1 for x in res if x[1]); print("\n%d de %d bien" % (bien, len(res)))

asyncio.run(main())
