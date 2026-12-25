#!/usr/bin/env python3
"""2.7 · «¿Ha pasado algo?» en la foto del mes, precio por participación y objetivo del tanque a mano (Playwright).
Servir /home/claude/site en :8765."""
import asyncio, json, os
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json")); DEMO["settings"]["entradaVista"] = "2.22.0"
FECHA = os.environ.get("FECHA", "2026-12-08T10:00:00")
SHOT = "/home/claude/rev/f27/"
res = []
def ok(n, cond, det=""): res.append((n, bool(cond), det)); print(("✓ " if cond else "✗ ") + n + (" · " + str(det)[:220] if det != "" else ""))

async def nueva(b):
    c = await b.new_context(viewport={"width": 390, "height": 844}, locale="es-ES")
    await c.clock.install(time=FECHA)
    await c.add_init_script("if(!sessionStorage.getItem('t')){sessionStorage.setItem('t',1);localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(DEMO)) + ");localStorage.setItem('m1m0ney2.ultimaApertura','" + FECHA[:10] + "');}")
    pg = await c.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:200])); pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:200]))
    await pg.goto(URL); await pg.wait_for_timeout(1200)
    return c, pg, errs

async def teclas(pg, txt):
    for k in txt: await pg.click(f'#flujo [data-f="k:{k}"]')

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(); todos = []
        c, pg, errs = await nueva(b); J = pg.evaluate
        antes = await J("(()=>{const t=totales(S,ultimoCorte(S));return [t.val,t.inv,S.movimientos.length,S.ingresos.length]})()")
        await J("ACC.corte()"); await pg.wait_for_timeout(600)
        pos = await J("document.querySelector('#flujo h3').textContent")
        r = await J("[!!document.querySelector('.fm-evento'), document.querySelector('.fm-evento').innerText]")
        ok("1 · cada posición de la foto tiene «¿Ha pasado algo?»", r[0] and "Ha pasado algo" in r[1], [pos, r[1]])
        await pg.click(".fm-evento"); await pg.wait_for_timeout(500)
        ops = await J("[...document.querySelectorAll('#hoja [data-h^=\"ev:\"]')].map(b=>b.dataset.h)")
        ok("2 · en una inversión: metí, compré, vendí, saqué y dividendo", ops == ["ev:entro", "ev:compre", "ev:vendi", "ev:salio", "ev:ingreso"], ops)
        # Metí dinero: participaciones y precio → importe calculado
        await pg.click('#hoja [data-h="ev:entro"]'); await pg.wait_for_timeout(700)
        r = await J("[document.querySelector('#flujo .fm-tit').textContent, !!document.querySelector('#flujo .ap-tarjeta')]")
        await pg.click('#flujo [data-f="conUds"], #flujo [data-f="campo:uds"]'); await pg.wait_for_timeout(200)
        await teclas(pg, "10"); await pg.click('#flujo [data-f="campo:precio"]'); await teclas(pg, "32,5"); await pg.wait_for_timeout(200)
        imp = await J("document.querySelector('#flujo #pantalla').innerText")
        ok("3 · con 10 participaciones a 32,5 € el importe se calcula solo: 325,00 €", "325,00" in imp, imp)
        await pg.click('#flujo [data-f="principal"]'); await pg.wait_for_timeout(900)
        m = await J("S.movimientos[S.movimientos.length-1]")
        r = await J("[document.querySelector('#flujo h3').textContent, document.querySelector('.fm-evento').innerText]")
        ok("4 · se guarda como entrada real con la fecha de la foto y 10 participaciones, y la foto vuelve a la misma posición", m["kind"] == "in" and m["amount"] == 32500 and m["units"] == 10 and m["date"] == FECHA[:10] and r[0] == pos and "+325" in r[1], [m, r])
        r = await J("(()=>{const t=document.querySelector('#flujo .anterior.uds');return t?t.innerText:''})()")
        ok("5 · la foto ya cuenta las participaciones nuevas (+ 10)", "+ 10" in r, r)
        # Salir de un movimiento sin guardar
        await pg.click(".fm-evento"); await pg.wait_for_timeout(400); await pg.click('#hoja [data-h="ev:salio"]'); await pg.wait_for_timeout(600)
        n0 = await J("S.movimientos.length"); await pg.click('#flujo [data-f="salir"]'); await pg.wait_for_timeout(500)
        r = await J("[document.querySelector('#flujo h3') && document.querySelector('#flujo h3').textContent, S.movimientos.length, document.querySelector('#flujo').hidden]")
        ok("6 · salir del movimiento vuelve a la foto sin apuntar nada", r[0] == pos and r[1] == n0 and not r[2], r)
        # Fecha: solo dentro de esta foto
        await pg.click(".fm-evento"); await pg.wait_for_timeout(400); await pg.click('#hoja [data-h="ev:vendi"]'); await pg.wait_for_timeout(600)
        await pg.click('#flujo [data-f="fecha"]'); await pg.wait_for_timeout(400)
        r = await J("(()=>{const i=document.querySelector('#hoja input[name=otro]');return [i.min,i.max,document.querySelector('#hoja form').innerText.slice(0,120), cortePrevioA(S,'" + FECHA[:10] + "').date]})()")
        ok("7 · la fecha se puede cambiar, pero solo entre el día después de la foto anterior y el de esta", r[1] == FECHA[:10] and r[0] > r[3] and "día de la foto" in r[2], r)
        await J("cerrarHoja()"); await pg.wait_for_timeout(400)
        # Vender con importe y precio → participaciones calculadas en «Revisa la venta»
        await teclas(pg, "1000"); await pg.click('#flujo [data-f="principal"]'); await pg.wait_for_timeout(500)
        venta = await J("!!document.querySelector('#flujo .ap-venta')")
        await pg.click('#flujo [data-f="campo:precio"]'); await teclas(pg, "50"); await pg.wait_for_timeout(300)
        uds = await J("[...document.querySelectorAll('#flujo .ap-campo')].map(b=>b.innerText.replace(/\\n/g,' | '))")
        ok("8 · en una venta, con el importe (1.000 €) y el precio (50 €) se calculan las participaciones: 20", venta and any(u.startswith("CUÁNTAS | 20") or "| 20 |" in u or u.split(" | ")[1:2] == ["20"] for u in uds), uds)
        await pg.screenshot(path=SHOT + "t-venta.png")
        await pg.click('#flujo [data-f="apuntar"]'); await pg.wait_for_timeout(900)
        m = await J("S.movimientos[S.movimientos.length-1]")
        ok("9 · la venta se apunta con sus 20 participaciones, hacia una cuenta, y con ganancia calculada", m["kind"] == "sell" and m["units"] == 20 and m["amount"] == 100000 and m["counterId"] and m["gain"] is not None, m)
        # Dividendo
        await pg.click(".fm-evento"); await pg.wait_for_timeout(400); await pg.click('#hoja [data-h="ev:ingreso"]'); await pg.wait_for_timeout(700)
        r = await J("[document.querySelector('#hoja h2').textContent, document.querySelector('#hoja [name=date]').value, (document.querySelector('#hoja [name=posId]')||{}).value]")
        await pg.fill('#hoja [name="gross"]', "40"); await pg.click('#hoja button[type="submit"]'); await pg.wait_for_timeout(900)
        i = await J("S.ingresos[S.ingresos.length-1]")
        r2 = await J("[document.querySelector('#flujo h3').textContent, document.querySelector('.fm-evento').innerText, !document.querySelector('#hoja').classList.contains('on')]")
        ok("10 · «Cobré un dividendo» abre el ingreso con la fecha de la foto y esta posición; al apuntarlo vuelve a la foto", r[1] == FECHA[:10] and i["posId"] == await J("S.posiciones.find(p=>p.name===" + json.dumps(pos) + ").id") and i["date"] == FECHA[:10] and i["gross"] == 4000 and r2[0] == pos and ("dividendo" in r2[1] or "1 más" in r2[1]) and r2[2], [r, i, r2])
        await pg.screenshot(path=SHOT + "t-vuelta.png")
        # Una cuenta: solo meter, sacar e intereses
        cuenta = await J("(()=>{const q=S.posiciones.find(p=>p.active&&esParado(S,p)&&!p.practica);return q.name})()")
        for _ in range(15):
            if await J("document.querySelector('#flujo h3') && document.querySelector('#flujo h3').textContent") == cuenta: break
            await J("(document.querySelector('#flujo [data-f=\"saltar\"]')||document.querySelector('#flujo [data-f=\"sig\"]')).click()"); await pg.wait_for_timeout(250)
        await pg.click(".fm-evento"); await pg.wait_for_timeout(400)
        ops = await J("[...document.querySelectorAll('#hoja [data-h^=\"ev:\"]')].map(b=>b.dataset.h+':'+b.innerText.split('\\n')[0])")
        ok("11 · en una cuenta: me entró, saqué e intereses", [o.split(":")[1] for o in ops] == ["entro", "salio", "ingreso"] and "intereses" in ops[2], ops)
        await J("cerrarHoja()"); await pg.wait_for_timeout(300)
        # Guardar la foto: cuadra con lo apuntado
        await J("(()=>{for(let i=0;i<40;i++){if(document.querySelector('#flujo [data-f=\"guardar\"]')) break; const b=document.querySelector('#flujo [data-f=\"saltar\"]')||document.querySelector('#flujo [data-f=\"sig\"]'); if(!b) break; b.click();}})()"); await pg.wait_for_timeout(500)
        await J("document.querySelector('#flujo [data-f=\"guardar\"]').click()"); await pg.wait_for_timeout(800)
        d = await J("(()=>{const u=ultimoCorte(S), t=totales(S,u);return [u.date, t.val, t.inv]})()")
        g = await J("S.movimientos.filter(m=>m.kind==='sell').slice(-1)[0].gain")
        ok("12 · la foto se guarda con fecha de hoy; el aportado sube por el dinero nuevo (+325 €) y la ganancia de la venta que pasa a la cuenta; el dividendo no lo toca", d[0] == FECHA[:10] and d[2] - antes[1] == 32500 + g, [antes, d, g])
        todos += errs; await c.close()

        # Objetivo del tanque a mano
        c, pg, errs = await nueva(b); J = pg.evaluate
        await J("S.gastos={'2026-10':80000}; guardar(); ACC.patioAjustes(); 0"); await pg.wait_for_timeout(500)
        fid = await J("[...document.querySelectorAll('#hoja [data-h^=\"fondo:\"]')][1].dataset.h.slice(6)")
        await pg.click(f'#hoja [data-h="fondo:{fid}"]'); await pg.wait_for_timeout(300)
        await pg.click('#hoja [data-h="modo:importe"]'); await pg.wait_for_timeout(300)
        await pg.fill('#hoja input[name="objetivo"]', "doce mil"); await pg.click('#hoja button[type="submit"]'); await pg.wait_for_timeout(300)
        r = await J("[!!document.querySelector('#hoja input[name=objetivo].mal'), S.settings.patio]")
        ok("13 · objetivo a mano mal escrito: se marca y no se guarda", r[0] and r[1] is None, r)
        await pg.fill('#hoja input[name="objetivo"]', "12.000"); await pg.wait_for_timeout(100)
        await J("document.querySelector('#hoja input[name=objetivo]').dispatchEvent(new Event('input',{bubbles:true}))"); await pg.wait_for_timeout(200)
        txt = await J("document.querySelector('[data-objetivo]').textContent")
        ok("14 · al escribirlo dice el objetivo, cuántos meses de gasto son y el % que ya tiene", "12.000" in txt and "15,0 meses" in txt and "% del objetivo" in txt, txt)
        await pg.click('#hoja button[type="submit"]'); await pg.wait_for_timeout(400)
        sp = await J("S.settings.patio")
        ok("15 · se guarda el modo «importe» y el objetivo en céntimos", sp and sp["modo"] == "importe" and sp["objetivo"] == 1200000 and sp["fondoId"] == fid, sp)
        await J("abrirCampo({corta:true}); 0"); await pg.wait_for_timeout(2700)
        r = await J("(()=>{const pn=PatioMotor.panel({tipo:'deposito'},PATIO.d,'real',PATIO.e.N-1,PATIO.m.pos);return [PATIO.e.objetivoFijo, pn.filas.map(f=>f.k+': '+f.v)]})()")
        ok("16 · el tanque usa el objetivo a mano (12.000 €) en vez de los meses de gasto", r[0] == 1200000 and any("a mano" in f and "12.000" in f for f in r[1]), r)
        await J("cerrarCampo(true); ACC.patioAjustes(); 0"); await pg.wait_for_timeout(400)
        await pg.click('#hoja [data-h="modo:meses"]'); await pg.wait_for_timeout(300)
        r = await J("[document.querySelector('#hoja input[name=meses]').type, document.querySelector('#hoja input[name=objetivo]').value]")
        ok("17 · volver a «meses de gasto» conserva la cifra a mano por si vuelves", r[0] == "text" and r[1] == "12.000", r)
        todos += errs; await c.close()
        ok("18 · sin errores en la consola", not todos, todos[:4])
        await b.close()
    print("\n%d de %d bien" % (sum(1 for x in res if x[1]), len(res)))

asyncio.run(main())
