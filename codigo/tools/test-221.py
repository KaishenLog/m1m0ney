#!/usr/bin/env python3
"""2.21 · Portadas con tarjetas y páginas: Patrimonio y Ajustes."""
import asyncio
from base_ui import *
SHOT = "/home/claude/rev/f221/"; os.makedirs(SHOT, exist_ok=True)
R = Res(); ok = R.ok
CIF = "(()=>{const u=estadoAlDia(S),t=totales(S,u);return JSON.stringify([t.val,t.inv,t.ben,impuestoLatente(S,u).total,tirAnual(S)])})()"
DAT = "JSON.stringify([S.posiciones,S.cortes,S.movimientos,S.ingresos,S.objetivos,S.tipos,S.familias])"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c, pg, errs = await abrir(b, datos()); J = pg.evaluate; cdp = await c.new_cdp_session(pg)
        async def paso(ms=800): await pg.clock.run_for(ms); await pg.wait_for_timeout(500)
        async def desliza(x0, x1, y=420):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x0, "y": y}]})
            for k in range(1, 9): await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x0 + (x1 - x0) * k / 8, "y": y}]}); await pg.wait_for_timeout(12)
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); await paso()
        v0, d0 = await J(CIF), await J(DAT)
        await pg.click('[data-a="tab:patrimonio"]'); await paso()
        r = await J("[...document.querySelectorAll('.pag-carta')].map(x=>[x.querySelector('strong').textContent,x.querySelector('small').textContent.length>20,x.innerText.replace(/[\\u202f\\xa0]/g,' ')])")
        ok("1 · Patrimonio: cuatro tarjetas con su explicación", [x[0] for x in r] == ["Resumen", "Posiciones", "Historial", "Laboratorio"] and all(x[1] for x in r), [x[0] for x in r])
        t = [x[2] for x in r]; e = await J("(()=>{const u=estadoAlDia(S),t=totales(S,u);return [eur(t.inv),eurS(t.ben),String(filasVisibles(S,u).length),String(S.movimientos.length),pctSigno(tirAnual(S)),eur(impuestoLatente(S,u).total)].map(x=>x.replace(/[\\u202f\\xa0]/g,' '))})()")
        ok("2 · y sus resúmenes son las cifras de la app", e[0] in t[0] and e[1] in t[0] and e[2] + " posiciones" in t[1] and e[3] + " movimientos" in t[2] and e[4] in t[3] and e[5] in t[3], e)
        await pg.screenshot(path=SHOT + "1-portada.png", full_page=False)
        ok("3 · la barra tuyo/mercado se pinta", await J("(()=>{const a=document.querySelector('.pag-vivo .tm-tuyo').getBoundingClientRect(),m=document.querySelector('.pag-vivo .tm-mercado').getBoundingClientRect();return a.height>=8&&a.width>100&&m.width>20})()"))
        for sub_, tit, sel in [("resumen", "Resumen", ".tuyo-mercado"), ("posiciones", "Posiciones", '[data-a^="verPos:"]'), ("movimientos", "Historial", "#buscaLibro"), ("analisis", "Laboratorio", ".lab-chips")]:
            await J("desplazador().scrollTop=120"); await pg.click('[data-a="sub:%s"]' % sub_); await paso(100); r = await J("[ui.sub,document.querySelector('.pag-titulo').textContent,!!document.querySelector('#vista %s'),desplazador().scrollTop,document.querySelector('.volver-inicio').textContent,document.querySelectorAll('.pag-carta').length]" % sel.replace("'", "\\'"))
            await paso(); await pg.click(".volver-inicio"); await paso(); q = await J("[ui.sub,Math.round(desplazador().scrollTop)]")
            ok("4 · %s: abre su página arriba, y «‹ Patrimonio» vuelve a la misma altura" % tit, r == [sub_, tit, True, 0, "Patrimonio", 0] and q[0] == "portada" and abs(q[1] - 120) < 3, [r, q])
        for l in ["reparto", "rendimiento", "calculadora", "hacienda"]:
            await J("document.querySelector('[data-a=\"labIr:%s\"]').click()" % l); await paso(); z = await J("[ui.sub,ui.lab,document.querySelector('.lab-chips .on').textContent.toLowerCase()]"); ok("5 · atajo a " + l, z == ["analisis", l, l], z); await J("volverPagina()"); await paso()
        await J("ACC.sub('movimientos')"); await paso(); await desliza(120, 340); ok("6 · deslizar a la derecha en una página vuelve a la portada", await J("[ui.tab,ui.sub].join()") == "patrimonio,portada")
        await J("ACC.sub('movimientos')"); await paso(); await desliza(340, 100); ok("7 · y a la izquierda no te saca de ella", await J("[ui.tab,ui.sub].join()") == "patrimonio,movimientos")
        await pg.click('[data-a="tab:patrimonio"]'); await paso(); ok("8 · tocar la pestaña lleva a la portada", await J("ui.sub") == "portada")
        await J("ACC.sub('posiciones')"); await paso(); await pg.click('[data-a="tab:objetivos"]'); await paso(); await pg.click('[data-a="tab:patrimonio"]'); await paso(); ok("9 · y volver desde otra pestaña también", await J("ui.sub") == "portada")
        await desliza(340, 60); ok("10 · en la portada, deslizar sigue cambiando de pestaña", await J("ui.tab") == "objetivos"); await desliza(60, 340); ok("11 · y al volver deslizando, la portada", await J("[ui.tab,ui.sub].join()") == "patrimonio,portada")
        await J("ACC.sub('posiciones')"); await paso(); await pg.click('#vista [data-a^="verPos:"]'); await paso(); await J("cerrarHoja()"); await paso(); ok("12 · cerrar una ficha te deja en Posiciones", await J("ui.sub") == "posiciones")
        # Ajustes
        await J("irA('inicio')"); await paso(); await pg.click(".ir-ajustes"); await paso(); await pg.screenshot(path=SHOT + "2-ajustes.png")
        r = await J("[...document.querySelectorAll('.pag-carta strong')].map(x=>x.firstChild.textContent)"); ok("13 · Ajustes: seis tarjetas", r == ["Tú", "Mi estructura", "Dinero e impuestos", "Copias y datos", "Seguridad", "Acerca de"], r)
        acc = []
        for k in ["tu", "estructura", "dinero", "copias", "seguridad", "acerca"]:
            await J("document.querySelector('[data-a=\"aj:%s\"]').click()" % k); await paso(100); acc += await J("[...document.querySelectorAll('#vista .ajuste')].map(x=>x.dataset.a)"); await paso(); await pg.click(".volver-inicio"); await paso(100)
        esp = "nombre fondo texto sonidoEntrada vibracion movimiento girarSolo lista:familias lista:tipos lista:proveedores lista:fuentes plantillas monedas perfiles parametros puente patioAjustes copia mudanza recibir recordatorio vaciar borrarTodo cerrojo incogAhora novedades chuleta queEsAjustes".split()
        ok("14 · están los 28 ajustes de antes, ninguno perdido ni repetido", sorted(acc) == sorted(esp), set(esp) ^ set(acc))
        await J("ACC_EXTRA.aj('tu')"); await paso(); m0 = await J("S.settings.sonidoEntrada!==false"); await pg.click('[data-a="sonidoEntrada"]'); await paso(); r = await J("[ui.aj,S.settings.sonidoEntrada!==false]"); ok("15 · cambiar un interruptor no te saca de la página", r == ["tu", not m0], r); await pg.click('[data-a="sonidoEntrada"]'); await paso()
        await desliza(120, 340); ok("16 · deslizar vuelve a Ajustes", await J("[ui.tab,ui.aj].join()") == "ajustes,"); await desliza(120, 340); ok("17 · y otra vez, a Inicio", await J("ui.tab") == "inicio")
        await J("irA('ajustes');ACC_EXTRA.aj('copias');anotarDonde()"); await pg.reload(); await pg.wait_for_timeout(600); await pg.clock.run_for(2500); await pg.wait_for_timeout(300); ok("18 · al reabrir, sigues en la misma página", await J("[ui.tab,ui.aj].join()") == "ajustes,copias")
        await J("irA('patrimonio');INCOG.on=true;pintar()"); r = await J("document.querySelector('#vista').innerText"); import re; ok("19 · en incógnito, las tarjetas no enseñan dinero", not re.search(r"\d[\d.]*\s*€", r) and "****" in r, re.findall(r"\d[\d.]*\s*€", r)); await J("INCOG.on=false;pintar()")
        ok("20 · cifras y datos, iguales al céntimo", v0 == await J(CIF) and d0 == await J(DAT), v0); ok("21 · sin errores", not errs, errs); await c.close()
        # vacía, reducida, tamaños
        c, pg, errs = await abrir(b, {"settings": {"entradaVista": VER, "nombre": "Ana"}, "onboarded": True}); await pg.evaluate("irA('patrimonio')"); await pg.clock.run_for(500)
        r = await pg.evaluate("[document.querySelectorAll('.pag-carta').length,!!document.querySelector('[data-a=nuevaPos]')]"); ok("22 · vacía: sin tarjetas huecas, solo «Añadir posición»", r == [0, True], r); ok("23 · sin errores", not errs, errs); await c.close()
        c, pg, errs = await abrir(b, datos(), reduced_motion="reduce"); await pg.evaluate("irA('patrimonio');ACC.sub('resumen')"); r = await pg.evaluate("[getComputedStyle(document.querySelector('#vista')).animationName]"); ok("24 · «reducir movimiento»: sin deslizamiento", r == ["none"], r); await c.close()
        for w, h, tx in [(375, 667, "normal"), (430, 932, "normal"), (375, 667, "enorme")]:
            c, pg, errs = await abrir(b, datos(texto=tx), w, h); mal = []
            for v in ["irA('patrimonio')", "ACC.sub('resumen')", "ACC_EXTRA.labIr('reparto')", "irA('ajustes')", "ACC_EXTRA.aj('dinero')"]:
                await pg.evaluate(v); await pg.clock.run_for(700); await pg.wait_for_timeout(600)
                mal += await pg.evaluate("[...document.querySelectorAll('#app button, #app .pag-par span, #app .chip')].filter(x=>{const r=x.getBoundingClientRect();return r.width&&(r.right>innerWidth+1||x.scrollWidth>x.clientWidth+1&&getComputedStyle(x).display!='inline'&&getComputedStyle(x).textOverflow!='ellipsis')}).map(x=>x.innerText.slice(0,24))")
                await pg.screenshot(path=SHOT + "%d-%s-%s.png" % (w, tx, "".join(x for x in v if x.isalnum())[:20]))
            ok("25 · %d px, texto %s: nada cortado ni fuera" % (w, tx), not mal, mal); await c.close()
        await b.close()
    R.fin()
asyncio.run(main())
