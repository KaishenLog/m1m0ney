#!/usr/bin/env python3
"""2.9 · Dibujar en el gráfico a pantalla completa (Playwright). Servir /home/claude/site en :8765."""
import asyncio, json, os
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json")); DEMO["settings"]["entradaVista"] = "2.22.0"
FECHA = os.environ.get("FECHA", "2026-12-08T10:00:00")
SHOT = "/home/claude/rev/f29/"
res = []
def ok(n, cond, det=""): res.append((n, bool(cond), det)); print(("✓ " if cond else "✗ ") + n + (" · " + str(det)[:220] if det != "" else ""))

async def herr(pg, h):
    if not await pg.evaluate("!!document.querySelector('.dib-abanico')"): await pg.click('[data-hud="dibujar"]'); await pg.wait_for_timeout(350)
    await pg.wait_for_timeout(350); await pg.click('.dib-abanico [data-hud="dibH:%s"]' % h); await pg.wait_for_timeout(150)
async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(viewport={"width": 393, "height": 852}, locale="es-ES", device_scale_factor=2, has_touch=True)
        await c.clock.install(time=FECHA)
        await c.add_init_script("if(!sessionStorage.getItem('t')){sessionStorage.setItem('t',1);localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(DEMO)) + ");localStorage.setItem('m1m0ney2.ultimaApertura','" + FECHA[:10] + "');}")
        pg = await c.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:200])); pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:200]))
        J = pg.evaluate
        await pg.goto(URL); await pg.wait_for_timeout(1200)
        antes = await J("(()=>{const t=totales(S,ultimoCorte(S));return [t.val,t.inv]})()")
        await J("abrirHud({fuente:{tipo:'total'}}); 0"); await pg.wait_for_timeout(900)
        r = await J("[!!document.querySelector('[data-hud=dibujar]'), !!document.querySelector('.dib-dock')]")
        ok("1 · el gráfico a pantalla completa tiene «Dibujar» y la barra no sale hasta tocarlo", r[0] and not r[1], r)
        await pg.click('[data-hud="dibujar"]'); await pg.wait_for_timeout(400)
        r = await J("[[...document.querySelectorAll('.dib-abanico .dib-h small')].map(x=>x.textContent), document.querySelector('[data-hud=dibujar]').getAttribute('aria-pressed'), Math.min(...[...document.querySelectorAll('.dib-h')].map(b=>b.offsetHeight)), [...document.querySelectorAll('.dib-dock .dib-p span')].map(x=>x.textContent)]")
        ok("2 · el lápiz abre el abanico con las 8 herramientas (54 px) y el panel lleva Deshacer, Imán, Borrar todo y Listo", r[0][:8] == ["Mover", "Tendencia", "Rayo", "Nivel", "Fecha", "Zona", "Medir", "Nota"] and r[1] == "true" and r[2] >= 52 and r[3] == ["Deshacer", "Imán", "Borrar todo", "Listo"], r)
        g = await J("(()=>{const r=document.querySelector('.hud-graf').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
        X = lambda f: g[0] + g[2] * f; Y = lambda f: g[1] + g[3] * f
        # Tendencia: arrastrar de un punto a otro
        await herr(pg, 'tendencia')
        f = await J("(()=>{const v=HUD.G.vis.filter(k=>HUD.d.ts[k]>=HUD.win.t0),r=document.querySelector('.hud-graf').getBoundingClientRect();return [v[4],v[v.length-4]].map(k=>[r.left+HUD.G.x(HUD.d.ts[k])+6,r.top+HUD.G.y(hudA(k))+8])})()")
        await pg.mouse.move(*f[0]); await pg.mouse.down(); await pg.mouse.move(X(.5), Y(.4), steps=6); await pg.mouse.move(*f[1], steps=6); await pg.mouse.up(); await pg.wait_for_timeout(300)
        l = await J("S.dibujos[dibClave()]")
        ok("3 · arrastrar con «Tendencia» dibuja una línea guardada en fecha y valor (no en píxeles)", l and len(l) == 1 and l[0]["tipo"] == "tendencia" and l[0]["a"]["t"] < l[0]["b"]["t"] and l[0]["b"]["v"] > l[0]["a"]["v"], l)
        r = await J("[HUD.dib.herr, !!document.querySelector('.dib-sel'), document.querySelector('.hud-dib .dib-o.sel') && document.querySelector('.hud-dib .dib-o.sel').textContent]")
        ok("4 · al acabar vuelve a «Mover», la línea queda elegida con su barra (colores, borrar) y dice su % de cambio", r[0] == "cursor" and r[1] and "%" in (r[2] or ""), r)
        await pg.screenshot(path=SHOT + "1-tendencia.png")
        # Imán: el punto inicial se pega a una foto si cae cerca
        r = await J("(()=>{const o=S.dibujos[dibClave()][0];return [HUD.d.val.some(k=>HUD.d.ts[k]===o.a.t), HUD.d.val.some(k=>HUD.d.ts[k]===o.b.t)]})()")
        ok("5 · con el imán, los extremos caen en fechas de tus fotos", r[0] and r[1], r)
        # Nivel (horizontal) con un toque
        await herr(pg, 'horizontal'); await pg.mouse.click(X(.5), Y(.55)); await pg.wait_for_timeout(300)
        l = await J("S.dibujos[dibClave()]")
        r = await J("[...document.querySelectorAll('.hud-dib .dib-chip text')].map(t=>t.textContent)")
        ok("6 · «Nivel» con un toque: línea horizontal con su valor en el eje", len(l) == 2 and l[1]["tipo"] == "horizontal" and "b" not in l[1] and any("k" in t or "€" in t for t in r), [l[1], r])
        # Medir: dos toques (toca, toca)
        await herr(pg, 'medida'); await pg.mouse.click(X(.3), Y(.6)); await pg.wait_for_timeout(200)
        pend = await J("!!HUD.dib.pend"); await pg.mouse.click(X(.7), Y(.35)); await pg.wait_for_timeout(300)
        l = await J("S.dibujos[dibClave()]")
        txt = await J("[...document.querySelectorAll('.hud-dib .dib-o.sel .dib-chip text')].map(t=>t.textContent).join(' ')")
        ok("7 · «Medir» con dos toques: dice cuánto cambió en €, en % y en el tiempo", pend and l[-1]["tipo"] == "medida" and "%" in txt and "€" in txt, txt)
        await pg.screenshot(path=SHOT + "2-medir.png")
        # Nota con texto
        await herr(pg, 'nota'); await pg.mouse.click(X(.45), Y(.25)); await pg.wait_for_timeout(300)
        await pg.fill("#dibTxt", "Compré tras la caída"); await pg.click(".dib-texto .dib-ok"); await pg.wait_for_timeout(300)
        l = await J("S.dibujos[dibClave()]")
        ok("8 · «Nota» pide el texto y lo enseña en el gráfico", l[-1]["tipo"] == "nota" and l[-1]["txt"] == "Compré tras la caída" and await J("[...document.querySelectorAll('.hud-dib text')].some(t=>t.textContent.includes('Compré tras'))"), l[-1])
        # Elegir, cambiar de color, mover y deshacer
        await J("HUD.dib.sel=null; dibRefrescar(); 0")
        o0 = await J("JSON.stringify(S.dibujos[dibClave()][0])")
        mid = await J("(()=>{const o=S.dibujos[dibClave()][0],a=dibPx(o.a),b=dibPx(o.b),r=document.querySelector('.hud-graf').getBoundingClientRect();return [r.left+a.x+(b.x-a.x)*.88, r.top+a.y+(b.y-a.y)*.88]})()")
        await pg.mouse.click(mid[0], mid[1]); await pg.wait_for_timeout(250)
        r = await J("[HUD.dib.sel===S.dibujos[dibClave()][0].id, !!document.querySelector('.dib-sel')]")
        ok("9 · tocar una línea la elige", r[0] and r[1], r)
        await pg.click('.dib-sel [data-hud="dibColor:1"]'); await pg.wait_for_timeout(200)
        ok("10 · el color cambia y se guarda", await J("S.dibujos[dibClave()][0].c") == 1)
        await pg.mouse.move(mid[0], mid[1]); await pg.mouse.down(); await pg.mouse.move(mid[0] + 40, mid[1] + 30, steps=5); await pg.mouse.up(); await pg.wait_for_timeout(250)
        o1 = await J("S.dibujos[dibClave()][0]")
        ok("11 · arrastrar la línea la mueve entera (fechas y valores)", o1["a"]["t"] != json.loads(o0)["a"]["t"] and o1["a"]["v"] != json.loads(o0)["a"]["v"], [json.loads(o0)["a"], o1["a"]])
        await pg.click('[data-hud="dibDeshacer"]'); await pg.wait_for_timeout(200)
        o2 = await J("S.dibujos[dibClave()][0]")
        ok("12 · Deshacer devuelve la línea a su sitio", o2["a"] == json.loads(o0)["a"] and o2["c"] == 1, o2)
        # Zoom: la línea sigue anclada a sus fechas y valores
        px0 = await J("(()=>{const o=S.dibujos[dibClave()][0];return dibPx(o.a)})()")
        await J("HUD.libre=true; hudPonVentana(HUD.win.t0+(HUD.win.t1-HUD.win.t0)*.25, HUD.win.t1); 0"); await pg.wait_for_timeout(300)
        r = await J("(()=>{const o=S.dibujos[dibClave()][0], p=dibPx(o.a), line=document.querySelector('.hud-dib .dib-o line'); return [p, +line.getAttribute('x1'), HUD.G.tDeX(+line.getAttribute('x1'))-o.a.t]})()")
        ok("13 · al acercar, el dibujo se recoloca con el gráfico (sigue en su fecha y valor)", abs(r[0]["x"] - r[1]) < 1 and abs(r[2]) < 864e5 and abs(r[0]["x"] - px0["x"]) > 5, r)
        # Atajos de teclado
        await pg.keyboard.press("h"); h1 = await J("HUD.dib.herr"); await pg.keyboard.press("Escape"); h2 = await J("[HUD.dib.herr, !!document.getElementById('hud')]")
        await J("HUD.dib.sel=S.dibujos[dibClave()][1].id; dibRefrescar(); 0"); n0 = await J("S.dibujos[dibClave()].length")
        await pg.keyboard.press("Delete"); n1 = await J("S.dibujos[dibClave()].length")
        await pg.keyboard.press("Control+z"); n2 = await J("S.dibujos[dibClave()].length")
        ok("14 · atajos: H nivel, Esc suelta (sin cerrar el gráfico), Supr borra y Ctrl+Z deshace", h1 == "horizontal" and h2 == ["cursor", True] and n1 == n0 - 1 and n2 == n0, [h1, h2, n0, n1, n2])
        # Pellizcar (dos dedos) con una herramienta no dibuja nada
        await herr(pg, 'tendencia'); n0 = await J("S.dibujos[dibClave()].length")
        cdp = await c.new_cdp_session(pg)
        async def toque(tipo, pts): await cdp.send("Input.dispatchTouchEvent", {"type": tipo, "touchPoints": [{"x": x, "y": y, "id": i} for i, (x, y) in enumerate(pts)]})
        await toque("touchStart", [(X(.4), Y(.5))]); await pg.wait_for_timeout(30)
        await toque("touchStart", [(X(.4), Y(.5)), (X(.6), Y(.5))]); await pg.wait_for_timeout(40)
        for k in range(1, 6): await toque("touchMove", [(X(.4 - k * .03), Y(.5)), (X(.6 + k * .03), Y(.5))]); await pg.wait_for_timeout(30)
        await toque("touchEnd", []); await pg.wait_for_timeout(300)
        r = await J("[S.dibujos[dibClave()].length, HUD.dib.tmp, HUD.libre]")
        ok("15 · dos dedos con una herramienta: acerca el gráfico y no deja dibujos a medias", r[0] == n0 and r[1] is None, r)
        await pg.keyboard.press("Escape")
        # Por serie: otra serie no ve estos dibujos; al volver, siguen
        await J("document.querySelector('[data-hud=serie]').click()"); await pg.wait_for_timeout(300)
        await J("document.querySelector('.hud-hoja [data-hud^=\"fuente:familia\"]').click()"); await pg.wait_for_timeout(500)
        r = await J("[dibClave(), (S.dibujos[dibClave()]||[]).length, document.querySelectorAll('.hud-dib .dib-o').length]")
        ok("16 · cada serie tiene sus propios dibujos", r[1] == 0 and r[2] == 0, r)
        await J("cerrarHud(true); 0")
        # Girado: barra en el lateral
        await J("_hudGiro=90; abrirHud({fuente:{tipo:'total'}}); 0"); await pg.wait_for_timeout(700)
        await J("document.querySelector('[data-hud=dibujar]').click()"); await pg.wait_for_timeout(400)
        r = await J("[!!document.querySelector('.hud-lado [data-hud=dibujar]') && document.querySelectorAll('.dib-abanico .dib-h').length===8 && !!document.querySelector('.hud-lect .dib-dock'), document.querySelectorAll('.hud-dib .dib-o').length]")
        ok("17 · girado: el lápiz va en el lateral, con su abanico, y los dibujos siguen ahí", r[0] and r[1] >= 3, r)
        await pg.screenshot(path=SHOT + "3-girado.png")
        await J("cerrarHud(true); _hudGiro=0; 0")
        # Persisten al recargar y viajan en la copia
        await pg.reload(); await pg.wait_for_timeout(1300)
        r = await J("(S.dibujos['total|valor']||[]).length")
        r2 = await J("(()=>{const a=exportarCSVs(S), m={}; a.forEach(x=>m[x.nombre]=x.texto); const S2=importarCSVs(m); sanear(S2); return [JSON.stringify(S2.dibujos)===JSON.stringify(S.dibujos), (S2.dibujos['total|valor']||[]).length]})()")
        ok("18 · los dibujos se guardan (siguen al recargar) y viajan en la copia", r >= 3 and r2[0], [r, r2])
        r = await J("(()=>{const x=JSON.parse(JSON.stringify(S)); x.dibujos={'total|valor':[{tipo:'tendencia',a:{t:1,v:2}},{tipo:'malo',a:{t:1,v:1}},{tipo:'nota',a:{t:1,v:1},txt:'<img src=x onerror=alert(1)>'}],'<script>|valor':[{tipo:'nota',a:{t:1,v:1}}]}; sanear(x); return x.dibujos})()")
        ok("19 · al cargar datos raros se descartan los dibujos incompletos o con claves extrañas", list(r.keys()) == ["total|valor"] and len(r["total|valor"]) == 1 and r["total|valor"][0]["tipo"] == "nota", r)
        await J("S.dibujos['total|valor'].push({id:'dx',tipo:'nota',a:{t:S.dibujos['total|valor'][0].a.t,v:S.dibujos['total|valor'][0].a.v},c:0,txt:'<img src=x onerror=window.__x=1>'}); abrirHud({fuente:{tipo:'total'}}); 0"); await pg.wait_for_timeout(700)
        ok("20 · el texto de una nota no se ejecuta (XSS)", not await J("window.__x") and await J("!document.querySelector('.hud-dib img')"))
        despues = await J("(()=>{const t=totales(S,ultimoCorte(S));return [t.val,t.inv]})()")
        ok("21 · invariante: dibujar no cambia el patrimonio ni lo aportado", antes == despues, [antes, despues])
        ok("22 · sin errores en la consola", not errs, errs[:4])
        await b.close()
    print("\n%d de %d bien" % (sum(1 for x in res if x[1]), len(res)))

asyncio.run(main())
