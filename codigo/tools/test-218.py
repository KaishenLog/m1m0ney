#!/usr/bin/env python3
"""2.18 · Entender las cifras."""
import asyncio
from base_ui import *
SHOT = "/home/claude/rev/f218/"; os.makedirs(SHOT, exist_ok=True)
R = Res(); ok = R.ok
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        d = datos(monedas=["EUR", "USD"]); d["settings"]["fx"] = {"USD": {"rate": 0.9, "date": "2026-12-01", "origen": "tecleado"}}
        c, pg, errs = await abrir(b, d); J = pg.evaluate
        async def paso(ms=500): await pg.clock.run_for(ms); await pg.wait_for_timeout(300)
        antes = await J("JSON.stringify([S.posiciones,S.cortes,S.movimientos,S.ingresos,S.objetivos])")
        await J("irA('patrimonio','resumen')"); await paso()
        await pg.click("#cifraPat"); await paso()
        h = await J(HOJA)
        ok("1 · tocar la cifra de Patrimonio dice de dónde sale", h and "104.641 € = 87.608 € aportados + 17.033 € del mercado, en" in h.replace("\n", " "), h and h[:300])
        ok("2 · otras monedas, al final del desglose", h and h.find("EN OTRAS MONEDAS") > h.find("Total") if h else False)
        await pg.screenshot(path=SHOT + "1-patrimonio.png")
        await pg.click('.ec-parte[data-h="ir:desglose:aportado"]'); await paso()
        ok("3 · el enlace lleva a cada parte", "Aportado" in (await J(HOJA)) and "87.608" in (await J(HOJA)))
        await J("cerrarHoja(); irA('inicio')"); await paso(); await pg.click("#cifra"); await paso()
        ok("4 · la cifra de Inicio abre el mismo desglose", "= 87.608" in (await J(HOJA)).replace("\n", " "))
        await J("cerrarHoja(); irA('patrimonio')"); await paso(); await J("ui.hacienda=true; pintar()"); await pg.click("#cifraPat"); await paso()
        ok("5 · con Hacienda descontada, abre De dónde sale", "serían tuyos" in (await J(HOJA)))
        await J("cerrarHoja(); ui.hacienda=false; pintar()"); await paso()
        await J("hojaVerPos('p-msci')"); await paso()
        v = await J("(()=>{const e=estadoAlDia(S).v['p-msci'];return [document.querySelector('#hoja form').firstElementChild.className, document.querySelector('.como-va').innerText.replace(/[\\u202f\\xa0]/g,' '), eur(e.val,2).replace(/[\\u202f\\xa0]/g,' '), eur(e.inv,2).replace(/[\\u202f\\xa0]/g,' ')]})()")
        ok("6 · la ficha empieza respondiendo «¿cómo va?»", v[0] == "como-va" and v[2] in v[1] and v[3] in v[1] and "gana" in v[1], v)
        await pg.screenshot(path=SHOT + "2-ficha.png")
        await pg.click(".como-va"); await paso(); h = await J(HOJA)
        ok("7 · y tocándola se ve de dónde sale", "Lo que vale".upper() in h.upper() and "En tu foto del" in h and "Aportado hoy" in h, h[:400])
        await pg.screenshot(path=SHOT + "3-deposicion.png")
        await pg.click('[data-h="__volver"]'); await paso(); ok("8 · volver regresa a la ficha", await J("!!document.querySelector('.como-va')"))
        await J("cerrarHoja()"); await paso(); await J("hojaVerPos(S.posiciones.find(p=>esParado(S,p)).id)"); await paso()
        ok("9 · el dinero parado no dice que gana ni pierde", await J("!document.querySelector('.como-va')"))
        await J("cerrarHoja()"); await paso()
        # 10 · una palabra
        malas = []
        for v in ["irA('patrimonio','resumen')", "ui.sub='analisis';ui.lab='rendimiento';pintar()", "hojaCamino()", "cerrarHoja();abrirHud({})", "HUD.vista='tabla';hudPintar()", "HUD.vista='grafico';HUD.hoja='capas';hudPintar()", "cerrarHud(true);hojaVerPos('p-msci')", "cerrarHoja();abrirHud({fuente:{tipo:'posicion',id:'p-msci'}})", "HUD.vista='tabla';hudPintar()", "cerrarHud(true)"]:
            await J(v); await paso(400); t = await J("document.body.innerText")
            for w in ["Pusiste", "PUSISTE", "pusiste", "Te costó", "TE COSTÓ", "te costó"]:
                if w in t: malas.append((v, w))
        ok("10 · «Pusiste» y «Te costó» ya no salen: solo «Aportado» y «Coste medio»", not malas, malas)
        # 13 · avisos que llevan al campo
        async def falta(abre, llena, campo, txt):
            await J(abre); await paso(400); await J(llena); await J("document.querySelector('#hoja form').requestSubmit()"); await paso(500)
            r = await J("(()=>{const x=document.querySelector('#hoja .campo-falta'); if(!x) return null; const i=x.querySelector('[name=\"%s\"],[data-nombre=\"%s\"]'), b=x.getBoundingClientRect(); return [!!i, x.innerText.includes(%s), b.top>=0&&b.bottom<=innerHeight, x.contains(document.activeElement)]})()" % (campo, campo, json.dumps(txt)))
            return r
        q = "const F=document.querySelector('#hoja form');"
        for n, a in enumerate([("hojaPosicion(null)", q, "name", "Ponle un nombre"),
                  ("hojaMovimiento('buy',null,{posId:'p-msci'})", q + "F.amount.value='';", "amount", "Escribe el importe"),
                  ("hojaMovimiento('buy',null,{posId:'p-msci'})", q + "F.amount.value='100';F.units.value='';F.querySelector('details').open=false;", "units", "participaciones"),
                  ("hojaTipo(null)", q, "nombre", "Ponle un nombre"), ("hojaPlantilla(null)", q + "F.amount.value='100';F.dia.value='40';", "dia", "1 al 31"),
                  ("hojaIngreso(null)", q, "net", "llegó"), ("hojaIngreso(null)", q + "F.net.value='100';F.ret.value='120';", "ret", "0 a 99"),
                  ("hojaPuente()", q + "F.url.value='http://x.com';", "url", "workers.dev")]):
            r = await falta(*a); ok("11.%d · %s: va a «%s», visible y con el cursor" % (n + 1, a[0][:26], a[2]), r and all(r), r)
            if n == 2:
                await pg.screenshot(path=SHOT + "4-falta.png")
                await pg.keyboard.type("1"); ok("12 · al escribir, el aviso se va", await J("!document.querySelector('.campo-falta')"))
            await J("cerrarHoja()"); await paso(400)
        ok("13 · mirar no cambia tus datos", antes == await J("JSON.stringify([S.posiciones,S.cortes,S.movimientos,S.ingresos,S.objetivos])"))
        await pg.click('[data-a="tab:inicio"]'); await paso(); await pg.click('[data-a="preguntale"]'); await paso(); await pg.click('#hoja [data-h="ir:sale"]'); await paso()
        ok("14 · en Pregúntale, «Ver de dónde sale» funciona", "serían tuyos" in (await J(HOJA)))
        ok("15 · sin errores", not errs, errs); await c.close()
        # 11 · precios
        pr = {"v": 76.0}
        c, pg, errs = await abrir(b, con_yahoo(datos()), precio=pr); J = pg.evaluate
        await J("irA('patrimonio','resumen')"); await paso(300)
        t = await J("document.querySelector('.precios-linea')?.innerText")
        ok("16 · dice de cuándo son los precios", t and "Precios de Yahoo de ahora mismo" in t, t)
        await pg.clock.run_for(5 * 60000); await J("pintar()"); t = await J("document.querySelector('.precios-linea').innerText")
        ok("17 · y va contando", "hace 5 min" in t, t); await pg.screenshot(path=SHOT + "5-precios.png")
        v0 = await J("totales(S,estadoAlDia(S)).val"); u = await J("estadoAlDia(S).v['p-msci'].units"); pr["v"] = 77.0; n0 = len(pg.pedidos)
        await pg.click(".precios-linea"); await pg.wait_for_timeout(300); await paso(200)
        v1 = await J("totales(S,estadoAlDia(S)).val"); av = await J("document.querySelector('#aviso').innerText")
        ok("18 · Actualizar pide los de ahora y dice cuánto cambia", len(pg.pedidos) > n0 and abs(v1 - v0 - u * 100) <= 2 and "Precios al día: +" in av, [v0, v1, u, av])
        pr["v"] = None; await pg.click(".precios-linea"); await pg.wait_for_timeout(300); await paso(200)
        ok("19 · sin conexión, lo dice y no mueve nada", "no ha contestado" in await J("document.querySelector('#aviso').innerText") and v1 == await J("totales(S,estadoAlDia(S)).val"))
        ok("20 · solo viaja el código", all("s=IWDA.AS" in x and "76" not in x for x in pg.pedidos), pg.pedidos[-1])
        ok("21 · sin errores", not errs, errs); await c.close()
        c, pg, errs = await abrir(b, datos(tema="oscuro"), 375, 667); J = pg.evaluate
        await J("hojaVerPos('p-msci')"); await paso(300); ok("22 · la ficha cabe a lo ancho (375)", await J("document.querySelector('#hoja').scrollWidth<=document.querySelector('#hoja').clientWidth+1"))
        await c.close(); await b.close()
    R.fin()
asyncio.run(main())
