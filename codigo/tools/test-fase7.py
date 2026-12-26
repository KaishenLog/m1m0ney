#!/usr/bin/env python3
"""Pruebas de la 2.4 · fase 7 (PDF §7.1), en Playwright a 393×852 sobre la demo.
Uso: servir /home/claude/site en :8765 y ejecutar  python3 tools/test-fase7.py"""
import asyncio, json, sys
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json")); DEMO["settings"]["entradaVista"] = "2.23.0"
res = []
def ok(n, cond, det=""): res.append((n, bool(cond), det)); print(("✓ " if cond else "✗ ") + n + (" · " + str(det) if det else ""))
async def toque(cdp, tipo, pts): await cdp.send("Input.dispatchTouchEvent", {"type": tipo, "touchPoints": [{"x": x, "y": y} for x, y in pts]})
async def nueva(b, reducir=False):
    c = await b.new_context(viewport={"width": 393, "height": 852}, locale="es-ES", has_touch=True, is_mobile=True, reduced_motion="reduce" if reducir else "no-preference")
    await c.grant_permissions(["clipboard-read", "clipboard-write"], origin="http://localhost:8765")
    await c.add_init_script("localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(DEMO)) + "); localStorage.setItem('m1m0ney2.ultimaApertura', new Date().toISOString().slice(0,10));")
    pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    await pg.goto(URL); await pg.wait_for_timeout(2200)
    return c, pg, errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c, pg, errs = await nueva(b); J = lambda s: pg.evaluate(s); cdp = await c.new_cdp_session(pg)
        # 1 · sin doble conteo
        r = await J("(()=>{const g=id=>Math.round(progresoObjetivo(S,porId(S.objetivos,id)).actual);return [g('o-col'),g('o-jap-d'),g('o-150'),totales(S,estadoAlDia(S)).val]})()")
        ok("1 · Colchón cuenta 16.948 € y Japón 3.000 €; el hito cuenta el total", r[0] == 1694825 and r[1] == 300000 and r[2] == r[3], r)
        # 4 · práctica: no cambia patrimonio
        r = await J("(()=>{const u=ultimoCorte(S),t=totales(S,u);return [t.val, !!u.v['p-sim'], Math.round(progresoObjetivo(S,porId(S.objetivos,'o-sim')).actual)]})()")
        ok("4 · la práctica (11.998 €) no suma al patrimonio y su objetivo avanza", r[0] == 10464121 and r[1] and r[2] == 1199800, r)
        # 5 · a mano: no toca el patrimonio
        r = await J("(()=>[Math.round(progresoObjetivo(S,porId(S.objetivos,'o-hucha')).actual), totales(S,estadoAlDia(S)).val])()")
        ok("5 · «Hucha de casa» cuenta 640 € y no toca el patrimonio", r[0] == 64000 and r[1] == 10464121, r)
        # 7 · foto del mes con aviso
        await J("flujoCorte(); 0"); await pg.wait_for_timeout(300)
        await pg.click(".fm-lista"); await pg.wait_for_timeout(250); await pg.click('#hoja [data-h="ir:p-pp"]'); await pg.wait_for_timeout(300)
        prim0 = await J("document.querySelector('#fmPrim').textContent")
        t0 = await J("document.querySelector('.fm-tit b').textContent")
        await toque(cdp, "touchStart", [(320, 330)])
        for k in range(1, 8): await toque(cdp, "touchMove", [(320 - k * 25, 331)]); await pg.wait_for_timeout(16)
        await toque(cdp, "touchEnd", []); await pg.wait_for_timeout(300)
        quieto = t0 == await J("document.querySelector('.fm-tit b').textContent")
        for k in "6950": await pg.click('#flujo [data-f="k:%s"]' % k)
        aviso = await J("!!document.querySelector('#fmAviso .fm-aviso')"); prim1 = await J("document.querySelector('#fmPrim').textContent")
        ok("8 · el botón dice «Igual que antes ›» vacío y «Guardar 6.950 € ›» con cifra; deslizar a la izquierda vacío no avanza", prim0 == "Igual que antes ›" and "Guardar 6.950" in prim1 and quieto, [prim0, prim1, quieto])
        await J("for(let i=0;i<5;i++) document.querySelector('#flujo [data-f=\"k:⌫\"]').click(); 0")
        for k in "13500": await pg.click('#flujo [data-f="k:%s"]' % k)
        sin = not await J("!!document.querySelector('#fmAviso .fm-aviso')")
        await J("for(let i=0;i<5;i++) document.querySelector('#flujo [data-f=\"k:⌫\"]').click(); 0")
        for k in "6950": await pg.click('#flujo [data-f="k:%s"]' % k)
        await J("document.querySelector('#fmPrim').click(); 0"); await pg.wait_for_timeout(200)
        for i in range(30):
            if await J("!!document.querySelector('#flujo [data-f=guardar]')"): break
            await J("document.querySelector('#fmPrim').click(); 0"); await pg.wait_for_timeout(60)
        rev = await J("document.querySelector('.fm-revs') ? document.querySelector('.fm-revs').innerText : ''")
        ok("7 · 6.950 en el plan de pensiones (13.936 €) enseña el aviso y sale en «Revisa antes de guardar»; con 13.500, no (MSCI World ahora va por participaciones)", aviso and sin and "pensiones" in rev, rev[:60])
        await J("cerrarFlujo(); 0")
        # 9 · orden por proveedor
        orden = await J("(()=>{borrarBorradorFoto(); flujoCorte(); const r=[]; document.querySelector('.fm-lista').click(); return 0})()"); await pg.wait_for_timeout(300)
        nombres = await J("[...document.querySelectorAll('#hoja .k, #hoja .fila strong')].map(e=>(e.classList.contains('k')?'#':'')+e.textContent)")
        i = nombres.index("#Mi bróker") if "#Mi bróker" in nombres else -1
        ok("9 · las posiciones de Mi bróker van seguidas", i >= 0 and all(not x.startswith("#") for x in nombres[i + 1:i + 4]), nombres[i:i + 4])
        await J("cerrarHoja(); 0"); await pg.wait_for_timeout(250)
        # 10 · pegar
        await J("navigator.clipboard.writeText('1.808,50 €')"); await pg.wait_for_timeout(100)
        bx = await (await pg.query_selector("#pantalla")).bounding_box()
        await toque(cdp, "touchStart", [(bx["x"] + bx["width"] / 2, bx["y"] + 20)]); await pg.wait_for_timeout(650); await toque(cdp, "touchEnd", []); await pg.wait_for_timeout(200)
        if await J("!!document.querySelector('.fm-pegar')"): await pg.click(".fm-pegar"); await pg.wait_for_timeout(300)
        val = await J("document.querySelector('#pantalla').textContent.replace(/\\s|€|USD/g,'')")
        ok("10 · pegar «1.808,50 €» rellena 1.808,50", val.startswith("1.808,50"), val)
        await J("cerrarFlujo(); 0")
        # 11 · apuntar
        async def elegir(rol, pid):
            await pg.click('#flujo [data-f="elegir:%s"]' % rol); await pg.wait_for_timeout(250); await pg.click('#hoja [data-h="elegir:%s"]' % pid); await pg.wait_for_timeout(250)
        await J("S.settings.ultimoPar={}; flujoMovimiento(null,{verbo:'movi'}); 0"); await pg.wait_for_timeout(250)
        await elegir("desde", "p-nom"); await elegir("hacia", "p-msci")
        for k in "300": await pg.click('#flujo [data-f="k:%s"]' % k)
        await pg.click('#flujo [data-f="campo:uds"]'); await pg.click('#flujo [data-f="k:4"]')  # 2.10.2: por participaciones, siempre con ellas
        await pg.click("#apPrim"); await pg.wait_for_timeout(400)
        m1 = await J("(()=>{const m=S.movimientos[S.movimientos.length-1];return [m.kind,m.posId,m.counterId]})()")
        await J("flujoMovimiento(null,{verbo:'movi'}); 0"); await pg.wait_for_timeout(250); await pg.click('#flujo [data-f="intercambiar"]')
        for k in "500": await pg.click('#flujo [data-f="k:%s"]' % k)
        await pg.click("#apPrim"); await pg.wait_for_timeout(250); await pg.click('#flujo [data-f="campo:uds"]'); await pg.click('#flujo [data-f="k:6"]'); await pg.click('#flujo [data-f="apuntar"]'); await pg.wait_for_timeout(400)
        m2 = await J("(()=>{const m=S.movimientos[S.movimientos.length-1];return [m.kind,m.posId,m.counterId]})()")
        ni = await J("S.ingresos.length")
        await J("flujoMovimiento(null,{verbo:'entro', posId:'p-nom'}); 0"); await pg.wait_for_timeout(250)
        for k in "1850": await pg.click('#flujo [data-f="k:%s"]' % k)
        await pg.click('#flujo [data-f="ingreso"]'); await pg.wait_for_timeout(200); await pg.click("#apPrim"); await pg.wait_for_timeout(400)
        m3 = await J("S.movimientos[S.movimientos.length-1].kind"); ni2 = await J("S.ingresos.length")
        ok("11 · nómina→MSCI es compra con contrapartida, MSCI→nómina es venta, Entró con ingreso crea los dos", m1 == ["buy", "p-msci", "p-nom"] and m2 == ["sell", "p-msci", "p-nom"] and m3 == "in" and ni2 == ni + 1, [m1, m2, m3, ni2 - ni])
        # 12 · no hay bastante
        await J("flujoMovimiento(null,{verbo:'salio', posId:'p-nom'}); 0"); await pg.wait_for_timeout(250)
        for k in "999999": await pg.click('#flujo [data-f="k:%s"]' % k)
        await pg.click("#apPrim"); await pg.wait_for_timeout(300)
        ok("12 · en «No hay bastante» el principal es «Cambiar el importe»", (await J("document.querySelector('#hoja .btn.prim').textContent")) == "Cambiar el importe")
        await J("cerrarHoja(); cerrarFlujo(); pintar(); 0"); await pg.wait_for_timeout(300)
        # 13 · rueda
        await pg.evaluate("abrirRuedaFija()"); await pg.wait_for_timeout(550)
        n4 = await J("document.querySelectorAll('#rueda [role=menuitem]').length")
        fx, fy = await J("(()=>{const e=document.querySelector('#rueda .rueda-sec[data-r=\"foto\"] .rs-et').getBoundingClientRect();return [e.left+e.width/2,e.top+e.height/2]})()")
        await pg.mouse.click(fx, fy); await pg.wait_for_timeout(400)
        foto = await J("!document.querySelector('#flujo').hidden && document.querySelector('.fm-tit b').textContent.startsWith('Foto')")
        await J("cerrarFlujo(); irA('inicio'); desplazador().scrollTop=0; 0"); await pg.wait_for_timeout(300)
        mx, my = await J("(()=>{const r=document.querySelector('#tabbar .mas').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
        await toque(cdp, "touchStart", [(mx, my)])
        for k in range(1, 5): await toque(cdp, "touchMove", [(mx + k * 8, my - k * 6)]); await pg.wait_for_timeout(16)
        cx, cy = await J("_rueda.st.C[3]")
        for k in range(1, 9): await toque(cdp, "touchMove", [(mx + 32 + (cx - mx - 32) * k / 8, my - 24 + (cy - my + 24) * k / 8)]); await pg.wait_for_timeout(16)
        await toque(cdp, "touchEnd", []); await pg.wait_for_timeout(500)
        movi = await J("!document.querySelector('#flujo').hidden && document.querySelector('.fm-tit b').textContent")
        await J("cerrarFlujo(); pintar(); desplazador().scrollTop=0; 0"); await pg.wait_for_timeout(300)
        await toque(cdp, "touchStart", [(mx, my)]); await pg.wait_for_timeout(450); await toque(cdp, "touchEnd", []); await pg.wait_for_timeout(400)
        fija = await J("_rueda.st.abierta && _rueda.st.modo")
        ok("13 · el abanico abre con 4 botones y Foto abre la foto; arrastrar del «+» a Moví lo abre; mantener y soltar lo deja abierto", n4 == 4 and foto and movi == "Moví dinero" and fija == "fija", [n4, foto, movi, fija])
        await J("_rueda.cerrar(true); 0"); await pg.wait_for_timeout(250)
        # 14 · deslizar entre pestañas
        await J("irA('patrimonio'); desplazador().scrollTop=0; 0"); await pg.wait_for_timeout(300)
        async def lado(x0, y0, dx):
            await toque(cdp, "touchStart", [(x0, y0)])
            for k in range(1, 17): await toque(cdp, "touchMove", [(x0 + dx * k / 16, y0 + (k % 2))]); await pg.wait_for_timeout(16)
            await toque(cdp, "touchEnd", []); await pg.wait_for_timeout(450)
        await lado(300, 420, -0.4 * 393); a1 = await J("[ui.tab, ui.sub]")
        await J("irA('patrimonio','resumen'); 0"); await pg.wait_for_timeout(250)
        an = await J("(()=>{const r=document.querySelector('.anillo'); r.scrollIntoView({block:'center'}); const q=r.getBoundingClientRect(); return [q.left+q.width/2,q.top+q.height/2]})()"); await pg.wait_for_timeout(300)
        await lado(an[0] + 20, an[1], -0.45 * 393); a2 = await J("ui.tab")
        ok("14 · deslizar un 40 % en Patrimonio lleva a Objetivos (desde la portada); sobre un gráfico no cambia", a1 == ["objetivos", "portada"] and a2 == "patrimonio", [a1, a2])
        # 16 · dianas y data-a
        await J("desplazador().scrollTop=0; 0")
        peq = []
        for tab in ["inicio", "patrimonio", "objetivos", "imagine", "ajustes"]:
            await J(f"irA('{tab}'); desplazador().scrollTop=0; 0"); await pg.wait_for_timeout(350)
            peq += await J("""(()=>{const out=[];document.querySelectorAll('#app button, #app a, #app [data-a]').forEach(e=>{if(e.closest('.hap-sw')||e.classList.contains('hap-sw'))return;const r=e.getBoundingClientRect();if(!r.width||!r.height||r.bottom<0||r.top>innerHeight)return;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none')return;
              const ext=parseFloat(getComputedStyle(e,'::after').width)||0; if((r.width<44||r.height<44)&&!(ext>=44)) out.push('"""+tab+""": '+(e.className||e.tagName)+' «'+(e.textContent||e.getAttribute('aria-label')||'').trim().slice(0,18)+'» '+Math.round(r.width)+'×'+Math.round(r.height));});return out})()""")
        malas = await J("[...document.querySelectorAll('div[data-a], span[data-a], circle[data-a]')].length")
        ok("16 · ningún tocable visible mide menos de 44×44 y ningún div/span/circle lleva data-a", not peq and malas == 0, (len(peq), malas)); [print("   ", x) for x in peq[:60]]
        print("errores consola:", errs); await c.close()
        # 17 · reducir movimiento
        c, pg, errs = await nueva(b, reducir=True); J = lambda s: pg.evaluate(s)
        await J("irA('patrimonio'); abrirRuedaFija(); 0"); await pg.wait_for_timeout(300)
        largas = await J("""(()=>{const out=[];document.querySelectorAll('*').forEach(e=>{const cs=getComputedStyle(e);const d=Math.max(...cs.transitionDuration.split(',').map(parseFloat),...cs.animationDuration.split(',').map(parseFloat));if(d>0.1201&&(cs.transitionProperty.includes('transform')||cs.transitionProperty==='all'||cs.animationName!=='none'))out.push((e.id||e.className||e.tagName)+' '+d+'s')});return out.slice(0,6)})()""")
        ok("17 · con «reducir movimiento», nada se desplaza más de 120 ms", not largas, largas)
        await c.close(); await b.close()
    malos = [r for r in res if not r[1]]
    print("\n%d pruebas · %d bien · %d mal" % (len(res), len(res) - len(malos), len(malos)))
asyncio.run(main())
