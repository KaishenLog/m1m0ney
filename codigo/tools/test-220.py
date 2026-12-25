#!/usr/bin/env python3
"""2.20 · «Tu mezcla», fases 2 a 5."""
import asyncio, datetime
from base_ui import *
SHOT = "/home/claude/rev/f220/"; os.makedirs(SHOT, exist_ok=True)
R = Res(); ok = R.ok
T = lambda s: int(datetime.datetime.fromisoformat(s + "+00:00").timestamp() * 1000)
DIB = {"total|valor": [{"id": "d-a1", "tipo": "tendencia", "a": {"t": T("2025-01-31"), "v": 6500000}, "b": {"t": T("2026-10-31"), "v": 10400000}, "c": 0}, {"id": "d-a2", "tipo": "horizontal", "a": {"t": T("2026-01-31"), "v": 7600000}, "c": 1}, {"id": "d-m9999999z", "tipo": "tendencia", "a": {"t": T("2025-12-31"), "v": 8500000}, "b": {"t": T("2026-10-31"), "v": 10400000}, "c": 2}],
       "posicion:p-msci|precio": [{"id": "d-b1", "tipo": "tendencia", "a": {"t": T("2025-03-31"), "v": 5000}, "b": {"t": T("2026-10-31"), "v": 7400}, "c": 1}]}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); d = datos(); d["dibujos"] = DIB
        c, pg, errs = await abrir(b, d, extra="window.__cp='';try{Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.__cp=t;return Promise.resolve()}}})}catch(e){}"); J = pg.evaluate; cdp = await c.new_cdp_session(pg)
        async def paso(ms=600): await pg.clock.run_for(ms); await pg.wait_for_timeout(200)
        async def toque(t, pts): await cdp.send("Input.dispatchTouchEvent", {"type": t, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(pts)]})
        async def arrastra(a, b2, n=6):
            await toque("touchStart", [a])
            for k in range(1, n + 1): await toque("touchMove", [(a[0] + (b2[0] - a[0]) * k / n, a[1] + (b2[1] - a[1]) * k / n)]); await pg.wait_for_timeout(15)
            await toque("touchEnd", []); await paso()
        inv = "(()=>{const t=totales(S,estadoAlDia(S));return [t.val,t.inv,t.ben,impuestoLatente(S,estadoAlDia(S)).total,tirAnual(S)]})()"; v0 = await J(inv); dib0 = await J("JSON.stringify(S.dibujos)")
        await J("abrirHud({})"); await paso(1500)
        ok("1 · los dibujos de antes siguen idénticos", await J("JSON.stringify(S.dibujos)") == dib0 and await J("document.querySelectorAll('.hud-dib .dib-o').length") == 3)
        # Abanico
        await pg.click('[data-hud="dibujar"]'); await paso(); await pg.wait_for_timeout(500)
        r = await J("(()=>{const f=document.querySelector('.dib-cierra').getBoundingClientRect(),cx=f.left+32,cy=f.top+32,B=[...document.querySelectorAll('.dib-abanico .dib-h')].map(x=>x.getBoundingClientRect());let solapa=0;B.forEach((a,i)=>B.forEach((q,j)=>{if(j>i&&Math.hypot(a.left-q.left,a.top-q.top)<54)solapa++}));return [B.map(a=>Math.round(Math.hypot(a.left+27-cx,a.top+27-cy))),B.every(a=>a.left>=0&&a.right<=innerWidth&&a.top>0&&a.bottom<innerHeight),solapa]})()")
        ok("2 · abanico: 8 herramientas en dos anillos (112 y 196), dentro de la pantalla y sin pisarse", r[0] == [112] * 4 + [196] * 4 and r[1] and r[2] == 0, r)
        await pg.click('.dib-cierra'); await paso(); ok("3 · cerrarlo sin elegir vuelve a consultar", await J("!HUD.dib.on && !document.querySelector('.dib-abanico')"))
        await pg.click('[data-hud="dibujar"]'); await paso(); await pg.click('.dib-abanico [data-hud="dibH:horizontal"]'); await paso()
        ok("4 · al elegir, el abanico se cierra y el panel pasa a dibujo", await J("!document.querySelector('.dib-abanico') && document.querySelector('.hud-lect').innerText.includes('3 dibujos') && !document.querySelector('.hud-lect').hasAttribute('aria-hidden')"))
        g = await J("(()=>{const r=document.querySelector('.hud-graf').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
        await toque("touchStart", [(g[0] + 150, g[1] + 100)]); await toque("touchEnd", []); await paso()
        r = await J("(()=>{const x=document.querySelector('.dib-sel');if(!x)return null;const p=x.getBoundingClientRect(),g=document.querySelector('.hud-graf').getBoundingClientRect();return [S.dibujos['total|valor'].length,p.left>=0,p.right<=g.right-60+1,p.top>=g.top,p.bottom<=g.bottom,x.querySelectorAll('.dib-color').length,x.innerText.trim()]})()")
        ok("5 · la píldora del elegido: 5 colores, Texto y Borrar, sin tapar el eje", r and r[0] == 4 and all(r[1:5]) and r[5] == 5 and "Texto" in r[6], r)
        await pg.click('[data-hud="dibTexto"]'); await paso(); await pg.fill("#dibTxt", "Suelo"); await pg.click(".dib-ok"); await paso()
        ok("6 · cualquier dibujo puede llevar texto", await J("S.dibujos['total|valor'].at(-1).txt") == "Suelo" and await J("document.querySelector('.hud-dib').textContent.includes('Suelo')"))
        await pg.click('[data-hud="dibBorrarTodo"]'); await paso(100); t = await J("document.querySelector('[data-hud=dibBorrarTodo]').innerText"); n1 = await J("S.dibujos['total|valor'].length"); await pg.click('[data-hud="dibBorrarTodo"]'); await paso(100); n2 = await J("(S.dibujos['total|valor']||[]).length"); await pg.click('[data-hud="dibDeshacer"]'); await paso(100); n3 = await J("S.dibujos['total|valor'].length")
        ok("7 · Borrar todo pide confirmación con el número, y Deshacer los devuelve", "4" in t and [n1, n2, n3] == [4, 0, 4], [t, n1, n2, n3])
        await J("dibEstado().sel=S.dibujos['total|valor'].at(-1).id;dibBorrarSel()"); await pg.click('[data-hud="dibListo"]'); await paso(); ok("8 · Listo vuelve a consultar", await J("!HUD.dib.on"))
        fb = await pg.locator(".hud-fab").bounding_box(); await toque("touchStart", [(fb["x"] + 30, fb["y"] + 30)]); await pg.clock.run_for(520); await toque("touchEnd", []); await paso(200)
        ok("9 · toque largo en el lápiz: última herramienta, sin abanico", await J("HUD.dib.on && HUD.dib.herr==='horizontal' && !HUD.dib.abanico"), await J("[HUD.dib.on,HUD.dib.herr,HUD.dib.abanico]")); await J("dibSalir()"); await paso()
        q = await J("(()=>{const o=S.dibujos['total|valor'][1],r=document.querySelector('.hud-graf').getBoundingClientRect();return [r.left+HUD.G.pl+30,r.top+HUD.G.y(o.a.v)]})()")
        await toque("touchStart", [tuple(q)]); await pg.clock.run_for(520); await toque("touchEnd", []); await paso(200); ok("10 · toque largo en un dibujo: lo elige y entra en dibujar", await J("HUD.dib.on && HUD.dib.sel") == "d-a2"); await J("dibSalir()"); await paso()
        # Leer y medir
        await toque("touchStart", [(g[0] + 200, g[1] + 120)]); await paso(60); r = await J("[HUD.sel!=null, document.querySelector('.hud-et-ejes').textContent, document.querySelector('.hud-et-ejes').style.display]"); await toque("touchEnd", [])
        ok("11 · al leer, el valor sale en el eje y la fecha abajo", r[0] and "202" in r[1] and r[2] == "", r)
        await toque("touchStart", [(100, g[1] + 150)]); await toque("touchStart", [(100, g[1] + 150), (280, g[1] + 150)]); await pg.wait_for_timeout(300); await toque("touchMove", [(101, g[1] + 150), (280, g[1] + 150)]); await paso(60)
        t = await J("[document.querySelector('.hud-lect').innerText, document.querySelector('.hud-lect').classList.contains('midiendo')]"); await toque("touchEnd", []); await paso(60)
        ok("12 · dos dedos quietos: «Midiendo» con €, % y meses; al levantarlos, vuelve la lectura", "MIDIENDO" in t[0].upper() and "€" in t[0] and "%" in t[0] and "MESES" in t[0].upper() and t[1] and await J("!HUD.med"), t[0][:140])
        # Cajón y tabla
        await arrastra((386, g[1] + 200), (300, g[1] + 205)); r = await J("[!!document.querySelector('.hud-cajon'), document.querySelectorAll('.hud-casilla').length, HUD.sel]")
        ok("13 · desde el borde derecho se abre el cajón, con serie y 7 capas, sin leer el gráfico", r[0] and r[1] == 7, r); await pg.screenshot(path=SHOT + "05b-cajon-capas.png")
        await pg.click('[data-hud="capa:pusiste"]'); await paso(100); ok("14 · apagar «Aportado» lo quita del gráfico", await J("!document.querySelector('.hud-pusiste')")); await pg.click('[data-hud="capa:pusiste"]'); await pg.mouse.click(40, 400); await paso(100); ok("15 · tocar fuera lo cierra", await J("!HUD.hoja"))
        await arrastra((80, 810), (82, 740)); ok("16 · deslizar «Tabla» hacia arriba la sube, con la lectura encima", await J("HUD.vista==='tabla' && document.querySelector('.hud-lect').innerText.includes('104.641') && document.querySelector('.hud-tabla-scroll').scrollWidth<=document.querySelector('.hud-tabla-scroll').clientWidth+1"), await J("[document.querySelector('.hud-tabla-scroll')?.scrollWidth,document.querySelector('.hud-tabla-scroll')?.clientWidth]"))
        await pg.click('[data-hud="copiar"]'); await paso(60); t = await J("window.__cp"); ok("17 · Copiar tabla: tabuladores y coma decimal", t.startswith("Foto\tVale\tAportado\tMercado\tCambio") and "104641,21" in t, t[:90])
        tb = await pg.locator(".hud-tabla-bar").bounding_box(); await arrastra((200, tb["y"] + 15), (200, tb["y"] + 90)); ok("18 · y deslizar la cabecera hacia abajo la baja", await J("HUD.vista") == "grafico")
        # Teclado
        async def tecla(k): await pg.keyboard.press(k); await paso(250)
        await tecla("3"); a = await J("HUD.rango"); await tecla("6"); a2 = await J("HUD.rango"); await tecla("4"); await tecla("ArrowLeft"); s1 = await J("HUD.sel"); await tecla("ArrowLeft"); s2 = await J("HUD.sel")
        ok("19 · 1–6 rangos, ← → de foto en foto", a == "1A" and a2 == "todo" and s2 == s1 - 1, [a, a2, s1, s2])
        await tecla("l"); x = await J("HUD.hoja"); await tecla("Escape"); await tecla("g"); y = await J("HUD.giro"); await tecla("g"); await tecla("?"); z = await J("HUD.hoja"); await pg.screenshot(path=SHOT + "14-chuleta.png"); await tecla("Escape"); await tecla("d"); w = await J("HUD.dib.abanico"); await tecla("t"); w2 = await J("[HUD.dib.herr,HUD.dib.abanico]"); await tecla("Escape"); w3 = await J("[HUD.dib.on,HUD.dib.herr]"); await tecla("Escape"); w4 = await J("[!!HUD, HUD&&HUD.dib.on]")
        ok("20 · L, G, ?, D, T y Esc por pasos (suelta, sale; el gráfico sigue abierto)", x == "capas" and y == 90 and z == "chuleta" and w and w2 == ["tendencia", False] and w3 == [True, "cursor"] and w4 == [True, False], [x, y, z, w, w2, w3, w4])
        await J("dibEditarNota('d-a2')"); await pg.focus("#dibTxt"); await pg.keyboard.type("c4l"); ok("21 · al escribir texto, las teclas no hacen nada", await J("[document.querySelector('#dibTxt').value, HUD.cmp, HUD.hoja]") == ["c4l", None, None]); await pg.click('[data-hud="dibTxtNo"]')
        # Cruzar
        await pg.click('[data-hud="comparar"]'); await paso(200); await pg.click('[data-hud="cmpModo:cruzar"]'); await paso(100); ok("22 · Cruzar pide 2 o 3 series", await J("document.querySelector('.cmp-ir').disabled && document.querySelector('.cmp-ir').innerText.includes('2 o 3')"))
        for s in ["total", "posicion:p-msci", "posicion:p-btc", "posicion:p-etf"]: await J("document.querySelector('[data-hud=\"cmpSerie:%s\"]').click()" % s)
        ok("23 · como mucho tres", await J("HUD.cmpB.series.length") == 3); await pg.click('[data-hud="cmpAplicar"]'); await paso()
        r = await J("(()=>{const g=document.querySelector('.hud-graf').getBoundingClientRect();return [document.querySelectorAll('.cz-panel').length,document.querySelectorAll('.cz-tend').length,[...document.querySelectorAll('.cz-val')].map(x=>x.textContent),g.left,g.top,g.width]})()"); ok("24 · enlazados: un panel por serie y mis tendencias", r[0] == 3 and r[1] == 2, r)
        await toque("touchStart", [(r[3] + 180, r[4] + 200)]); await paso(60); t2 = await J("[HUD.sel, [...document.querySelectorAll('.cz-val')].map(x=>x.textContent), document.querySelectorAll('.cz-fecha-t').length]"); esp = await J("HUD.cmp.series.map(f=>eur(serie(S,{fuente:f}).puntos[HUD.sel].vale))"); await toque("touchEnd", []); await pg.screenshot(path=SHOT + "10b-enlazados-dedo.png")
        ok("25 · una sola retícula: los tres dicen su cifra en esa foto, con la fecha una vez", t2[0] is not None and all(e in v for e, v in zip(esp, t2[1])) and t2[2] == 1, [esp, t2])
        await pg.click('[data-hud="cruzVista:superpuestas"]'); await paso(); r = await J("HUD.cruz.series.map(s=>s.rend)"); await pg.click('[data-hud="cmpVer:rendimiento"]'); await paso(); r2 = await J("HUD.d.lineas.filter(l=>!l.ref).map(l=>l.vals.filter(v=>v!=null).at(-1))")
        ok("26 · el rendimiento de Cruzar es el mismo que el de Comparar", len(r) == 3 and all(abs(x - y) < 1e-6 for x, y in zip(r, r2)), [r, r2])
        await pg.click('[data-hud="cmpVer:cruzar"]'); await paso(); ok("27 · recuerda la vista y las series", await J("[cruzVista(), HUD.cmp.series.length, JSON.parse(localStorage.getItem('m1m0ney2.v1')).settings.cruzar.series.length]") == ["superpuestas", 3, 3])
        await pg.click('.cz-tfila[data-hud="cruzTend:total"]'); await paso(100); n = await J("[document.querySelectorAll('.hud-hoja [data-hud^=\"cruzUsa\"]').length, HUD.cruz.series[0].tend.id]"); await pg.click('.hud-hoja [data-hud="cruzUsa:total|d-a1"]'); await paso(100)
        ok("28 · con varias tendencias escojo yo (de serie, la más reciente) y se recuerda", n == [2, "d-m9999999z"] and await J("[HUD.cruz.series[0].tend.id, S.settings.cruzar.tend.total]") == ["d-a1", "d-a1"], n)
        await pg.click('[data-hud="cmpRango:x"], [data-hud="rango:1A"]'); await paso(); ok("29 · fuera del rango: «recortada»", "recortada" in await J("document.querySelector('.cz-tabla-t').innerText")); await pg.click('[data-hud="rango:2A"]'); await paso()
        await pg.click('[data-hud="cruzVista:cifras"]'); await paso(); r = await J("[document.querySelectorAll('.cz-cifras tbody tr').length, document.querySelectorAll('.cz-cifras thead th').length, document.querySelector('.cz-cifras').scrollWidth<=document.querySelector('.cz-cifras').clientWidth+1, !!document.querySelector('.cz-cifras .pos, .cz-cifras .neg')]"); ok("30 · cifras: 9 filas por 3 series, sin verde ni rojo", r == [9, 4, True, False], r)
        await pg.click('[data-hud="cruzCopiar"]'); await paso(60); t = await J("window.__cp"); L = t.split("\n"); ok("31 · Copiar cifras: 10 líneas de 4 columnas, sin símbolos", len(L) == 10 and all(len(x.split("\t")) == 4 for x in L) and "104641,21" in L[2], t[:160])
        await pg.click('[data-hud="cruzVista:superpuestas"]'); await paso(); await pg.click('.cz-tfila.sin'); await paso(); ok("32 · «Sin tendencia · dibuja una» abre esa serie con la herramienta", await J("[HUD.cmp, HUD.fuente.id, HUD.dib.on, HUD.dib.herr]") == [None, "p-btc", True, "tendencia"])
        await J("dibSalir();cerrarHud(true)")
        # Vacío: una sola foto
        await J("(()=>{window.__S=JSON.stringify(S);S.cortes=[ultimoCorte(S)];abrirHud({})})()"); await paso(); r = await J("[document.querySelector('.hud-lect').innerText, !!document.querySelector('.hud-fab'), !!document.querySelector('.hud-rangos'), !!document.querySelector('.hud-mapa'), !!document.querySelector('[data-hud=hacerFoto]')]"); await pg.screenshot(path=SHOT + "15-una.png")
        ok("33 · con una sola foto: lo dice, sin lápiz, rangos ni minimapa, y ofrece hacer otra", "UNA SOLA FOTO" in r[0].upper() and r[1:] == [False, False, False, True], r); await J("cerrarHud(true);S=JSON.parse(window.__S);guardar();pintar()")
        # Ida y vuelta por copia
        r = await J("(()=>{const a=exportarCSVs(S),m={};a.forEach(x=>m[x.nombre]=x.texto);const Z=importarCSVs(m);sanear(Z);return [JSON.stringify(Z.dibujos)===JSON.stringify(S.dibujos),JSON.stringify(Z.settings.cruzar)===JSON.stringify(S.settings.cruzar)]})()"); ok("34 · dibujos y preferencias viajan en la copia", r == [True, True], r)
        ok("35 · patrimonio, aportado, beneficio, impuesto y rentabilidad, iguales al céntimo", v0 == await J(inv), v0); ok("36 · sin errores", not errs, errs); await c.close()
        # Reducir movimiento, y rendimiento al arrastrar
        c, pg, errs = await abrir(b, d, reduced_motion="reduce"); J = pg.evaluate
        await J("abrirHud({})"); await pg.clock.run_for(300); await J("tocarLapiz()"); a = await J("document.getAnimations().filter(x=>x.playState==='running'&&HUD.el.contains(x.effect.target)).map(x=>x.animationName||x.transitionProperty||x.effect.target.className)"); await J("dibSalir();abrirCajon('capas')"); a2 = await J("document.getAnimations().filter(x=>x.playState==='running').length"); ok("37 · con «reducir movimiento» no hay nada animándose en el gráfico", a == [] and a2 == 0, [a, a2]); await c.close()
        d84 = json.loads(json.dumps(d)); cs = sorted(d84["cortes"], key=lambda x: x["date"]); base_ = cs[0]; ex = []
        for i in range(84 - len(cs)):
            y, mo = divmod(2023 * 12 + 11 - i, 12); z = json.loads(json.dumps(base_)); z["id"] = "x%d" % i; z["date"] = "%d-%02d-28" % (y, mo + 1); z["createdAt"] = z["date"] + "T20:00:00Z"; ex.append(z)
        d84["cortes"] = ex + cs; d84["dibujos"] = {"total|valor": [dict(DIB["total|valor"][i % 3], id="d-z%d" % i) for i in range(20)]}
        c, pg, errs = await abrir(b, d84); J = pg.evaluate; cdp = await c.new_cdp_session(pg); await cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4}); await J("abrirHud({});HUD.rango='todo';HUD.win=hudVentanaRango('todo');hudPintar()"); await pg.clock.run_for(500)
        ms = await J("(()=>{const v=HUD.d.val,t0=performance.timeOrigin+0;const N=v.length;const a=window.__perf||performance;let s=0;const T=()=>Number(new (Object.getPrototypeOf(async function(){}).constructor)('')?0:0);return N})()")
        real = await pg.evaluate_handle("1"); import time; t0 = time.time(); await J("(()=>{for(let r=0;r<3;r++)HUD.d.val.forEach(k=>{HUD.sel=k;hudReticula();hudLectura();document.querySelector('.hud-lect').offsetHeight})})()"); dt = (time.time() - t0) * 1000 / (3 * ms)
        ok("38 · 84 fotos y 20 dibujos, procesador ×4 más lento: menos de 16 ms por paso", ms == 84 and dt < 16, "%d fotos, %.1f ms" % (ms, dt)); await c.close(); await b.close()
    R.fin()
asyncio.run(main())
