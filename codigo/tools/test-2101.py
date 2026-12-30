#!/usr/bin/env python3
"""2.10.1 · Quién lleva la cuenta (Yahoo o a mano), con el puente simulado. Playwright, 390×844. Servir /home/claude/site en :8765."""
import asyncio, json, os, re
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json"))
FECHA = os.environ.get("FECHA", "2026-12-18T10:00:00")
PUENTE = "https://puente-prueba.workers.dev"
SHOT = "/home/claude/rev/f2101/"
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
    await c.clock.install(time=FECHA)
    d = json.loads(json.dumps(DEMO)); d["settings"]["entradaVista"] = "2.28.1"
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

E = "(()=>{const u=estadoAlDia(S),e=u&&u.v['p-msci'],t=totales(S,u);return {val:e&&e.val,inv:e&&e.inv,units:e&&e.units,up:e&&e.unitPrice,tv:t.val,ti:t.inv,prov:!!u.provisional}})()"
UC = "(()=>{const c=ultimoCorte(S);let tv=0,ti=0;Object.values(c.v).forEach(e=>{});const t=totales(S,c);return {tv:t.val,ti:t.inv,msci:c.v['p-msci']}})()"

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(); todos = []
        # ---------- Al abrir: Yahoo lleva la cuenta ----------
        c, pg, errs, ped = await nueva(b); J = pg.evaluate
        pre = [x for x in ped if "/precios" in x["url"] and x["metodo"] == "GET"]
        ok("1 · al abrir la app se piden los precios de las que lleva Yahoo (solo códigos)", len(pre) == 1 and "NDQ.F" in pre[0]["url"] and not re.search(r"(val|inv|units|amount|nat)=", pre[0]["url"]), [x["url"] for x in pre])
        foto = await J(UC); e = await J(E)
        ok("2 · su valor de hoy = participaciones × último precio, con todos los decimales (493,3107 × 80,12345)", e["val"] == VAL_AUTO and e["up"] == 8012.345 and e["prov"], e)
        ok("3 · el resto del patrimonio no se mueve y lo aportado tampoco", e["tv"] - foto["tv"] == VAL_AUTO - foto["msci"]["val"] and e["ti"] == foto["ti"], [e["tv"], foto["tv"], e["ti"], foto["ti"]])
        ok("4 · la foto guardada no cambia (el pasado no se mueve)", foto["msci"]["val"] == 3661964, foto["msci"])
        await J("irA('patrimonio','posiciones'); 0"); await pg.wait_for_timeout(700)
        filas = await J("Object.fromEntries([...document.querySelectorAll('.fila[data-a^=verPos]')].map(f=>[f.dataset.a.slice(7),(f.querySelector('.cuenta-fila')||{}).innerText||null]))")
        ok("5 · en Patrimonio, la fila con cifras mezcladas dice «Revisa: punto de partida»", filas.get("p-msci") == "Revisa: punto de partida", filas)
        ok("6 · las demás inversiones dicen «A mano · 31 oct»; las cuentas (dinero parado), nada", filas.get("p-pp") == "A mano · 31 oct" and filas.get("p-nom") is None, filas)
        await pg.screenshot(path=SHOT + "1-patrimonio.png")
        # ---------- Ficha: conflicto ----------
        await J("hojaVerPos('p-msci'); 0"); await pg.wait_for_timeout(600)
        t = await J("document.querySelector('#hoja').innerText.replace(/\\s+/g,' ')")
        ok("7 · la ficha dice «Automático · Yahoo, precio del 17 dic»", "Automático · Yahoo, precio del 17 dic" in t, re.findall(r"Automático[^.]*", t))
        ok("8 · y explica la mezcla: ficha 32.065,20 € frente a fotos 23.400,00 €, con «Fijar punto de partida»", "Hay cifras con participaciones y sin ellas" in t and "32.065,20" in t and "23.400,00" in t and "Fijar punto de partida" in t, re.findall(r"Hay cifras.{0,260}", t))
        await pg.screenshot(path=SHOT + "2-ficha-conflicto.png")
        await pg.click('#hoja [data-h="partida"]'); await pg.wait_for_timeout(600)
        t = await J("[document.querySelector('#hoja').innerText.replace(/\\s+/g,' '), document.querySelector('#hoja [name=units]').value, document.querySelector('#hoja [name=precio]').value]")
        ok("8b · «Punto de partida»: una pantalla con participaciones y precio medio, y botones con la cifra de la ficha y la de las fotos", "Punto de partida" in t[0] and t[1] == "493,3107" and t[2] == "65,00" and "Tus fotos" in t[0] and "Aportado: 493,3107 × 65,00" in t[0], t)
        await pg.screenshot(path=SHOT + "2b-partida.png")
        await pg.click('#hoja button[type=submit]'); await pg.wait_for_timeout(900)
        e2 = await J(E)
        ok("9 · al fijarlo, lo aportado pasa a 32.065,20 € y el patrimonio no cambia", e2["inv"] == INV_FICHA and e2["tv"] == e["tv"] and e2["val"] == VAL_AUTO, e2)
        r = await J("(()=>{const p=S.posiciones.find(p=>p.id==='p-msci');return [p.precio||null, mezclaDe(S,p), !!p.partida]})()")
        ok("10 · resuelto: queda su punto de partida y ya no hay mezcla", r == [None, None, True], r)
        t = await J("document.querySelector('#hoja').innerText.replace(/\\s+/g,' ')")
        ok("11 · la ficha ya no avisa y enseña el coste medio con decimales (65,00 €)", "No cuadra" not in t and "coste medio 65,00 €" in t, re.findall(r"participaciones[^·]*·[^\n]{0,40}", t))
        # ---------- Editar: precio medio y participaciones ----------
        await J("hojaPosicion(S.posiciones.find(p=>p.id==='p-msci')); 0"); await pg.wait_for_timeout(500); await J("document.querySelectorAll('#hoja [data-pp]').forEach(b=>/práctica|no la tengo/.test(b.innerText)||b.click());document.querySelectorAll('#hoja .pp-fila').forEach(b=>b.click());0")
        t = await J("[document.querySelector('#hoja').innerText.replace(/\\s+/g,' '), document.querySelector('#hoja input[name=precio]').value, document.querySelector('#hoja input[name=units]').value]")
        ok("12 · la ficha pregunta «¿Quién lleva la cuenta?» y el precio pasa a ser «Precio medio de compra» (65)", "¿Quién lleva la cuenta?" in t[0] and "Precio medio de compra" in t[0] and t[1] == "65,00" and t[2] == "493,3107", t[1:])
        await pg.screenshot(path=SHOT + "3-editar.png", full_page=True)
        await pg.fill('#hoja input[name="precio"]', "70"); await pg.click('#hoja button[type=submit]'); await pg.wait_for_timeout(700)
        e3 = await J(E)
        ok("13 · cambiar el precio medio a 70 € cambia lo aportado a 493,3107 × 70 = 34.531,75 € (patrimonio igual)", e3["inv"] == 3453175 and e3["tv"] == e["tv"], e3)
        await J("hojaPosicion(S.posiciones.find(p=>p.id==='p-msci')); 0"); await pg.wait_for_timeout(500); await J("document.querySelectorAll('#hoja [data-pp]').forEach(b=>/práctica|no la tengo/.test(b.innerText)||b.click());document.querySelectorAll('#hoja .pp-fila').forEach(b=>b.click());0")
        await pg.fill('#hoja input[name="precio"]', "1"); await pg.click('#hoja button[type=submit]'); await pg.wait_for_timeout(500)
        t = await J("[((document.getElementById('aviso')||{}).innerText||'')+' '+((document.querySelector('.falta-txt')||{}).innerText||''), !document.getElementById('hoja').hidden, estadoAlDia(S).v['p-msci'].inv]")
        ok("14 · tope contra erratas: un precio de 1 € cuando cotiza a 80 € pide confirmación y no guarda", "¿Seguro?" in t[0] and t[1] and t[2] == 3453175, t)
        await J("cerrarHoja(); 0"); await pg.wait_for_timeout(400)
        await J("hojaPosicion(S.posiciones.find(p=>p.id==='p-msci')); 0"); await pg.wait_for_timeout(500); await J("document.querySelectorAll('#hoja [data-pp]').forEach(b=>/práctica|no la tengo/.test(b.innerText)||b.click());document.querySelectorAll('#hoja .pp-fila').forEach(b=>b.click());0")
        await pg.fill('#hoja input[name="units"]', "500"); await pg.click('#hoja button[type=submit]'); await pg.wait_for_timeout(700)
        e4 = await J(E)
        ok("15 · cambiar las participaciones a 500: vale 500 × 80,12345 = 40.061,73 € y sigue aportado 34.531,75 €", e4["units"] == 500 and e4["val"] == 4006173 and e4["inv"] == 3453175, e4)
        # ---------- A mano ----------
        await J("hojaVerPos('p-msci'); 0"); await pg.wait_for_timeout(500)
        await pg.click('#hoja [data-h="cuenta"]'); await pg.wait_for_timeout(700)
        e5 = await J(E); t = await J("document.querySelector('#hoja').innerText.replace(/\\s+/g,' ')")
        ok("16 · «Llevarla a mano»: vuelve a valer lo de tu última foto (36.619,64 €) y lo dice", e5["val"] == 3661964 and "A mano · foto del 31 oct" in t, [e5, re.findall(r"A mano[^.]*", t)])
        await pg.click('#hoja [data-h="cuenta"]'); await pg.wait_for_timeout(700)
        e6 = await J(E)
        ok("17 · «Que la lleve Yahoo»: vuelve a ser automática", e6["val"] == 4006173, e6)
        await J("cerrarHoja(); 0"); await pg.wait_for_timeout(300)
        # ---------- Foto del mes ----------
        await J("flujoCorte(['p-msci']); 0"); await pg.wait_for_timeout(1200)
        t = await J("document.getElementById('flujo').innerText.replace(/\\s+/g,' ')")
        ok("18 · en la foto, la que lleva Yahoo no se pregunta: sale en «Automáticas · Yahoo» con su cuenta", "automáticas · yahoo" in t.lower() and "40.061,73" in t and "500 × 80,12345" in t and "precio del 17 dic" in t, re.findall(r"(?i)automáticas.{0,160}", t))
        await pg.screenshot(path=SHOT + "4-foto-cierre.png")
        await pg.click('#flujo [data-f="mano:p-msci"]'); await pg.wait_for_timeout(500)
        t = await J("[document.getElementById('pantalla')?document.getElementById('pantalla').textContent:'', document.getElementById('flujo').innerText.replace(/\\s+/g,' ')]")
        ok("19 · «A mano» en la foto te lleva a su pantalla para teclearla esta vez", "precio por participación hoy" in t[1].lower() or "¿cuánto vale hoy?" in t[1].lower(), t[1][:200])
        await J("cerrarFlujo(); flujoCorte(['p-msci']); 0"); await pg.wait_for_timeout(1000)
        await pg.click('#flujo [data-f="guardar"]'); await pg.wait_for_timeout(900)
        r = await J("(()=>{const c=ultimoCorte(S),e=c.v['p-msci'];return [c.date,e.nat,e.units,e.unitPrice,e.inv]})()")
        ok("20 · al guardar, la foto guarda participaciones, precio con decimales y valor exactos", r == [FECHA[:10], 4006173, 500, 8012.345, 3453175], r)
        await J("cerrarFlujo(); pintar(); 0"); await pg.wait_for_timeout(300)
        # ---------- 2.10.2 · Sin mezclar ----------
        r = await J("hojaMovimiento('buy', null, {posId:'p-msci', counterId:'p-nom', amount:10000}); 0"); await pg.wait_for_timeout(500)
        n0 = await J("S.movimientos.length")
        await pg.fill('#hoja input[name="amount"]', "100"); await pg.click('#hoja button[type=submit]'); await pg.wait_for_timeout(500)
        t = await J("[((document.getElementById('aviso')||{}).innerText||'')+' '+((document.querySelector('.falta-txt')||{}).innerText||''), S.movimientos.length]")
        ok("21b · una compra en una posición por participaciones sin decir cuántas no se guarda", "todo va con participaciones" in t[0] and t[1] == n0, t)
        await pg.fill('#hoja input[name="units"]', "1,25"); await pg.click('#hoja button[type=submit]'); await pg.wait_for_timeout(700)
        r = await J("(()=>{const m=S.movimientos[S.movimientos.length-1];return [S.movimientos.length, m.units, mezclaDe(S,S.posiciones.find(p=>p.id==='p-msci'))]})()")
        ok("21c · con las participaciones, sí; y no vuelve a haber mezcla", r[0] == n0 + 1 and r[1] == 1.25 and r[2] is None, r)
        r = await J("[!!faltanParticipaciones(S,{kind:'sell',posId:'p-btc',counterId:'p-nom',amount:5000}), !!faltanParticipaciones(S,{kind:'sell',posId:'p-btc',counterId:'p-nom',amount:5000,units:0.01}), !!faltanParticipaciones(S,{kind:'in',posId:'p-nom',amount:5000}), !!faltanParticipaciones(S,{kind:'move',posId:'p-sp',counterId:'p-eth',amount:5000,units:0})]")
        ok("21d · ventas y traspasos también: sin participaciones no; las cuentas y las posiciones en importes, sin cambios", r == [True, False, False, True], r)
        await J("flujoCorte(['p-btc']); 0"); await pg.wait_for_timeout(900)
        t = await J("document.getElementById('flujo').innerText")
        ok("21e · en la foto ya no está «Escribir el total» en las que van por participaciones", "Escribir el total" not in t and "Corregir" in t, t[:160])
        await J("cerrarFlujo(); hojaPosicion(S.posiciones.find(p=>p.id==='p-sp')); 0"); await pg.wait_for_timeout(500); await J("document.querySelectorAll('#hoja [data-pp]').forEach(b=>/práctica|no la tengo/.test(b.innerText)||b.click());document.querySelectorAll('#hoja .pp-fila').forEach(b=>b.click());0")
        await pg.fill('#hoja input[name="precio"]', "12"); await pg.click('#hoja button[type=submit]'); await pg.wait_for_timeout(500)
        t = await J("[((document.getElementById('aviso')||{}).innerText||'')+' '+((document.querySelector('.falta-txt')||{}).innerText||''), S.posiciones.find(p=>p.id==='p-sp').precio||null]")
        ok("21f · en una posición en importes, un precio de compra sin participaciones no se guarda", "pon también tus participaciones" in t[0] and t[1] is None, t)
        await J("cerrarHoja(); 0")
        todos += errs; await c.close()

        # ---------- Nueva posición con código: lo aportado de la ficha ----------
        c, pg, errs, ped = await nueva(b); J = pg.evaluate
        await J("hojaPosicion(); 0"); await pg.wait_for_timeout(400)
        await pg.fill('#hoja input[name="name"]', "Fondo nuevo"); await pg.click('#hoja [data-h="sel:tipoId:t-idx"]'); await J("document.querySelector('#hoja details').open=true; 0")
        await pg.click('#hoja [data-h="mercado"]'); await pg.wait_for_timeout(300)
        await pg.fill('#hoja input[name="q"]', "NEW.F"); await pg.click('#hoja button[type=submit]'); await pg.wait_for_timeout(600)
        await pg.click('#hoja [data-h="elegir:0"]'); await pg.wait_for_timeout(500)
        await pg.click('#hoja button[type=submit]'); await pg.wait_for_timeout(500)
        t = await J("[((document.getElementById('aviso')||{}).innerText||'')+' '+((document.querySelector('.falta-txt')||{}).innerText||''), S.posiciones.some(p=>p.name==='Fondo nuevo')]")
        ok("21 · sin participaciones no deja que la lleve Yahoo (lo dice y no guarda)", "pon tus participaciones" in t[0] and not t[1], t)
        await pg.fill('#hoja input[name="units"]', "10"); await pg.fill('#hoja input[name="precio"]', "50"); await pg.click('#hoja button[type=submit]'); await pg.wait_for_timeout(600)
        pid = await J("(S.posiciones.find(p=>p.name==='Fondo nuevo')||{}).id")
        e = await J("(()=>{const u=estadoAlDia(S),e=u.v['" + str(pid) + "'];return e&&[e.val,e.inv,e.units]})()")
        ok("22 · nueva con 10 participaciones a 50 €: vale ya 10 × 52,50 = 525 € y aportado 500 €", e == [52500, 50000, 10], e)
        await J("flujoCorte(['" + str(pid) + "']); 0"); await pg.wait_for_timeout(900)
        await pg.click('#flujo [data-f="guardar"]'); await pg.wait_for_timeout(900)
        r = await J("(()=>{const c=ultimoCorte(S),e=c.v['" + str(pid) + "'],p=S.posiciones.find(x=>x.id==='" + str(pid) + "');return [e&&e.val,e&&e.inv,p.precio==null,conflictoCuenta(S,p)]})()")
        ok("23 · tras su primera foto, lo aportado queda en 500 € y el precio de compra ya sale de ahí (sin dos verdades)", r == [52500, 50000, True, None], r)
        await J("cerrarFlujo(); 0")
        # Otra moneda
        await J("hojaPosicion(S.posiciones.find(p=>p.id==='p-btc')); 0"); await pg.wait_for_timeout(300); await J("document.querySelectorAll('#hoja [data-pp]').forEach(b=>/práctica|no la tengo/.test(b.innerText)||b.click());document.querySelectorAll('#hoja .pp-fila').forEach(b=>b.click());0")
        await J("(()=>{const h=document.querySelector('#hoja');return 0})()")
        r = await J("(()=>{const p=S.posiciones.find(x=>x.id==='p-btc');p.mercado={s:'USDX',n:'x',m:'USD',x:''};guardarPreciosVivos({a:{p:10,m:'USD',f:'2026-12-17',s:'USDX'}});const ci=cuentaInfo(S,p);return [autoDe(S,p,ultimoCorte(S)).falta, ci.corto, estadoAlDia(S).v['p-btc'].val]})()")
        ok("24 · si Yahoo la da en otra moneda, no la toca: sigue con su foto y lo dice («Yahoo · otra moneda»)", r[0] == "otra moneda" and r[1] == "Yahoo · otra moneda" and r[2] == 204085, r)
        await J("cerrarHoja(); 0")
        # Apagado
        r = await J("(()=>{S.settings.puente.on=false;const v=estadoAlDia(S).v['p-msci'].val;const ci=cuentaInfo(S,S.posiciones.find(p=>p.id==='p-msci'));S.settings.puente.on=true;return [v,ci.corto]})()")
        ok("25 · con los precios de mercado apagados, nada es automático (vale lo de la foto)", r == [3661964, "Yahoo · apagado"], r)
        # Copia
        r = await J("""(()=>{S.posiciones.find(p=>p.id==='p-sp').mercado={s:'NDQ.F',n:'x',m:'EUR',x:''};S.posiciones.find(p=>p.id==='p-sp').cuenta='mano';
          const a={}; exportarCSVs(S).forEach(f=>a[f.nombre]=f.texto); const R=sanear(importarCSVs(a));
          return [R.posiciones.find(p=>p.id==='p-sp').cuenta, R.posiciones.find(p=>p.id==='p-msci').cuenta||null, JSON.stringify(R).indexOf('80.12345')<0]})()""")
        ok("26 · la copia guarda quién lleva cada una, y los precios (caché) no viajan en ella", r == ["mano", None, True], r)
        r = await J("(()=>{const x=JSON.parse(JSON.stringify(S));x.posiciones[0].cuenta='raro';return sanear(x).posiciones[0].cuenta||null})()")
        ok("27 · una copia con un valor raro en «cuenta» se limpia al leerla", r is None, r)
        todos += errs; await c.close()
        ok("28 · sin errores en la consola", not todos, todos[:5])
        await b.close()
    n = sum(1 for x in res if x[1]); print("\n%d de %d bien" % (n, len(res)))

asyncio.run(main())
