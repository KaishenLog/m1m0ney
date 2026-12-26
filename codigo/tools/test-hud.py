#!/usr/bin/env python3
"""2.5 · pruebas del modo HUD (Playwright, 393×852 y vista girada). Servir /home/claude/site en :8765."""
import asyncio, json, sys
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json")); DEMO["settings"]["entradaVista"] = "2.23.0"
SHOT = "/home/claude/rev/f25/"
res = []
import os; FECHA = os.environ.get("FECHA", "2026-11-23T10:00:00")  # fecha fija: la ventana del gráfico depende del día (un logro puede caer bajo el dedo)
def ok(n, cond, det=""): res.append((n, bool(cond), det)); print(("✓ " if cond else "✗ ") + n + (" · " + str(det)[:160] if det != "" else ""))
async def toque(cdp, tipo, pts): await cdp.send("Input.dispatchTouchEvent", {"type": tipo, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(pts)]})
async def nueva(b, reducir=False, demo=DEMO):
    c = await b.new_context(viewport={"width": 393, "height": 852}, locale="es-ES", has_touch=True, is_mobile=True, device_scale_factor=2, reduced_motion="reduce" if reducir else "no-preference")
    if FECHA: await c.clock.install(time=FECHA)
    await c.grant_permissions(["clipboard-read", "clipboard-write"], origin="http://localhost:8765")
    await c.add_init_script("localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(demo)) + "); localStorage.setItem('m1m0ney2.ultimaApertura', new Date().toISOString().slice(0,10));")
    pg = await c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    await pg.goto(URL); await pg.wait_for_timeout(2200)
    return c, pg, errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c, pg, errs = await nueva(b); J = lambda s: pg.evaluate(s); cdp = await c.new_cdp_session(pg)
        # Abrir desde Análisis con el botón ⤢
        await J("ui.lab='rendimiento'; irA('patrimonio','analisis'); 0"); await pg.wait_for_timeout(400)
        await pg.click('[data-hudabre="total"]'); await pg.wait_for_timeout(1000)
        r = await J("(()=>{const h=document.querySelector('#hud');return [!!h, h.getAttribute('role'), h.getAttribute('aria-modal'), document.querySelector('#app').inert, getComputedStyle(h).backdropFilter||'none', [...h.querySelectorAll('*')].some(e=>{const b=getComputedStyle(e).backdropFilter;return b&&b!=='none'})]})()")
        ok("Abrir · ⤢ abre el HUD (dialog modal, la app debajo inerte, sin backdrop-filter)", r[0] and r[1] == "dialog" and r[2] == "true" and r[3] and not r[5], r)
        await pg.screenshot(path=SHOT + "hud-1-vertical.png")
        # 8 · Consulta con un dedo: la foto más cercana en x y sus cifras exactas
        g = await J("(()=>{const r=document.querySelector('.hud-graf').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
        x, y = g[0] + g[2] * 0.43, g[1] + g[3] * 0.62  # 2.11: gráfico a todo el ancho; lejos de las etiquetas de objetivos
        await toque(cdp, "touchStart", [(x, y)]); await pg.wait_for_timeout(60)
        await toque(cdp, "touchMove", [(x + 3, y)]); await pg.wait_for_timeout(60); await toque(cdp, "touchEnd", []); await pg.wait_for_timeout(120)
        r = await J("""((x)=>{const G=HUD.G, gr=document.querySelector('.hud-graf').getBoundingClientRect(), lx=x-gr.left, t=G.tDeX(lx);
          let best=null,dd=1e18; HUD.d.val.forEach(k=>{const tk=HUD.d.ts[k]; if(tk<HUD.win.t0||tk>HUD.win.t1) return; const d=Math.abs(tk-t); if(d<dd){dd=d;best=k}});
          const p=HUD.d.pts[HUD.sel], c=porId(S.cortes,p.corteId), tt=totales(S,c);
          return [HUD.sel===best, p.vale===tt.val && p.pusiste===tt.inv, document.querySelector('.hud-lect').innerText.includes(eur(tt.val,2)), document.querySelector('.hud-lect .hud-et').textContent]})(%s)""" % (x + 3))
        ok("8 · un toque en x consulta la foto más cercana y el panel enseña su cifra exacta", all(r[:3]), r)
        await pg.screenshot(path=SHOT + "hud-2-consulta.png")
        # Al soltar la consulta se queda; tocar fuera la quita
        queda = await J("HUD.sel!=null")
        await pg.mouse.click(200, 846); await pg.wait_for_timeout(100)
        ok("Consulta · se queda al soltar y se quita al tocar fuera", queda and await J("HUD.sel==null"))
        # 1 (motor) · serie total = Patrimonio en cada foto
        r = await J("(()=>{const s=serie(S,{fuente:{tipo:'total'}}); return cortesOrdenados(S).every((c,i)=>{const t=totales(S,c),p=s.puntos[i];return p&&p.vale===t.val&&p.pusiste===t.inv&&p.mercado===t.val-t.inv})})()")
        ok("1 · serie(total) da en cada foto el mismo vale, pusiste y mercado que Patrimonio, al céntimo", r)
        # Medir con dos dedos quietos
        x1, x2, yy = g[0] + g[2] * 0.2, g[0] + g[2] * 0.8, g[1] + g[3] * 0.5
        await toque(cdp, "touchStart", [(x1, yy)]); await pg.wait_for_timeout(30)
        await toque(cdp, "touchStart", [(x1, yy), (x2, yy)]); await pg.wait_for_timeout(200)
        await toque(cdp, "touchMove", [(x1 + 1, yy), (x2 - 1, yy)]); await pg.wait_for_timeout(80)
        r = await J("[!!HUD.med, HUD.med&&HUD.med.a<HUD.med.b, document.querySelector('.hud-lect').innerText]")
        await toque(cdp, "touchEnd", []); await pg.wait_for_timeout(120)
        ok("Medir · dos dedos quietos miden un tramo (al levantarlos vuelve la lectura) con rentabilidad anual y mayor caída", r[0] and r[1] and await J("!HUD.med") and "MIDIENDO" in r[2].upper() and "Rentabilidad anual" in r[2] and "Mayor caída" in r[2], r[2].replace("\n", " · "))
        # 5 · TIR del tramo = tirAnual; menos de 3 meses: «necesito 3 meses»
        r = await J("(()=>{const v=HUD.d.val, a=HUD.d.pts[v[v.length-13]].fecha, b=HUD.d.pts[v[v.length-1]].fecha; return [tirFuente(S,{tipo:'total'},a,b)===tirAnual(S,a,b), tirAnual(S,a,b)]})()")
        await J("HUD.med={a:HUD.d.val[HUD.d.val.length-3],b:HUD.d.val[HUD.d.val.length-1]}; hudLectura(); 0")
        corto = await J("document.querySelector('.hud-lect').innerText")
        ok("5 · la TIR del tramo coincide con tirAnual y un tramo de 2 meses dice «necesito 3 meses»", r[0] and r[1] is not None and "necesito 3 meses" in corto, [r, corto.split("\n")[-2:]])
        # Pellizco: zoom, no medida
        await J("HUD.med=null; HUD.sel=null; hudReticula(); hudLectura(); 0")
        span0 = await J("HUD.win.t1-HUD.win.t0")
        cx = g[0] + g[2] / 2
        await toque(cdp, "touchStart", [(cx - 30, yy), (cx + 30, yy)]); await pg.wait_for_timeout(16)
        for k in range(1, 7): await toque(cdp, "touchMove", [(cx - 30 - 16 * k, yy), (cx + 30 + 16 * k, yy)]); await pg.wait_for_timeout(16)
        await toque(cdp, "touchEnd", []); await pg.wait_for_timeout(150)
        span1 = await J("HUD.win.t1-HUD.win.t0"); medz = await J("!!HUD.med")
        ok("Pellizcar · separar los dedos acerca (ventana más corta) y no mide", span1 < span0 * 0.8 and not medz, [round(span0 / 864e5), round(span1 / 864e5)])
        # Doble toque: vuelve al rango
        await toque(cdp, "touchStart", [(cx, yy)]); await toque(cdp, "touchEnd", []); await pg.wait_for_timeout(80)
        await toque(cdp, "touchStart", [(cx, yy)]); await toque(cdp, "touchEnd", []); await pg.wait_for_timeout(150)
        ok("Doble toque · vuelve al rango elegido", abs(await J("HUD.win.t1-HUD.win.t0") - span0) < 864e5, "")
        # Mini-mapa: arrastrar la ventana mueve el rango
        await J("document.querySelector('[data-hud=\"rango:6M\"]').click(); 0"); await pg.wait_for_timeout(300)
        m = await J("(()=>{const r=document.querySelector('.hud-mapa').getBoundingClientRect(), M=HUD.mapa; return [r.left+ (M.X(HUD.win.t0)+M.X(HUD.win.t1))/2, r.top+r.height/2]})()")
        w0 = await J("HUD.win.t0")
        await toque(cdp, "touchStart", [(m[0], m[1])])
        for k in range(1, 6): await toque(cdp, "touchMove", [(m[0] - 20 * k, m[1])]); await pg.wait_for_timeout(16)
        await toque(cdp, "touchEnd", []); await pg.wait_for_timeout(120)
        ok("Mini-mapa · arrastrar la ventana se mueve por la historia", await J("HUD.win.t0") < w0 - 30 * 864e5, "")
        # 14 · Accesibilidad: botones ≥ 44, gráfico role=img con resumen
        r = await J("(()=>{const bs=[...document.querySelectorAll('#hud button')].filter(b=>b.offsetParent); const peq=bs.filter(b=>{const r=b.getBoundingClientRect();return r.width<44-0.5||r.height<44-0.5}).map(b=>b.textContent.trim()||b.getAttribute('aria-label')); const g=document.querySelector('.hud-graf'); return [bs.length, peq, g.getAttribute('role'), g.getAttribute('aria-label')]})()")
        ok("14 · todos los botones del HUD miden ≥ 44×44 y el gráfico es role=img con una frase resumen", not r[1] and r[2] == "img" and "de " in (r[3] or ""), r)
        # Tabla y Copiar · 11
        await J("document.querySelector('[data-hud=\"rango:1A\"]').click(); 0"); await pg.wait_for_timeout(200)
        await J("document.querySelector('[data-hud=\"vista:tabla\"]').click(); 0"); await pg.wait_for_timeout(300)
        nf = await J("document.querySelectorAll('.hud-tabla tbody tr').length")
        roles = await J("[!!document.querySelector('.hud-tabla thead th[scope=col]'), !!document.querySelector('.hud-tabla tbody th[scope=row]'), Math.round(document.querySelector('.hud-tabla tbody tr').getBoundingClientRect().height)]")
        await pg.screenshot(path=SHOT + "hud-5-tabla.png")
        await pg.click('[data-hud="copiar"]'); await pg.wait_for_timeout(300)
        txt = await J("navigator.clipboard.readText()"); filas = txt.split("\n")
        import re
        bien = len(filas) == nf + 1 and all(len(f.split("\t")) == 5 for f in filas) and re.match(r"^\d\d/\d\d/\d{4}\t-?\d+,\d\d\t", filas[1]) and "." not in filas[1].split("\t")[1]
        aviso = await J("(document.querySelector('.hud-aviso')||{}).textContent")
        ok("11 · «Copiar» da una fila por foto del rango más la cabecera (tabuladores, coma decimal, dd/mm/aaaa) y avisa", bien and aviso == "Tabla copiada · %d fotos" % nf, [nf, filas[:2], aviso])
        ok("Tabla · roles de tabla y filas de 44 px", roles[0] and roles[1] and roles[2] >= 44, roles)
        # tocar una fila la consulta en el gráfico
        k2 = await J("+document.querySelectorAll('.hud-tabla tbody tr')[3].dataset.hud.split(':')[1]")
        await pg.click(".hud-tabla tbody tr:nth-child(4) .hud-fila"); await pg.wait_for_timeout(250)
        ok("Tabla · tocar una fila la consulta en el gráfico", await J("HUD.vista==='grafico' && HUD.sel===%d" % k2) and await J("document.querySelector('.hud-ret.ra').style.display!=='none'"))
        # 9 · Giro: u = y, v = innerWidth − x; márgenes = insets de arriba y abajo
        await J("document.querySelector('[data-hud=\"girar\"]').click(); 0"); await pg.wait_for_timeout(350)
        await J("document.querySelector('[data-hud=\"rango:2A\"]').click(); 0"); await pg.wait_for_timeout(300)
        r0 = await J("(()=>{const p=hudPunto(300,500,90); const q=hudPunto(300,500,-90); return [p.u,p.v,q.u,q.v]})()")
        gr = await J("(()=>{const r=document.querySelector('.hud-graf').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
        cxp, cyp = gr[0] + gr[2] * 0.5, gr[1] + gr[3] * 0.35   # en el cliente; en el HUD girado, u = cyp
        await toque(cdp, "touchStart", [(cxp, cyp)]); await toque(cdp, "touchEnd", []); await pg.wait_for_timeout(150)
        r = await J("""((x,y)=>{const o=hudOrigen(document.querySelector('.hud-graf')), u=y, lx=u-o.u, t=HUD.G.tDeX(lx);
            let best=null,dd=1e18; HUD.d.val.forEach(k=>{const tk=HUD.d.ts[k]; if(tk<HUD.win.t0-864e5||tk>HUD.win.t1+864e5) return; const d=Math.abs(tk-t); if(d<dd){dd=d;best=k}}); return [HUD.sel, best]})(%s,%s)""" % (cxp, cyp))
        pads = await J("(()=>{const u=document.querySelector('.hud-util'), cs=getComputedStyle(u); return [cs.getPropertyValue('--ul').trim(), cs.getPropertyValue('--ur').trim(), document.querySelector('#hud').style.width, document.querySelector('#hud').style.height]})()")
        ok("9 · girado +90°: un toque en el cliente (x, y) consulta el punto u = y, v = innerWidth − x; márgenes izq./der. = insets de arriba/abajo", r0 == [500, 93, 352, 300] and r[0] == r[1] and r[0] is not None and "safe-area-inset-top" in await J("getComputedStyle(document.querySelector('.hud-util')).getPropertyValue('--ul')") or (r0 == [500, 93, 352, 300] and r[0] == r[1] and pads[0] in ("0px", "env(safe-area-inset-top, 0px)", "var(--safe-t)")), [r0, r, pads])
        await pg.screenshot(path=SHOT + "hud-3-girado.png")
        # medir en horizontal
        await J("HUD.med={a:HUD.d.val[HUD.d.val.length-20],b:HUD.d.val[HUD.d.val.length-1]}; hudReticula(); hudLectura(); 0"); await pg.wait_for_timeout(100)
        await pg.screenshot(path=SHOT + "hud-4-girado-midiendo.png")
        await J("document.querySelector('[data-hud=\"girar\"]').click(); 0"); await pg.wait_for_timeout(300)
        # Capas: proyección y «cuándo llegas»
        await J("HUD.med=null; document.querySelector('[data-hud=\"capas\"]').click(); 0"); await pg.wait_for_timeout(200)
        pronto = await J("[...document.querySelectorAll('.hud-capas button[disabled]')].map(b=>b.textContent)")
        await J("document.querySelector('[data-hud=\"capa:proyeccion\"]').click(); 0"); await pg.wait_for_timeout(200)
        await pg.screenshot(path=SHOT + "hud-6-capas.png")
        nota = await J("document.querySelector('.hud-nota').textContent")
        await J("document.querySelector('[data-hud=\"cerrarHoja\"]').click(); 0"); await pg.wait_for_timeout(250)
        ll = await J("document.querySelector('.hud-lect').innerText")
        cap = await J("(()=>{const b=document.querySelector('[data-hud=\"capas\"]');return (b.getAttribute('aria-label')||b.textContent).split(' (')[0]})()")  # 2.11: el asa de capas lo dice en su nombre accesible
        ok("Capas · siete casillas, sin «Pronto»; la proyección pone «Todo + futuro», el cono y «cuándo llegas»; la nota dice «No es una previsión»", pronto == ["Compras"] and "No es una previsión" in nota and "CUÁNDO LLEGAS" in ll.upper() and "Con la media" in ll and cap == "Capas · 6" and await J("!!document.querySelector('.hud-cono') && !!document.querySelector('.hud-futuro')"), [pronto, ll.replace("\n", " · "), cap])
        await pg.screenshot(path=SHOT + "hud-6-proyeccion.png")
        await J("cerrarHud(true); 0"); await pg.wait_for_timeout(200)
        # Posición en modo precio desde la ficha
        await J("hojaVerPos('p-msci'); 0"); await pg.wait_for_timeout(400)
        await pg.click('#hoja [data-hudabre="posicion:p-msci"]'); await pg.wait_for_timeout(900)
        r = await J("[HUD.modo, document.querySelector('.hud-selector').textContent, document.querySelector('.hud-lect').innerText]")
        await pg.screenshot(path=SHOT + "hud-7-precio.png")
        # 4 · coste medio en la última foto = coste FIFO de la ficha
        r4 = await J("(()=>{const s=serie(S,{fuente:{tipo:'posicion',id:'p-msci'}}), l=s.puntos.filter(Boolean).pop(), u=ultimoCorte(S), e=u.v['p-msci']; return [l.costeMedio, Math.round(costeFIFO(S,'p-msci',e.units,u.date)/e.units), Math.round(e.inv/e.units)]})()")
        ok("Posición · desde la ficha abre «MSCI WORLD · PRECIO» con precio, «sobre tu coste medio», participaciones y máximo", r[0] == "precio" and "PRECIO" in r[1].upper() and "sobre tu coste medio" in r[2] and "participaciones" in r[2] and "máximo" in r[2], r[2].replace("\n", " · "))
        ok("4 · el coste medio en la última foto coincide con el coste FIFO de la ficha", r4[0] == r4[1] == r4[2], r4)
        await J("document.querySelector('[data-hud=\"girar\"]').click(); 0"); await pg.wait_for_timeout(300)
        lat = await J("[...document.querySelectorAll('.hud-lat .hud-et')].map(e=>e.textContent)")
        await pg.screenshot(path=SHOT + "hud-8-precio-girado.png")
        ok("Posición · en horizontal, paneles Ganancia, Rentabilidad anual y Si vendieras hoy (≈, estimación)", lat == ["Ganancia", "Rentabilidad anual", "Si vendieras hoy"] and "estimación" in await J("document.querySelector('.hud-lado').innerText"), lat)
        await J("document.querySelector('[data-hud=\"girar\"]').click(); 0"); await pg.wait_for_timeout(200)
        # Cerrar: Escape devuelve el foco al ⤢ (la ficha sigue abierta)
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(450)
        r = await J("[!document.querySelector('#hud'), document.activeElement && document.activeElement.dataset.hudabre, !document.querySelector('#hoja').hidden, document.querySelector('#app').inert]")
        ok("Cerrar · Escape cierra, el foco vuelve al ⤢ y la ficha sigue abierta", r[0] and r[1] == "posicion:p-msci" and r[2] and not r[3], r)
        await J("cerrarHoja(); 0"); await pg.wait_for_timeout(300)
        # Cerrar deslizando hacia abajo desde la cabecera
        await J("irA('inicio'); 0"); await pg.wait_for_timeout(400)
        await pg.click(".mini-tend"); await pg.wait_for_timeout(700)
        abierto = await J("!!HUD && HUD.fuente.tipo==='total'")
        await toque(cdp, "touchStart", [(200, 60)])
        for k in range(1, 9): await toque(cdp, "touchMove", [(200, 60 + 14 * k)]); await pg.wait_for_timeout(16)
        await toque(cdp, "touchEnd", []); await pg.wait_for_timeout(500)
        ok("Inicio · tocar el minigráfico abre el total y deslizar hacia abajo la cabecera lo cierra", abierto and await J("!HUD && !document.querySelector('#hud')"))
        # 13 · Rendimiento: 600 fotos, consulta sin tareas largas
        await J("""(()=>{const t0=Date.UTC(1976,0,31); const cs=[]; for(let i=0;i<600;i++){const d=new Date(t0); d.setUTCMonth(d.getUTCMonth()+i); const iso=d.toISOString().slice(0,10); cs.push({id:'z'+i,date:iso,createdAt:iso+'T20:00:00Z',fx:{},v:{'p-msci':{val:100000+i*900+Math.round(Math.sin(i/7)*20000),inv:100000+i*700}}});}
           window._cortesReales=S.cortes; S.cortes=cs; abrirHud({fuente:{tipo:'posicion',id:'p-msci'},modo:'valor'}); document.querySelector('[data-hud="rango:todo"]').click(); })(); 0""")
        await pg.wait_for_timeout(500)
        await J("window._lt=[]; new PerformanceObserver(l=>l.getEntries().forEach(e=>window._lt.push(e.duration))).observe({type:'longtask',buffered:false}); window._fr=[]; (function f(t){window._fr.push(t); if(window._fr.length<400) requestAnimationFrame(f)})(performance.now()); 0")
        g2 = await J("(()=>{const r=document.querySelector('.hud-graf').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
        await toque(cdp, "touchStart", [(g2[0] + 10, g2[1] + g2[3] / 2)])
        for k in range(60): await toque(cdp, "touchMove", [(g2[0] + 10 + k * (g2[2] - 20) / 60, g2[1] + g2[3] / 2)]); await pg.wait_for_timeout(16)
        await toque(cdp, "touchEnd", []); await pg.wait_for_timeout(100)
        r = await J("(()=>{const f=window._fr, d=[]; for(let i=1;i<f.length;i++) d.push(f[i]-f[i-1]); d.sort((a,b)=>a-b); return [window._lt.length? Math.max(...window._lt):0, d.length? Math.round(1000/(d.reduce((a,b)=>a+b,0)/d.length)) : 0, HUD.d.val.length]})()")
        ok("13 · arrastrar sobre 600 fotos: ninguna tarea larga de más de 50 ms y ~60 fps", r[0] <= 50 and r[1] >= 55 and r[2] == 600, r)
        await J("cerrarHud(true); S.cortes=window._cortesReales; 0")
        # ---------- Comparar (fase 5) ----------
        await J("ui.lab='rendimiento'; irA('patrimonio','analisis'); 0"); await pg.wait_for_timeout(400)
        await pg.click('[data-hudcmp="mejor"]'); await pg.wait_for_timeout(700)
        r = await J("[HUD.cmp.modo, HUD.cmp.series.map(f=>f.id), HUD.cmp.refs, HUD.cmp.series.every(f=>!esParado(S,porId(S.posiciones,f.id)))]")
        ok("Análisis · «¿Qué te ha ido mejor?» abre Rendimiento con las 4 mayores posiciones que no son dinero parado, más la inflación", r[0] == "rendimiento" and len(r[1]) == 4 and r[2] == ["infl"] and r[3], r)
        await pg.screenshot(path=SHOT + "cmp-1-rendimiento.png")
        rk = await J("[...document.querySelectorAll('.cmp-rfila')].map(b=>[b.classList.contains('ref'), b.querySelector('b').textContent, b.lastElementChild.textContent])")
        vals = [float(x[1].replace('+','').replace('−','-').replace('\u202f','').replace(' ','').replace('%','').replace(',','.')) for x in rk if not x[0]]
        ok("Rendimiento · ranking de mayor a menor; la referencia en cursiva y con «—» en caída", vals == sorted(vals, reverse=True) and any(x[0] and x[2] == "—" for x in rk), rk)
        # índice: cada serie parte de 0 % en su primera foto del rango
        r = await J("(()=>{const L=HUD.d.lineas.filter(l=>!l.ref), v=HUD.G.vis.filter(k=>HUD.d.ts[k]>=HUD.win.t0); return L.map(l=>{const k=v.find(k=>l.vals[k]!=null); return Math.abs(l.vals[k])<1e-9})})()")
        ok("Rendimiento · cada serie parte de 0 % en su primera foto del rango", all(r), r)
        await pg.click('.cmp-rfila:nth-of-type(2)'); await pg.wait_for_timeout(200)
        r = await J("[HUD.cmp.resalta, document.querySelectorAll('.cmp-l.tenue').length, HUD.d.lineas.length]")
        ok("Rendimiento · tocar una fila del ranking resalta su serie y baja las demás", r[0] is not None and r[1] == r[2] - 1, r)
        # 10 · límites: con 4 series, la quinta no entra; las referencias sí
        await J("document.querySelector('[data-hud=\"cmpElegir\"]').click(); 0"); await pg.wait_for_timeout(250)
        await J("[...document.querySelectorAll('.cmp-chip[aria-pressed=false][data-hud^=\"cmpSerie:familia\"]')][0].click(); 0"); await pg.wait_for_timeout(150)
        lleno = await J("(document.querySelector('.cmp-lleno')||{}).textContent")
        await J("document.querySelector('[data-hud=\"cmpSerie:posicion:p-btc\"]').click(); 0"); await pg.wait_for_timeout(150)
        n5 = await J("HUD.cmpB.series.length")
        await J("document.querySelector('[data-hud=\"cmpRef:esp\"]').click(); 0"); await pg.wait_for_timeout(150)
        nr = await J("HUD.cmpB.refs.length"); prac = await J("!!document.querySelector('[data-hud=\"cmpSerie:posicion:p-ref\"]')")
        await pg.screenshot(path=SHOT + "cmp-0-hoja.png")
        ok("10 · con 5 series la sexta no se puede añadir («5 de 5 · quita una…»); las referencias sí", n5 == 5 and nr == 2 and lleno == "5 de 5 · quita una para añadir otra", [n5, nr, lleno])
        # índice propio: la posición de práctica «MSCI World · referencia» se compara como una serie más
        await J("document.querySelector('[data-hud=\"cmpSerie:posicion:p-sp\"]').click(); 0"); await pg.wait_for_timeout(100)
        await J("document.querySelector('[data-hud=\"cmpSerie:posicion:p-ref\"]').click(); 0"); await pg.wait_for_timeout(100)
        await J("document.querySelector('[data-hud=\"cmpAplicar\"]').click(); 0"); await pg.wait_for_timeout(300)
        r = await J("[HUD.cmp.series.map(f=>f.id).includes('p-ref'), document.querySelector('.cmp-rank').innerText.toLowerCase().includes('práctica'), HUD.cmp.refs]")
        ok("Índice propio · «MSCI World · referencia» (práctica) entra en «De práctica» y se compara con la etiqueta «práctica»", prac and r[0] and r[1] and r[2] == ["infl", "esp"], r)
        # Peso
        await J("document.querySelector('[data-hud=\"cmpVer:peso\"]').click(); 0"); await pg.wait_for_timeout(300)
        r = await J("(()=>{const P=HUD.d.peso; return P.porK.filter(Boolean).every(m=>Math.abs(Object.values(m).reduce((a,b)=>a+b,0)-100)<=0.1)})()")
        obj = await J("[document.querySelectorAll('.cmp-obj').length, document.querySelector('.cmp-abajo').innerText]")
        await pg.screenshot(path=SHOT + "cmp-3-peso.png")
        ok("7 · Peso: cada foto suma 100 % (±0,1), con las líneas doradas de tu objetivo y «Hoy contra tu objetivo»", r and obj[0] >= 1 and "HOY CONTRA TU OBJETIVO" in obj[1].upper() and ("falta" in obj[1] or "sobra" in obj[1]), obj[1][:90])
        # Años
        await J("document.querySelector('[data-hud=\"serie\"]').click(); 0"); await pg.wait_for_timeout(200)
        await J("document.querySelector('[data-hud=\"compararAnios\"]').click(); 0"); await pg.wait_for_timeout(300)
        r = await J("[HUD.cmp.anios, HUD.d.anios.every(a=>a.vals.every(v=>!v||v.tuyo+v.mercado===v.cambio)), document.querySelector('.cmp-lect').innerText, document.querySelector('.cmp-abajo').innerText]")
        await pg.screenshot(path=SHOT + "cmp-2-anios.png")
        ok("6 · Años: los 3 últimos, y en cada punto tuyo + mercado = cambio al céntimo; panel «A <mes>» y «Año entero»", len(r[0]) == 3 and r[1] and r[2].startswith("A ") and "AÑO ENTERO" in r[3].upper(), [r[0], r[2][:40]])
        await J("cerrarHud(true); 0"); await pg.wait_for_timeout(200)
        # Ficha: «Comparar con…» deja elegida la posición; Resumen: «Ver en el tiempo» abre Peso
        await J("hojaVerPos('p-etf'); 0"); await pg.wait_for_timeout(400)
        await pg.click('#hoja [data-hudcmp="pos:p-etf"]'); await pg.wait_for_timeout(500)
        r = await J("[HUD.hoja, HUD.cmpB && HUD.cmpB.series.map(f=>f.id), !!document.querySelector('[data-hud=\"cmpMoneda\"]')]")
        ok("Ficha · «Comparar con…» abre la hoja con la posición ya elegida (y «En euros ▾» por ir en dólares)", r[0] == "comparar" and r[1] == ["p-etf"] and r[2], r)
        await J("cerrarHud(true); cerrarHoja(); irA('patrimonio','resumen'); 0"); await pg.wait_for_timeout(500)
        await pg.click('[data-hudcmp^="peso:"]'); await pg.wait_for_timeout(500)
        ok("Resumen · «Ver en el tiempo» abre Comparar en Peso con la dimensión del reparto", await J("HUD.cmp.modo==='peso' && HUD.cmp.dim===ui.agrupar"))
        await J("cerrarHud(true); 0")
        ok("Sin errores de JavaScript", not errs, errs)
        await c.close()
        # 12 · Reducir movimiento: sin arranque y sin anillo que gira
        c, pg, errs = await nueva(b, reducir=True); J = lambda s: pg.evaluate(s)
        await J("ui.lab='rendimiento'; irA('patrimonio','analisis'); 0"); await pg.wait_for_timeout(300)
        await pg.click('[data-hudabre="total"]'); await pg.wait_for_timeout(100)
        r = await J("[document.getAnimations().filter(a=>a.effect&&a.effect.target&&a.effect.target.closest&&a.effect.target.closest('#hud')).length, getComputedStyle(document.querySelector('.r-anillo')).animationName]")
        ok("12 · con «reducir movimiento» no hay arranque ni anillo que gira", r[0] == 0 and r[1] == "none", r)
        await c.close()
        # 15 · Sin cambios en las cifras: los mismos datos dan en 2.5.0 lo mismo que en 2.4.0
        cifras = "(()=>{const u=estadoAlDia(S),t=totales(S,u);return [t.val,t.inv,t.val-t.inv,Math.round(tirAnual(S)*1e6),impuestoLatente(S,u).total,gananciasRealizadas(S,'2025').ganancia]})()"
        c, pg, errs = await nueva(b); nuevo = await pg.evaluate(cifras); await c.close()
        global URL
        URL0 = URL; URL = "http://localhost:8765/m1m0ney/old240/index.html"
        c, pg, errs2 = await nueva(b); viejo = await pg.evaluate(cifras); await c.close(); URL = URL0
        ok("15 · sin cambios en las cifras: patrimonio, aportado, beneficio, TIR, impuesto y ganancias como en la 2.4.0", nuevo == viejo, [nuevo, viejo])
        await b.close()
    mal = [n for n, c, d in res if not c]
    print("\n%d de %d bien" % (len(res) - len(mal), len(res)))
    sys.exit(1 if mal else 0)
asyncio.run(main())
