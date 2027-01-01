#!/usr/bin/env python3
"""2.12 · Lo de cada mes: aportaciones, propuestas, fechas, foto que se retoma, partidas y «Lo próximo». Playwright, 390×844. Servir /home/claude/site en :8765."""
import asyncio, json, os, re
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json"))
FECHA = os.environ.get("FECHA", "2026-12-18T10:00:00")
PUENTE = "https://puente-prueba.workers.dev"
SHOT = "/home/claude/rev/f212/"
res = []
def ok(n, cond, det=""): res.append((n, bool(cond), det)); print(("✓ " if cond else "✗ ") + n + (" · " + str(det)[:300] if det != "" else ""))

PRECIOS = {"NDQ.F": {"p": 80.12345, "m": "EUR", "f": "2026-12-17", "n": "Fondo Nasdaq de prueba", "x": "Frankfurt"},
           "NEW.F": {"p": 52.5, "m": "EUR", "f": "2026-12-17", "n": "Fondo nuevo", "x": "Frankfurt"},
           "USDX": {"p": 10.0, "m": "USD", "f": "2026-12-17", "n": "En dólares", "x": "NYSE"}}
VAL_AUTO = 3952576          # round(8012,345 × 493,3107)
INV_FICHA = 3206520         # round(6500 × 493,3107)
CONF = {"on": True, "url": PUENTE, "clave": ""}

async def nueva(b, puente=CONF, prep=None):
    c = await b.new_context(viewport={"width": 390, "height": 844}, locale="es-ES", has_touch=True, device_scale_factor=2)
    # 2.15 · estas pruebas meten cifras «raras» a propósito: el guardián se confirma solo
    await c.add_init_script("new MutationObserver(function(){var b=document.querySelector('#hoja.on .guardian ~ .botonera [data-h=si]');if(b&&!b.dataset.x){b.dataset.x=1;window.__guardian=(window.__guardian||0)+1;setTimeout(function(){b.click()},60);}}).observe(document,{subtree:true,childList:true,attributes:true});")
    await c.clock.install(time=FECHA)
    d = json.loads(json.dumps(DEMO)); d["settings"]["entradaVista"] = "2.29.0"
    if puente: d["settings"]["puente"] = puente
    for p in d["posiciones"]:
        if p["id"] == "p-msci": p["mercado"] = {"s": "NDQ.F", "n": "Fondo Nasdaq de prueba", "m": "EUR", "x": "Frankfurt"}; p["precio"] = 6500; p["units"] = 493.3107
    if prep: prep(d)
    await c.add_init_script("if(!sessionStorage.getItem('t')){sessionStorage.setItem('t',1);localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(d)) + ");localStorage.setItem('m1m0ney2.ultimaApertura','" + FECHA[:10] + "');}")
    pedidas = []
    async def ruta(route, req):
        u = urlparse(req.url); q = parse_qs(u.query)
        pedidas.append({"url": req.url, "metodo": req.method})
        cab = {"Access-Control-Allow-Origin": "http://localhost:8765", "Access-Control-Allow-Headers": "X-Clave", "Access-Control-Allow-Methods": "GET, OPTIONS", "Content-Type": "application/json"}
        if req.method == "OPTIONS": return await route.fulfill(status=204, headers=cab, body="")
        if u.path == "/precios": body = {"ok": True, "precios": {s: PRECIOS.get(s, {"error": "Yahoo respondió 404"}) for s in q.get("s", [""])[0].split(",")}}
        elif u.path == "/buscar": body = {"ok": True, "resultados": [dict(PRECIOS["NEW.F"], s="NEW.F", t="fondo")]}
        else: body = {"ok": True, "nombre": "puente-m1m0ney", "version": "2.10.0"}
        await route.fulfill(status=200, headers=cab, body=json.dumps(body))
    await c.route(PUENTE + "/**", ruta)
    pg = await c.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
    pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:300]))
    await pg.goto(URL); await pg.wait_for_timeout(1500)
    await pg.clock.run_for(2000); await pg.wait_for_timeout(600)
    return c, pg, errs, pedidas


def uds(d):
    for p in d["posiciones"]:
        if p["id"] == "p-msci": p["precio"] = None
    for pl in d["plantillas"]:
        pl["dia"] = 12; pl["desde"] = "2026-01-01"
    d["plantillas"] = [x for x in d["plantillas"] if x["id"] != "pl-pp"]

T = "(()=>{const t=totales(S,estadoAlDia(S));return [t.val,t.inv]})()"
txt = lambda sel: "(document.querySelector('%s')||{}).innerText||''" % sel

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(); todos = []
        c, pg, errs, ped = await nueva(b, prep=uds); J = pg.evaluate
        W = pg.wait_for_timeout
        # ---- Lo próximo
        l = await J("tareasInicio().map(x=>x.id)")
        ok("1 · Lo próximo ordena: foto, aportaciones, …, copia", l[0] == "corte" and l[1:3] == ["apopl-msci", "apopl-sp"] and "copia" in l and l.index("copia") > 2, l)
        ini = await J(txt("#vista"))
        ok("2 · Inicio las enseña todas en una tarjeta (2.27)", await J("[document.querySelectorAll('.lo-que-toca').length, document.querySelectorAll('.lqt-una').length]") == [1, len(l)], l)
        await pg.screenshot(path=SHOT + "1-inicio.png", full_page=True)
        t = await J("tareasInicio()[0]")
        ok("3 · el tiempo de la foto cuenta solo las de teclear", re.search(r"^\d+ a mano · \d+ minutos? · 1 con Yahoo$", t["sub"]), t["sub"])
        await J("ACC.proximoTodo()"); await W(600)
        ok("4 · «Ver todo» las enseña todas", await J("document.querySelectorAll('#hoja .tarea').length") == len(l), len(l))
        await J("cerrarHoja(); 0"); await W(400)
        # ---- Aportación con participaciones: se abre rellenada con propuesta
        t0 = await J(T); n0 = await J("S.movimientos.length")
        await J("ACC.apoOk('pl-msci'); 0"); await W(700)
        f = await J("[document.querySelector('#flujo').innerText, document.querySelector('.ap-propuesta b')&&document.querySelector('.ap-propuesta b').innerText]")
        esperado = str(round(300 / 80.12345, 4)).replace(".", ",")
        ok("5 · con participaciones, «Sí, hecha» no guarda a ciegas: abre rellenado con la propuesta 300 ÷ 80,12345", f[1] == esperado and "propuesta" in f[0] and await J("S.movimientos.length") == n0, f[1])
        await pg.screenshot(path=SHOT + "2-propuesta.png")
        fe = await J("[...document.querySelectorAll('.ap-fechas .chip')].map(x=>x.innerText+(x.classList.contains('on')?'*':''))")
        ok("6 · fechas rápidas: Hoy, Ayer, última foto y la del día 12 marcada", fe[0] == "Hoy" and fe[1] == "Ayer" and fe[2].startswith("Última foto") and fe[3].startswith("12 dic") and fe[3].endswith("*"), fe)
        await J("document.querySelector('.ap-propuesta [data-f]').click()"); await W(300)
        for k in "4": await J("document.querySelector('#flujo [data-f=\"k:%s\"]').click()" % k); await W(150)
        v = await J("[...document.querySelectorAll('#flujo .ap-campo .num')].map(x=>x.innerText)")
        ok("7 · al teclear encima, manda tu cifra (sustituye la propuesta)", "4" in v and not await J("!!document.querySelector('.ap-propuesta')"), v)
        await J("document.querySelector('#apPrim').click()"); await W(900)
        m = await J("S.movimientos[S.movimientos.length-1]")
        t1 = await J(T)
        ok("8 · se guarda 300 € con 4 participaciones en la fecha del día 12", m["amount"] == 30000 and m["units"] == 4 and m["date"] == "2026-12-12" and m["counterId"] == "p-nom", m)
        ok("9 · la aportación queda respondida y no vuelve a preguntar", await J("aportacionesPendientes(S).map(x=>x.pl.id)") == ["pl-sp"] and await J("S.plantillas.find(x=>x.id==='pl-msci').meses['2026-12']") == "hecha")
        ok("10 · lo aportado no cambia: el dinero solo se mueve", t1[1] == t0[1], [t0, t1])
        # ---- Sin participaciones: un toque, con Deshacer
        t0 = await J(T)
        await J("ACC.apoOk('pl-sp'); 0"); await W(700)
        t1 = await J(T)
        ok("11 · sin participaciones se apunta con un toque y el patrimonio no cambia (100 € de la nómina al S&P)", await J("S.movimientos.length") == n0 + 2 and t1 == t0, [t0, t1])
        await J("document.querySelector('#aviso button').click()"); await W(500)
        ok("12 · «Deshacer» quita el movimiento y vuelve a preguntar", await J("S.movimientos.length") == n0 + 1 and await J("aportacionesPendientes(S).length") == 1)
        await J("ACC.apoNo('pl-sp'); 0"); await W(500)
        ok("13 · «No este mes» lo quita sin apuntar nada", await J("aportacionesPendientes(S).length") == 0 and await J("S.movimientos.length") == n0 + 1)
        ok("14 · en enero vuelve a preguntar", await J("aportacionesPendientes(S,'2027-01-13').length") == 2 and await J("aportacionesPendientes(S,'2027-01-11').length") == 0 and await J("diaAportacion({dia:31},'2027-02')") == "2027-02-28")
        # ---- Cada mes desde un movimiento nuevo
        await J("flujoMovimiento('buy', {verbo:'movi', desde:'p-nom', hacia:'p-oro'}); 0"); await W(600)
        for k in "50": await J("document.querySelector('#flujo [data-f=\"k:%s\"]').click()" % k); await W(120)
        await J("document.querySelector('#flujo [data-f=cadaMes]').click()"); await W(300)
        await J("document.querySelector('#apPrim').click()"); await W(900)
        pl = await J("S.plantillas.find(x=>x.posId==='p-oro')")
        ok("15 · «Cada mes» crea la aportación periódica sin preguntar por este mes", pl and pl["dia"] == 18 and pl["amount"] == 5000 and await J("aportacionesPendientes(S).length") == 0 and await J("aportacionesPendientes(S,'2027-01-20').some(x=>x.pl.posId==='p-oro')"), pl)
        # ---- Copia
        r = await J("(async()=>{const l=desdeZip(await leerZip(zipCopia(S,null)));return l.estado.plantillas.find(y=>y.posId==='p-oro')})()")
        ok("16 · la copia conserva día, desde y respuestas", r and r.get("dia") == 18 and r.get("desde") == "2026-12-18" and r.get("meses", {}).get("2026-12") == "hecha", r)
        todos += errs; await c.close()

        # ---- Foto: se retoma y se deshace
        c, pg, errs, ped = await nueva(b, prep=uds); J = pg.evaluate; W = pg.wait_for_timeout
        async def tecla(s):
            for k in s: await J("document.querySelector('#flujo [data-f=\"k:%s\"]').click()" % k); await W(100)
        async def sig(): await J("document.querySelector('#fmPrim').click()"); await W(400)
        tit = "document.querySelector('#flujo h3').innerText"
        await J("flujoCorte(); 0"); await W(800)
        a = await J(tit); await tecla("1234"); await sig()
        bb = await J(tit); await tecla("999"); await sig()
        cc = await J(tit)
        await J("document.querySelector('#flujo [data-f=salir]').click()"); await W(500)
        ok("17 · salir a medias con un toque: se guarda aparte", await J("document.querySelector('#flujo').hidden") and "1234" not in "" and await J("!!localStorage.getItem('m1m0ney2.foto')"))
        await pg.reload(); await W(1500); await pg.clock.run_for(2000); await W(500)
        await J("flujoCorte(); 0"); await W(800)
        ok("18 · tras cerrar la app, sigue en la misma posición", await J(tit) == cc and "Sigues donde estabas" in await J(txt("#aviso")), [a, bb, cc, await J(tit)])
        if cc == "Cambio de hoy": await tecla("1,1"); await sig()
        dd = await J(tit); await tecla("5"); await sig()
        await J("document.querySelector('#flujo [data-f=deshacer]').click()"); await W(500)
        ok("19 · «Deshacer la última cifra» vuelve a esa posición sin ella", await J(tit) == dd and await J("document.querySelector('#flujo #pantalla').innerText.trim().startsWith('0')"), [dd, await J(tit)])
        await pg.screenshot(path=SHOT + "3-foto.png")
        await J("(()=>{const x=JSON.parse(localStorage.getItem('m1m0ney2.foto'));return Object.keys(x.entradas).length})()")
        await J("document.querySelector('#aviso').hidden=true; 0")
        await J("borrarBorradorFoto(); cerrarFlujo(); flujoCorte(); 0"); await W(600)
        ok("20 · sin borrador, empieza por la primera", await J(tit) == a, await J(tit))
        await J("cerrarFlujo(); 0")
        todos += errs; await c.close()

        # ---- Todo lo lleva Yahoo
        def solo(d):
            d["posiciones"] = [x for x in d["posiciones"] if x["id"] == "p-msci"]
            d["posiciones"][0]["precio"] = None; d["plantillas"] = []
        c, pg, errs, ped = await nueva(b, prep=solo); J = pg.evaluate; W = pg.wait_for_timeout
        t = await J("tareasInicio()[0]")
        ok("21 · si todo lo lleva Yahoo, Inicio ofrece «Guardar la foto»", t["boton"] == "Guardar la foto", t)
        n = await J("S.cortes.length")
        await J("ACC.corte(); 0"); await W(1000)
        await J("document.querySelector('#flujo [data-f=guardar]').click()"); await W(800)
        ok("22 · y se guarda sin teclear", await J("S.cortes.length") == n + 1)
        todos += errs; await c.close()

        # ---- Asistente de puntos de partida
        def mezcla(d):
            for x in d["posiciones"]:
                if x["id"] == "p-msci": x["precio"] = 6500
                if x["id"] == "p-etf": x["precio"] = 100000
        c, pg, errs, ped = await nueva(b, prep=mezcla); J = pg.evaluate; W = pg.wait_for_timeout
        t0 = await J(T)
        pp = await J("partidasPendientes(S).map(x=>x.id)")
        await J("ACC.partidas(); 0"); await W(800)
        h = await J(txt("#hoja"))
        ok("23 · el asistente dice «1 de 2»", len(pp) == 2 and "1 de 2" in h, [pp, h[:80]])
        await pg.screenshot(path=SHOT + "4-partida.png")
        await J("document.querySelector('#hoja [data-h=saltar]').click()"); await W(900)
        h = await J(txt("#hoja"))
        ok("24 · «Saltar esta» pasa a la siguiente", "2 de 2" in h, h[:80])
        await J("document.querySelector('#hoja form').requestSubmit()"); await W(300)
        h = await J("document.querySelector('#hoja').hidden")
        if not h: await J("document.querySelector('#hoja form') && document.querySelector('#hoja form').requestSubmit()"); await W(900)
        t1 = await J(T)
        ok("25 · fija la segunda, termina y el patrimonio no cambia", len(await J("partidasPendientes(S)")) == 1 and t1[0] == t0[0], [t0, t1, await J("partidasPendientes(S).map(x=>x.id)")])
        todos += errs; await c.close()
        ok("26 · sin errores de JavaScript", not todos, todos[:3])
        await b.close()
    print(f"\n{sum(1 for r in res if r[1])}/{len(res)}")

asyncio.run(main())
