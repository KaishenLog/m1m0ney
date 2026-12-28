#!/usr/bin/env python3
"""2.19 · Comodidad."""
import asyncio
from base_ui import *
SHOT = "/home/claude/rev/f219/"; os.makedirs(SHOT, exist_ok=True)
R = Res(); ok = R.ok
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        d = datos(); d["settings"]["novedadesVista"] = "2.17.0"
        c, pg, errs = await abrir(b, d, extra="window.__ab=[];HTMLAnchorElement.prototype.click=function(){window.__ab.push([this.href,this.download||''])};"); J = pg.evaluate
        async def paso(ms=500): await pg.clock.run_for(ms); await pg.wait_for_timeout(300)
        CLAVE = "JSON.stringify([S.posiciones,S.cortes,S.movimientos,S.ingresos,S.objetivos.map(o=>Object.keys(o).sort().map(k=>[k,o[k]]))])"
        antes = await J(CLAVE)
        # 16
        ok("1 · punto en Ajustes si hay novedades", await J("!!document.querySelector('.ir-ajustes .punto-nuevo')"))
        await J("irA('ajustes')"); await paso(); await J("ACC.novedades()"); await paso()
        ok("2 · al leerlas, el punto se va", await J("!hayNovedades() && !document.querySelector('.punto-nuevo')")); await J("cerrarHoja()"); await paso()
        ok("3 · la presentación solo en versiones grandes", await J("(()=>{const v=S.settings.entradaVista,g=versionGrande(APP_VERSION);S.settings.entradaVista=g+'.9';const a=motivoCinematica();S.settings.entradaVista='2.1.0';const b=motivoCinematica();S.settings.entradaVista=v;return a!=='version'&&b==='version'})()"))
        # 7
        await J("hojaRecordatorio()"); await paso(); await pg.screenshot(path=SHOT + "1-calendario.png")
        await pg.click('#hoja [data-h="sel:dia:5"]'); await pg.click('[data-h="cal:google"]'); await paso()
        x = await J("window.__ab")
        ok("4 · Google Calendar, con la repetición y sin importes", len(x) == 1 and "calendar.google.com" in x[0][0] and "BYMONTHDAY%3D5" in x[0][0] and "20270105T200000" in x[0][0] and "%E2%82%AC" not in x[0][0], x)
        ok("5 · queda apuntado el día elegido", await J("S.settings.recordatorio.dia") == 5)
        await J("hojaRecordatorio()"); await paso(); await pg.click('[data-h="cal:outlook"]'); await paso()
        await J("hojaRecordatorio()"); await paso(); await pg.click('[data-h="cal:ics"]'); await paso(); x = await J("window.__ab")
        ok("6 · Outlook y archivo .ics", "outlook.live.com" in x[1][0] and x[2][1].endswith(".ics"), x[1:])
        await J("S.plantillas.push({id:'pl9',nombre:'Indexado',posId:'p-msci',counterId:null,amount:30000,dia:31,desde:hoyISO()});hojaPlantilla(porId(S.plantillas,'pl9'))"); await paso()
        await pg.click('[data-h="cal"]'); await paso(); await pg.click('[data-h="cal:google"]'); x = await J("window.__ab.at(-1)[0]")
        ok("7 · una aportación también, el 28 si es del 29 al 31 y sin su importe", "Indexado" in x and "BYMONTHDAY%3D28" in x and "300" not in x.replace("000", ""), x)
        await J("cerrarHoja();S.plantillas=S.plantillas.filter(p=>p.id!=='pl9');irA('inicio')"); await paso()
        # 17
        async def largo(sel, ms):
            bx = await pg.locator(sel).bounding_box(); await pg.mouse.move(bx["x"] + 60, bx["y"] + 20); await pg.mouse.down(); await pg.clock.run_for(ms); await pg.wait_for_timeout(100); await pg.mouse.up(); await pg.wait_for_timeout(100); await pg.clock.run_for(500); await pg.wait_for_timeout(200)
        await largo("#cifra", 700)
        ok("8 · toque largo: cifras ocultas, sin abrir el desglose", await J("INCOG.on && document.querySelector('#cifra').textContent.includes('Cifra oculta') && document.querySelector('#hoja').hidden"), await J("document.querySelector('#cifra').innerText")); await pg.screenshot(path=SHOT + "2-oculto.png")
        await largo("#cifra", 700); ok("9 · otra vez: vuelven", await J("!INCOG.on"))
        await largo("#cifra", 100); ok("10 · un toque corto sigue abriendo el desglose", await J("!document.querySelector('#hoja').hidden")); await J("cerrarHoja()"); await paso()
        # 18
        await J("window.__f=S.objetivos.map(o=>o.fecha);S.objetivos.forEach(o=>{if(o.id!=='o-piso'&&!o.repite&&o.clase!=='vida')delete o.fecha});S.objetivos.find(o=>o.id==='o-piso').fecha='2028-06-30';pintar()"); await paso()
        t = await J("document.querySelector('.foco-mes')?.innerText.replace(/[\\u202f\\xa0]/g,' ')"); q = await J("tocaEsteMes(S,porId(S.objetivos,'o-piso'))")
        ok("11 · el objetivo dice qué toca este mes", t and "te faltan" in t and "este mes" in t, [t, q]); await J("document.querySelector('.foco-mes').scrollIntoView({block:'center'})"); await pg.screenshot(path=SHOT + "3-foco.png")
        await pg.click(".foco-mes button"); await paso()
        f = await J("[!document.querySelector('#flujo').hidden, document.querySelector('#flujo').innerText.replace(/[\\u202f\\xa0]/g,' ')]")
        ok("12 · el botón abre el movimiento ya rellenado", f[0] and any(x in f[1] for x in [str(q["falta"] // 100), "{:,}".format(q["falta"] // 100).replace(",", ".")]), f[1][:300]); await pg.screenshot(path=SHOT + "4-movimiento.png")
        await J("cerrarFlujo()"); await paso(); await J("S.objetivos.forEach((o,i)=>{if(window.__f[i]===undefined)delete o.fecha;else o.fecha=window.__f[i]})")
        # 14
        for n, (a, bt) in enumerate([("hojaPosicion(null)", ".botonera"), ("hojaPosicion(null);", ".botonera"), ("hojaIngreso(null)", ".botonera"), ("hojaMovimiento('buy')", ".botonera"), ("hojaObjetivo?hojaObjetivo(null):0", ".botonera"), ("hojaVerPos('p-msci')", ".ficha-barra")]):
            if n == 1: await J("hojaPosicion(null);document.querySelector('#hoja details').open=true")
            else:
                try: await J(a)
                except Exception: continue
            await paso(700)
            r = await J("(()=>{const h=document.querySelector('#hoja');const x=h.querySelector('%s');if(!x)return null;const q=()=>{const b=x.querySelector('.btn.prim').getBoundingClientRect();return b.bottom<=innerHeight+1&&b.top>=0};h.scrollTop=0;const a=q();h.scrollTop=h.scrollHeight;return [a,q(),h.scrollHeight>h.clientHeight]})()" % bt)
            if r is None: continue
            ok("13.%d · botón principal siempre abajo · %s" % (n, a[:22]), r[0] and r[1], r)
            if n == 1: await J("document.querySelector('#hoja').scrollTop=200"); await pg.screenshot(path=SHOT + "5-hoja.png")
            await J("cerrarHoja()"); await paso()
        await J("hojaDesglose('patrimonio')"); await paso(700)
        dedo = "(ys)=>{const h=document.querySelector('#hoja'),el=h.querySelector('.asa'),r=h.getBoundingClientRect();const T=(t,y)=>{const o=new Touch({identifier:1,target:el,clientX:180,clientY:y});el.dispatchEvent(new TouchEvent(t,{bubbles:true,cancelable:true,touches:t==='touchend'?[]:[o],changedTouches:[o]}))};T('touchstart',r.top+10);ys.forEach(d=>T('touchmove',r.top+10+d));T('touchend',r.top+10)}"
        await J("(" + dedo + ")([10,30])"); await paso(); a1 = await J("document.querySelector('#hoja').classList.contains('on')")
        await pg.clock.run_for(300); await J("(" + dedo + ")([40,100,180])"); await paso(); a2 = await J("!hojaActual")
        ok("14 · deslizar poco no cierra; bajarla del todo, sí", a1 and a2, [a1, a2])
        # 20
        an0 = await J("[parseFloat(getComputedStyle(document.querySelector('.tarea b, .fila strong')).fontSize), parseFloat(getComputedStyle(document.querySelector('.btn')).minHeight)]")
        await J("ACC.texto()"); await paso(); await pg.screenshot(path=SHOT + "6-texto.png"); await pg.click('[data-h="tx:enorme"]'); await paso(); await J("cerrarHoja()"); await paso()
        an1 = await J("[parseFloat(getComputedStyle(document.querySelector('.tarea b, .fila strong')).fontSize), parseFloat(getComputedStyle(document.querySelector('.btn')).minHeight)]")
        ok("15 · muy grande: letras y botones crecen un 26 %", abs(an1[0] / an0[0] - 1.26) < .02 and an1[1] > an0[1], [an0, an1])
        ok("16 · mirar y ajustar no cambia tus datos", antes == await J(CLAVE))
        ok("17 · sin errores", not errs, errs)
        # 15 · volver
        await J("irA('patrimonio','posiciones')"); await paso(); await J("document.getElementById('app').scrollTop=300"); await paso()
        await J("anotarDonde()"); await pg.clock.run_for(10 * 60000); await pg.reload(); await pg.wait_for_timeout(600); await pg.clock.run_for(2500); await pg.wait_for_timeout(300)
        r = await J("[ui.tab,ui.sub,Math.round(document.getElementById('app').scrollTop)]"); ok("18 · a los 10 minutos, mismo sitio y altura", r[0] == "patrimonio" and r[1] == "posiciones" and abs(r[2] - 300) < 5, r)
        ok("19 · el tamaño elegido se conserva", await J("document.documentElement.dataset.texto") == "enorme")
        await J("INCOG.on=true;anotarDonde()"); await pg.reload(); await pg.wait_for_timeout(600); await pg.clock.run_for(2500); ok("20 · si estaban ocultas, siguen ocultas", await J("INCOG.on"))
        await J("INCOG.on=false;anotarDonde();localStorage.setItem('m1m0ney2.donde',localStorage.getItem('m1m0ney2.donde').replace(/\"at\":\\d+/,'\"at\":'+(Date.now()-31*60000)));window.removeEventListener('pagehide',anotarDonde);_dondeListo=false")
        await pg.reload(); await pg.wait_for_timeout(600); await pg.clock.run_for(2500); ok("21 · pasados 30 minutos, empieza en Inicio", await J("ui.tab") == "inicio")
        await c.close()
        # 20 · nada se sale con el texto grande
        for w, h in [(375, 667), (390, 844)]:
            c, pg, errs = await abrir(b, datos(texto="enorme"), w, h); J = pg.evaluate
            malos = []
            for v in ["irA('inicio')", "irA('patrimonio')", "irA('patrimonio','resumen')", "irA('patrimonio','posiciones')", "irA('patrimonio','movimientos')", "irA('patrimonio','analisis')", "irA('objetivos')", "irA('imagine')", "irA('ajustes')", "ACC_EXTRA.aj('tu')", "ACC_EXTRA.aj('copias')", "hojaPosicion(null)", "hojaVerPos('p-msci')", "hojaMovimiento('buy')", "hojaSale()", "hojaCamino()", "hojaPreguntale()", "hojaRecordatorio()", "cerrarHoja();flujoMovimiento('in')", "cerrarFlujo();flujoCorte()"]:
                await J(v); await pg.clock.run_for(700); await pg.wait_for_timeout(600)
                r = await J("(()=>{const cont=[document.querySelector('#flujo'),document.querySelector('#hoja'),document.querySelector('#app')].find(x=>x&&!x.hidden);const out=[];if(cont.scrollWidth>cont.clientWidth+1)out.push('ancho '+cont.scrollWidth+'/'+cont.clientWidth);cont.querySelectorAll('button,b,strong,.num').forEach(x=>{const r=x.getBoundingClientRect();if(r.width&&r.right>innerWidth+2&&!x.closest('.scroll,.lqt-pista,.ap-chips,.fm-chips,.tablero,.chips,svg,.pm-linea,[aria-hidden]'))out.push((x.innerText||'').slice(0,20)+' '+Math.round(r.right))});return out.slice(0,4)})()")
                if r: malos.append((v, r))
                if w == 375: await pg.screenshot(path=SHOT + "g-%s.png" % "".join(x for x in v if x.isalnum())[:26])
            ok("22 · texto muy grande a %d px: nada se sale" % w, not malos, malos); ok("22b · sin errores", not errs, errs); await c.close()
        # 19 · vacía
        dv = {"settings": {"entradaVista": VER}}
        c, pg, errs = await abrir(b, datos()); J = pg.evaluate
        await J("(()=>{const s=S.settings;S=estadoVacio();S.onboarded=true;S.settings.entradaVista=s.entradaVista;guardar();pintar()})()"); await pg.wait_for_timeout(200)
        sin = []
        for v in ["irA('inicio')", "irA('patrimonio','resumen')", "irA('objetivos')", "irA('imagine');ACC_EXTRA.subIm('ideas')"]:
            await J(v); await pg.clock.run_for(400); t = await J("[document.querySelector('#vista').innerText.includes('Por ejemplo'), !!document.querySelector('#vista .btn.prim')]")
            if not all(t): sin.append((v, t))
            await pg.screenshot(path=SHOT + "v-%s.png" % "".join(x for x in v if x.isalnum())[:20])
        ok("23 · cada pantalla vacía, con su ejemplo y un botón", not sin, sin)
        await pg.click('[data-a="primeraIdea"]'); ok("24 · «Apuntar una idea» pone el cursor", await J("document.activeElement.name") == "idea"); ok("25 · sin errores", not errs, errs)
        await c.close(); await b.close()
    R.fin()
asyncio.run(main())
