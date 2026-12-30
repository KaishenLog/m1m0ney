#!/usr/bin/env python3
"""2.10 · Precios de mercado con el puente simulado (Playwright, 390×844). Servir /home/claude/site en :8765."""
import asyncio, json, os, re
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json"))
FECHA = os.environ.get("FECHA", "2026-12-16T10:00:00")
PUENTE = "https://puente-prueba.workers.dev"
SHOT = "/home/claude/rev/f210/"
res = []
def ok(n, cond, det=""): res.append((n, bool(cond), det)); print(("✓ " if cond else "✗ ") + n + (" · " + str(det)[:260] if det != "" else ""))

PRECIOS = {"BTC-EUR": {"p": 42799.05, "m": "EUR", "f": "2026-12-15", "n": "Bitcoin EUR", "x": "CCC"},
           "SPY": {"p": 612.34, "m": "USD", "f": "2026-12-15", "n": "SPDR S&P 500 ETF", "x": "NYSEArca"},
           "ETH-USD": {"p": 3100.5, "m": "USD", "f": "2026-12-15", "n": "Ethereum USD", "x": "CCC"},
           "0P00000RQC.F": {"p": 60.7011, "m": "EUR", "f": "2026-12-15", "n": "Vanguard Global Stock Index Inv EUR Acc", "x": "Frankfurt"}}
BUSCAR = {"IE00B4L5Y983": [{"s": "IWDA.L", "n": "iShares Core MSCI World", "x": "London", "t": "ETF", "p": 136.77, "m": "USD", "f": "2026-12-15"},
                           {"s": "IWDA.AS", "n": "iShares Core MSCI World", "x": "Amsterdam", "t": "ETF", "p": 117.2, "m": "EUR", "f": "2026-12-15"}]}

async def nueva(b, puente=None, caido=False):
    c = await b.new_context(viewport={"width": 390, "height": 844}, locale="es-ES", has_touch=True, device_scale_factor=2)
    await c.clock.install(time=FECHA)
    d = json.loads(json.dumps(DEMO)); d["settings"]["entradaVista"] = "2.28.2"
    if puente: d["settings"]["puente"] = puente
    await c.add_init_script("if(!sessionStorage.getItem('t')){sessionStorage.setItem('t',1);localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(d)) + ");localStorage.setItem('m1m0ney2.ultimaApertura','" + FECHA[:10] + "');}")
    pedidas = []
    async def ruta(route, req):
        u = urlparse(req.url); q = parse_qs(u.query)
        pedidas.append({"url": req.url, "clave": req.headers.get("x-clave"), "origen": req.headers.get("origin"), "metodo": req.method})
        if caido: return await route.abort()
        cab = {"Access-Control-Allow-Origin": "http://localhost:8765", "Access-Control-Allow-Headers": "X-Clave", "Access-Control-Allow-Methods": "GET, OPTIONS", "Content-Type": "application/json"}
        if req.method == "OPTIONS": return await route.fulfill(status=204, headers=cab, body="")
        if u.path in ("", "/"): body = {"ok": True, "nombre": "puente-m1m0ney", "version": "2.10.0"}
        elif u.path == "/buscar": body = {"ok": True, "resultados": BUSCAR.get(q.get("q", [""])[0], [])}
        elif u.path == "/precios": body = {"ok": True, "precios": {s: PRECIOS.get(s, {"error": "Yahoo respondió 404"}) for s in q.get("s", [""])[0].split(",")}}
        else: body = {"ok": False, "error": "No existe"}
        await route.fulfill(status=200, headers=cab, body=json.dumps(body))
    await c.route(PUENTE + "/**", ruta)
    pg = await c.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:200]))
    await pg.goto(URL); await pg.wait_for_timeout(1500)
    return c, pg, errs, pedidas

TOT = "(()=>{const u=estadoAlDia(S),t=totales(S,u);return [t.val,t.inv]})()"

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(); todos = []
        # ---------- Apagado de serie: nada sale ----------
        c, pg, errs, ped = await nueva(b); J = pg.evaluate
        await J("S.posiciones.find(p=>p.id==='p-btc').mercado={s:'BTC-EUR',n:'Bitcoin EUR',m:'EUR',x:'CCC'}; S.posiciones.find(p=>p.id==='p-btc').cuenta='mano'; guardar(); 0")
        await J("flujoCorte(['p-btc']); 0"); await pg.wait_for_timeout(800)
        ok("1 · apagado de serie: al abrir la foto no se llama a nada", len(ped) == 0 and not await J("!!S.settings.puente&&S.settings.puente.on"), ped)
        r = await J("document.getElementById('pantalla').textContent")
        ok("2 · apagado, la foto es la de siempre (sin precio propuesto)", "42.799" not in r, r)
        await J("cerrarFlujo(); irA('ajustes'); ACC_EXTRA.aj('dinero'); 0"); await pg.wait_for_timeout(500)
        r = await J("[...document.querySelectorAll('[data-a=puente]')].map(x=>x.innerText.replace(/\\s+/g,' '))")
        ok("3 · Ajustes › Dinero e impuestos tiene «Precios de mercado · Apagado»", r and "Precios de mercado" in r[0] and "Apagado" in r[0], r)
        await pg.click('[data-a="puente"]'); await pg.wait_for_timeout(500)
        await pg.screenshot(path=SHOT + "1-ajustes.png")
        await pg.fill('#hoja input[name="url"]', "https://ejemplo.com"); await pg.click('#hoja [data-h="probar"]'); await pg.wait_for_timeout(300)
        r = await J("document.getElementById('puenteEstado').textContent")
        ok("4 · una dirección que no es de Cloudflare se rechaza antes de llamar", "workers.dev" in r and len(ped) == 0, r)
        await pg.fill('#hoja input[name="url"]', PUENTE + "/"); await pg.fill('#hoja input[name="clave"]', "pino-azul")
        await pg.click('#hoja [data-h="probar"]'); await pg.wait_for_timeout(600)
        r = await J("document.getElementById('puenteEstado').textContent")
        ok("5 · «Probar» contacta con el puente y lo dice, con la clave en la cabecera", "Conectado" in r and ped and ped[-1]["clave"] == "pino-azul", [r, ped[-1:]])
        await pg.click('#hoja [data-h="on"]'); await pg.click('#hoja button[type=submit]'); await pg.wait_for_timeout(600)
        r = await J("S.settings.puente")
        ok("6 · al guardar, queda encendido con la dirección limpia", r == {"on": True, "url": PUENTE, "clave": "pino-azul"}, r)
        todos += errs; await c.close()

        conf = {"on": True, "url": PUENTE, "clave": "pino-azul"}
        # ---------- Ficha: buscar y vincular ----------
        c, pg, errs, ped = await nueva(b, conf); J = pg.evaluate
        antes = await J(TOT)
        await J("hojaPosicion(S.posiciones.find(p=>p.id==='p-msci')); 0"); await pg.wait_for_timeout(500); await J("document.querySelectorAll('#hoja [data-pp]').forEach(b=>/práctica|no la tengo/.test(b.innerText)||b.click());document.querySelectorAll('#hoja .pp-fila').forEach(b=>b.click());0")
        await J("document.querySelector('#hoja details').open=true; 0")
        r = await J("document.querySelector('#hoja [data-h=mercado]').innerText")
        ok("7 · la ficha tiene «Precio de mercado · Buscar por ISIN o ticker»", "Buscar por ISIN" in r, r)
        await pg.click('#hoja [data-h="mercado"]'); await pg.wait_for_timeout(400)
        await pg.fill('#hoja input[name="q"]', "ie00b4l5y983"); await pg.click('#hoja button[type=submit]'); await pg.wait_for_timeout(700)
        r = await J("[...document.querySelectorAll('#hoja [data-h^=elegir]')].map(x=>x.innerText.replace(/\\s+/g,' '))")
        ok("8 · busca por ISIN y enseña cada mercado con su precio y moneda; avisa del que no es de su moneda", len(r) == 2 and "en USD" in r[0] and "117,20" in r[1], r)
        await pg.screenshot(path=SHOT + "2-buscar.png")
        await pg.click('#hoja [data-h="elegir:1"]'); await pg.wait_for_timeout(500)
        r = await J("document.querySelector('#hoja .fila-mercado')?.innerText.replace(/\\s+/g,' ')")
        ok("9 · al elegir, vuelve a la ficha con el código puesto (sin perder lo escrito)", r and "IWDA.AS" in r and "Amsterdam" in r, r)
        await pg.screenshot(path=SHOT + "3-ficha.png")
        await pg.click('#hoja button[type=submit]'); await pg.wait_for_timeout(600)
        r = await J("S.posiciones.find(p=>p.id==='p-msci').mercado")
        ok("10 · al guardar la ficha, la posición guarda su código", r and r["s"] == "IWDA.AS" and r["m"] == "EUR", r)
        tt = await J(TOT)
        ok("11 · 2.10.1: al vincular el código la lleva Yahoo (493,3107 × 117,20 €); lo aportado no cambia", tt[1] == antes[1] and tt[0] - antes[0] == 5781601 - 3661964, [antes, tt])
        urls = " ".join(x["url"] for x in ped)
        ok("12 · al puente solo viajan códigos: ni importes ni participaciones", "/buscar?q=IE00B4L5Y983" in urls and not re.search(r"(val|inv|units|amount|nat)=", urls), urls[:200])
        todos += errs; await c.close()

        # ---------- La foto del mes ----------
        c, pg, errs, ped = await nueva(b, conf); J = pg.evaluate
        await J("""(()=>{const m={'p-btc':{s:'BTC-EUR',n:'Bitcoin EUR',m:'EUR',x:'CCC'},'p-etf':{s:'SPY',n:'SPDR',m:'USD',x:'NYSEArca'},'p-eth':{s:'ETH-USD',n:'Ethereum USD',m:'USD',x:'CCC'},'p-pp':{s:'0P00000RQC.F',n:'Vanguard',m:'EUR',x:'Frankfurt'},'p-sp':{s:'NOEXISTE',n:'x',m:'EUR',x:''}};
          S.posiciones.forEach(p=>{if(m[p.id]){p.mercado=m[p.id];p.cuenta='mano'}}); guardar(); return 0})()""")
        antes = await J(TOT)
        await J("flujoCorte(['p-btc']); 0"); await pg.wait_for_timeout(900)
        ped_precios = [x for x in ped if "/precios" in x["url"] and x["metodo"] == "GET"]
        ok("13 · al abrir la foto se piden los precios una sola vez, con todos los códigos", len(ped_precios) == 1 and all(s in ped_precios[0]["url"] for s in ("BTC-EUR", "SPY", "ETH-USD")), [x["url"] for x in ped_precios])
        r = await J("[document.getElementById('pantalla').textContent, document.getElementById('fmMercado').innerText]")
        ok("14 · bitcoin: el precio de mercado (42.799,05 €) sale ya escrito y dice de dónde y de cuándo es", "42.799,05" in r[0] and "Precio de mercado del 15 dic" in r[1] and "Yahoo" in r[1], r)
        r = await J("document.getElementById('conv').innerText")
        ok("15 · y hace la cuenta con tus participaciones", "0,085" in r and "3.637,92" in r, r)
        await pg.screenshot(path=SHOT + "4-foto-btc.png")
        await pg.click('#fmPrim'); await pg.wait_for_timeout(500)
        await J("(()=>{const b=[...document.querySelectorAll('#flujo [data-f]')].find(x=>/guardar|listo|hecho/i.test(x.innerText)&&x.dataset.f!=='salir');if(b)b.click();return 0})()"); await pg.wait_for_timeout(800)
        r = await J("(()=>{const c=ultimoCorte(S),e=c&&c.v['p-btc'];return [c.date,e&&e.unitPrice,e&&e.nat,e&&e.units]})()")
        ok("16 · al guardar, la foto guarda el precio de mercado × tus participaciones (y no antes)", r[0] == FECHA[:10] and r[1] == 4279905 and r[2] == round(4279905 * 0.085), r)
        # Otra moneda: no se propone
        await J("cerrarFlujo(); flujoCorte(['p-eth']); 0"); await pg.wait_for_timeout(900)
        r = await J("[document.getElementById('pantalla').textContent, document.getElementById('fmMercado').innerText]")
        ok("17 · si cotiza en otra moneda (ETH-USD en una posición en euros), no lo escribe y avisa", "3.100" not in r[0] and "USD" in r[1] and "Revisa su código" in r[1], r)
        # Sin participaciones: lo dice
        await J("cerrarFlujo(); flujoCorte(['p-pp']); 0"); await pg.wait_for_timeout(900)
        r = await J("[document.getElementById('pantalla').textContent, document.getElementById('fmMercado').innerText]")
        ok("18 · sin participaciones, enseña el precio y pide las participaciones para usarlo", "60,70" not in r[0] and "Pon tus participaciones" in r[1], r)
        # Teclear otra cifra manda sobre el mercado; el chip la vuelve a poner
        await J("cerrarFlujo(); flujoCorte(['p-btc']); 0"); await pg.wait_for_timeout(900)
        await pg.click('#flujo [data-f="k:⌫"]'); await pg.wait_for_timeout(150)
        r = await J("document.getElementById('fmMercado').innerText")
        ok("19 · si cambias la cifra, el precio de mercado queda como botón para volver a ponerlo", "Mercado" in r and "42.799,05" in r, r)
        await pg.click('#flujo [data-f="chip:mercado"]'); await pg.wait_for_timeout(150)
        r = await J("document.getElementById('pantalla').textContent")
        ok("20 · el botón lo vuelve a escribir", "42.799,05" in r, r)
        await J("cerrarFlujo(); 0")
        # Un código sin precio
        await J("flujoCorte(['p-sp']); 0"); await pg.wait_for_timeout(900)
        r = await J("document.getElementById('fmMercado').innerText")
        ok("21 · un código sin precio: «Sin precio de mercado hoy. Tecléalo como siempre»", "Sin precio de mercado" in r, r)
        await J("cerrarFlujo(); 0")
        todos += errs; await c.close()

        # ---------- Puente caído ----------
        c, pg, errs, ped = await nueva(b, conf, caido=True); J = pg.evaluate
        await J("S.posiciones.find(p=>p.id==='p-btc').mercado={s:'BTC-EUR',n:'Bitcoin EUR',m:'EUR',x:'CCC'}; S.posiciones.find(p=>p.id==='p-btc').cuenta='mano'; guardar(); flujoCorte(['p-btc']); 0"); await pg.wait_for_timeout(1200)
        r = await J("[document.getElementById('pantalla').textContent, (document.getElementById('aviso')||document.body).innerText]")
        ok("22 · con el puente caído, avisa y la foto se teclea como siempre", "42.799" not in r[0] and "Sin precios de mercado" in r[1], [r[0], re.findall(r"Sin precios[^\n]*", r[1])])
        await pg.click('#flujo [data-f="k:5"]'); await pg.wait_for_timeout(100)
        r = await J("document.getElementById('pantalla').textContent")
        ok("23 · y se puede seguir tecleando", "5" in r, r)
        await J("cerrarFlujo(); 0")
        todos += [e for e in errs if "net::ERR_FAILED" not in e and "Failed to load resource" not in e]; await c.close()

        # ---------- Copia y mudanza ----------
        c, pg, errs, ped = await nueva(b, conf); J = pg.evaluate
        r = await J("""(()=>{S.posiciones.find(p=>p.id==='p-btc').mercado={s:'BTC-EUR',n:'Bitcoin EUR',m:'EUR',x:'CCC'};
          const a={}; exportarCSVs(S).forEach(f=>a[f.nombre]=f.texto); const R=sanear(importarCSVs(a));
          const t1=totales(S,estadoAlDia(S)), t2=totales(R,estadoAlDia(R));
          return [R.posiciones.find(p=>p.id==='p-btc').mercado, R.settings.puente, t1.val===t2.val&&t1.inv===t2.inv]})()""")
        ok("24 · la copia lleva el código de cada posición y el puente, y vuelve igual (patrimonio y aportado)", r[0] and r[0]["s"] == "BTC-EUR" and r[1] and r[1]["url"] == PUENTE and r[2], r)
        r = await J("(()=>{const x=JSON.parse(JSON.stringify(S));x.posiciones[0].mercado={s:'A;B<script>'};x.settings.puente={on:true,url:'https://malo.com',clave:1};const R=sanear(x);return [R.posiciones[0].mercado||null,R.settings.puente]})()")
        ok("25 · una copia con un código o un puente raros se limpia al leerla", r == [None, None], r)
        r = await J("document.querySelector('meta[http-equiv=Content-Security-Policy]').content")
        ok("26 · la política de contenido solo abre los Workers de Cloudflare (y el BCE que ya estaba)", "https://*.workers.dev" in r and "https://api.frankfurter.dev" in r, r)
        todos += errs; await c.close()
        ok("27 · sin errores en la consola", not todos, todos[:5])
        await b.close()
    n = sum(1 for x in res if x[1]); print("\n%d de %d bien" % (n, len(res)))

asyncio.run(main())
