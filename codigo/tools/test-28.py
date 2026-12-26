#!/usr/bin/env python3
"""2.8 · Patrimonio reordenado (Resumen, Posiciones, Historial, Laboratorio) y calculadora de interés compuesto (Playwright).
Servir /home/claude/site en :8765."""
import asyncio, json, os
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json")); DEMO["settings"]["entradaVista"] = "2.23.0"
FECHA = os.environ.get("FECHA", "2026-12-08T10:00:00")
res = []
def ok(n, cond, det=""): res.append((n, bool(cond), det)); print(("✓ " if cond else "✗ ") + n + (" · " + str(det)[:220] if det != "" else ""))

# Referencia independiente: mes a mes, rentabilidad anual efectiva, aportación al final de cada mes
def sim(cap, ap, rent, meses, crece=0):
    r = (1 + rent / 100) ** (1 / 12) - 1; v = cap; p = cap; a = ap
    for m in range(1, meses + 1):
        if m > 1 and (m - 1) % 12 == 0: a *= 1 + crece / 100
        v = v * (1 + r) + a; p += a
    return v, p
def eurtxt(e): return f"{round(e):,}".replace(",", ".")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(viewport={"width": 390, "height": 844}, locale="es-ES")
        await c.clock.install(time=FECHA)
        await c.add_init_script("if(!sessionStorage.getItem('t')){sessionStorage.setItem('t',1);localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(DEMO)) + ");localStorage.setItem('m1m0ney2.ultimaApertura','" + FECHA[:10] + "');}")
        pg = await c.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200])); pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:200]))
        J = pg.evaluate
        await pg.goto(URL); await pg.wait_for_timeout(1200)
        antes = await J("(()=>{const t=totales(S,ultimoCorte(S));return [t.val,t.inv]})()")
        await J("irA('patrimonio'); 0"); await pg.wait_for_timeout(400)
        r = await J("[[...document.querySelectorAll('.pag-abrir strong')].map(b=>b.textContent), !!document.querySelector('#cielo .campo-rueda[data-a=campo]')]")
        ok("1 · Patrimonio: Resumen, Posiciones, Historial y Laboratorio; el Campo, en la rueda de la cabecera", r[0] == ["Resumen", "Posiciones", "Historial", "Laboratorio"] and r[1], r)
        await J("ui.lab=null; irA('patrimonio','analisis'); 0"); await pg.wait_for_timeout(500)
        r = await J("[[...document.querySelectorAll('.lab-chips .chip')].map(b=>b.textContent+(b.classList.contains('on')?'*':'')), document.querySelectorAll('[data-a=campo]').length]")
        ok("2 · Laboratorio: Reparto (de entrada), Rendimiento, Calculadora y Hacienda; el Campo solo está en la portada", r[0] == ["Reparto*", "Rendimiento", "Calculadora", "Hacienda"] and r[1] == 0, r)
        # Desvío: faltan/sobran = objetivo × patrimonio − lo que vale
        r = await J("""(()=>{const uc=estadoAlDia(S), t=totales(S,uc).val, o=S.planes[0].objetivo, g=agrupar(S,uc,'familia');
          return g.map(x=>[x.grupo.nombre, Math.round((o[x.grupo.id]||0)/100*t)-x.val]).concat([[...document.querySelectorAll('.lab-desvio .fila')].map(f=>f.innerText.replace(/\\n/g,' | '))])})()""")
        filas = r[-1]; esperado = r[:-1]
        bien = all(any(n in f and (("faltan " + eurtxt(d / 100)) if d > 0 else ("sobran " + eurtxt(-d / 100))) in f.replace(" ", " ").replace(" €", "") for f in filas) for n, d in esperado if abs(d) >= 100)
        ok("3 · el desvío de cada familia (puntos y euros) cuadra con objetivo × patrimonio − lo que vale", bien, filas)
        # Volver a tu reparto: el reparto suma lo que metes y no propone vender
        r = await J("(()=>{const uc=estadoAlDia(S), x=repartoCorrector(S,uc,S.planes[0].objetivo,100000); return [Object.values(x.importe).reduce((a,b)=>a+b,0), Math.min(...Object.values(x.importe)), x.desvAntes, x.desvDespues]})()")
        ok("4 · con 1.000 € el reparto suma exactamente 1.000 €, nunca negativo, y reduce el desvío", r[0] == 100000 and r[1] >= 0 and r[3] < r[2], r)
        await pg.fill('[data-lab="aport"]', "2.000"); await J("document.querySelector('[data-lab=aport]').dispatchEvent(new Event('change'))"); await pg.wait_for_timeout(500)
        r = await J("[ui.labAport, document.querySelector('[data-lab=aport]').value]")
        ok("5 · cambiar lo que metes (2.000) rehace el reparto", r[0] == 200000 and r[1] == "2.000", r)
        r = await J("[document.querySelectorAll('.bloque svg path[stroke-width=\"2\"]').length, agrupar(S,ultimoCorte(S),'familia').length, document.querySelectorAll('.bloque svg line[stroke-dasharray]').length]")
        ok("6 · «En el tiempo»: una línea por familia y su objetivo en discontinua", r[0] == r[1] and r[2] >= 3, r)
        await J("document.querySelector('[data-a=\"labDim:proveedor\"]').click()"); await pg.wait_for_timeout(400)
        r = await J("[document.querySelector('.lab-tabla th').textContent, document.querySelectorAll('.lab-tabla tr').length-1, agrupar(S,estadoAlDia(S),'proveedor').length, !!document.querySelector('.lab-desvio')]")
        ok("7 · por proveedor: tabla con lo que vale y pesa cada uno (sin objetivo, sin desvío)", r[0] == "Proveedor" and r[1] == r[2] and not r[3], r)
        # Calculadora
        await J("document.querySelector('[data-a=\"lab:calculadora\"]').click()"); await pg.wait_for_timeout(500)
        v, pu = sim(10000, 300, 5, 240)
        r = await J("[document.querySelector('.calc-cifra').textContent, document.querySelector('.calc-figs').innerText]")
        ok("8 · de serie: 10.000 € + 300 €/mes al 5 % durante 20 años = " + eurtxt(v) + " € (comprobado aparte)", eurtxt(v) in r[0] and eurtxt(pu) in r[1], r[0])
        inp = pg.locator('[data-calc="aporte"]'); await inp.fill(""); await inp.type("500"); await pg.wait_for_timeout(300)
        v2, _ = sim(10000, 500, 5, 240)
        r = await J("[document.activeElement && document.activeElement.dataset.calc, document.querySelector('.calc-cifra').textContent]")
        ok("9 · al escribir se recalcula sin perder el foco (500 €/mes → " + eurtxt(v2) + " €)", r[0] == "aporte" and eurtxt(v2) in r[1], r)
        await inp.fill("trescientos"); await J("document.querySelector('[data-calc=aporte]').dispatchEvent(new Event('input',{bubbles:true}))"); await pg.wait_for_timeout(200)
        r = await J("document.querySelector('#calcRes [role=alert]') && document.querySelector('#calcRes [role=alert]').textContent")
        ok("10 · una cifra mal escrita lo dice y no inventa resultado", r and "aportación" in r, r)
        await inp.fill("300"); await J("document.querySelector('[data-calc=aporte]').dispatchEvent(new Event('input',{bubbles:true}))")
        # ¿Cuánto tiempo? hasta 100.000 €
        await J("document.querySelector('[data-a=\"calcModo:tiempo\"]').click()"); await pg.wait_for_timeout(400)
        meses = next(m for m in range(1, 1201) if sim(10000, 300, 5, m)[0] >= 10000000 / 100)
        r = await J("document.querySelector('.calc-cifra').textContent")
        a, mm = divmod(meses, 12)
        ok("11 · «¿Cuánto tiempo?» para 100.000 €: " + f"{a} años y {mm} meses", r.startswith(f"{a} años") and (f"{mm} mes" in r if mm else True), r)
        # ¿Cuánto al mes?
        await J("document.querySelector('[data-a=\"calcModo:aporte\"]').click()"); await pg.wait_for_timeout(400)
        r = await J("document.querySelector('.calc-cifra').textContent")
        lo, hi = 0.0, 100000.0
        for _ in range(80):
            q = (lo + hi) / 2
            if sim(10000, q, 5, 240)[0] >= 100000: hi = q
            else: lo = q
        ok("12 · «¿Cuánto al mes?» para 100.000 € en 20 años: " + str(round(hi + 0.005, 2)) + " € (redondeado hacia arriba al céntimo)", eurtxt(hi) in r.replace(" ", " ").split(",")[0].replace(" ", ""), [r, hi])
        # ¿Qué rentabilidad?
        await J("document.querySelector('[data-a=\"calcModo:rent\"]').click()"); await pg.wait_for_timeout(400)
        r = await J("document.querySelector('.calc-cifra').textContent")
        lo, hi = -50.0, 50.0
        for _ in range(80):
            q = (lo + hi) / 2
            if sim(10000, 300, q, 240)[0] >= 100000: hi = q
            else: lo = q
        ok("13 · «¿Qué rentabilidad?» para 100.000 € con 300 €/mes en 20 años: " + f"{hi:.1f}".replace(".", ",") + " %", f"{hi:.1f}".replace(".", ",") in r, [r, hi])
        # Extras: aportación que crece, inflación, Hacienda
        await J("document.querySelector('[data-a=\"calcModo:cuanto\"]').click()"); await pg.wait_for_timeout(400)
        await J("document.querySelector('.calc-mas').open=true"); await pg.wait_for_timeout(100)
        await pg.fill('[data-calc="crece"]', "3"); await J("document.querySelector('[data-calc=crece]').dispatchEvent(new Event('input',{bubbles:true}))"); await pg.wait_for_timeout(200)
        v3, _ = sim(10000, 300, 5, 240, 3)
        r = await J("document.querySelector('.calc-cifra').textContent")
        ok("14 · con la aportación subiendo un 3 % al año: " + eurtxt(v3) + " €", eurtxt(v3) in r, r)
        await J("const x=document.querySelector('[data-calc=hacienda]'); x.checked=false; x.dispatchEvent(new Event('change',{bubbles:true}))"); await pg.wait_for_timeout(200)
        r = await J("document.querySelector('.calc-figs').innerText")
        ok("15 · sin Hacienda desaparece «Tras Hacienda»; «En euros de hoy» sigue", "TRAS HACIENDA" not in r.upper() and "EUROS DE HOY" in r.upper(), r[:120])
        await J("document.querySelector('[data-a=\"calcMis:inv\"]').click()"); await pg.wait_for_timeout(400)
        r = await J("[ui.calc.capital, (()=>{const uc=estadoAlDia(S);return centTexto(filasVisibles(S,uc).filter(r=>!esParado(S,r.pos)).reduce((a,r)=>a+r.val,0)).replace(/,00$/,'')})()]")
        ok("16 · «Mis inversiones» pone tu capital invertido real como capital inicial", r[0] == r[1], r)
        r = await J("[(_arenas[document.querySelector('.calc-arena .arena').dataset.ar]||{d:{c:[]}}).d.c.length, document.querySelectorAll('.calc-tabla tr').length-1]")
        ok("17 · gráfico año a año y tabla con 20 años", r[0] == 20 and r[1] == 20, r)
        # Rendimiento y Hacienda
        await J("document.querySelector('[data-a=\"lab:rendimiento\"]').click()"); await pg.wait_for_timeout(400)
        r1 = await J("[...document.querySelectorAll('.bloque h2')].map(x=>x.textContent)")
        await J("document.querySelector('[data-a=\"lab:hacienda\"]').click()"); await pg.wait_for_timeout(400)
        r2 = await J("[...document.querySelectorAll('.bloque h2')].map(x=>x.textContent)")
        ok("18 · Rendimiento (evolución, proyección, por tipo) y Hacienda (impuesto si vendieras, declaración) en su sitio", "Evolución" in r1 and "Por tipo" in r1 and "Planificador" not in r1 and r2[0] == "Impuesto si vendieras hoy", [r1, r2])
        despues = await J("(()=>{const t=totales(S,ultimoCorte(S));return [t.val,t.inv]})()")
        ok("19 · invariante: mirar y calcular no cambia el patrimonio ni lo aportado", antes == despues, [antes, despues])
        ok("20 · sin errores en la consola", not errs, errs[:4])
        await b.close()
    print("\n%d de %d bien" % (sum(1 for x in res if x[1]), len(res)))

asyncio.run(main())
