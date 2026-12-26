#!/usr/bin/env python3
"""2.9.2 · Modo incógnito y plantas proporcionales (Playwright, 390×844). Servir /home/claude/site en :8765."""
import asyncio, json, os, re
from playwright.async_api import async_playwright
URL = "http://localhost:8765/m1m0ney/v2/index.html"
DEMO = json.load(open("/home/claude/demo/demo.json"))
FECHA = os.environ.get("FECHA", "2026-12-16T10:00:00")
SHOT = "/home/claude/rev/f292/"
res = []
def ok(n, cond, det=""): res.append((n, bool(cond), det)); print(("✓ " if cond else "✗ ") + n + (" · " + str(det)[:240] if det != "" else ""))
DIGITOS_EUR = re.compile(r"\d[\d.,]*\s?€")

async def nueva(b, bio=False):
    c = await b.new_context(viewport={"width": 390, "height": 844}, locale="es-ES", has_touch=True, device_scale_factor=2)
    await c.clock.install(time=FECHA)
    d = json.loads(json.dumps(DEMO)); d["settings"]["entradaVista"] = "2.23.0"
    await c.add_init_script("if(!sessionStorage.getItem('t')){sessionStorage.setItem('t',1);localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(d)) + ");localStorage.setItem('m1m0ney2.ultimaApertura','" + FECHA[:10] + "');}"
                            + ("window.__bioOk=true;" if bio else ""))
    pg = await c.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:200])); pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:200]))
    await pg.goto(URL); await pg.wait_for_timeout(900)
    await pg.evaluate("(async()=>{const salt=azar(16);const h=await hashPin('123456',salt,1000);cerrojoGuardar({pin:{salt:b64(salt),hash:h,iter:1000},minutos:5" + (",bio:'eA=='" if bio else "") + "});})()")
    await pg.wait_for_timeout(300); await pg.goto(URL); await pg.wait_for_timeout(1500)
    if bio: await pg.evaluate("window.pedirBiometria=function(){return window.__bioListo?Promise.resolve('ok'):new Promise(function(){})}; 0")
    await pg.wait_for_selector("#cerrojo [data-c=incog]", timeout=15000); await pg.wait_for_timeout(600)
    if bio: await pg.evaluate("window.__bioListo=true; 0")
    return c, pg, errs

async def pin(pg):
    for k in "123456": await pg.click('#cerrojo [data-c="k:' + k + '"]')
    await pg.wait_for_timeout(1200)

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        todos = []
        # ---------- Con PIN ----------
        c, pg, errs = await nueva(b); J = pg.evaluate
        antes = await J("(()=>{const t=totales(S,estadoAlDia(S));return [t.val,t.inv]})()")
        r = await J("(()=>{const x=document.querySelector('#cerrojo [data-c=incog]');return x?[x.getAttribute('role'),x.getAttribute('aria-checked'),x.textContent]:null})()")
        ok("1 · la pantalla del cerrojo tiene el interruptor «Modo incógnito», apagado de serie", r and r[0] == "switch" and r[1] == "false" and "Modo incógnito" in r[2], r)
        await pg.screenshot(path=SHOT + "1-cerrojo.png")
        await pg.click('#cerrojo [data-c="incog"]'); await pg.wait_for_timeout(200)
        r = await J("[document.querySelector('#cerrojo [data-c=incog]').getAttribute('aria-checked'), localStorage.getItem('m1m0ney2.incognito'), !!document.getElementById('cerrojo')]")
        ok("2 · al tocarlo se enciende, se guarda en su propia clave y la app sigue cerrada", r == ["true", "1", True], r)
        await pg.screenshot(path=SHOT + "2-cerrojo-on.png")
        await pin(pg)
        r = await J("[!!document.getElementById('cerrojo'), document.querySelector('#cielo .cifra-grande').textContent, !!document.querySelector('#cielo [data-a=verCifras]')]")
        ok("3 · al entrar con el PIN, la cifra de Inicio sale como **** € y aparece «Incógnito · Ver cifras»", not r[0] and "Cifra oculta" in r[1] and not re.search(r"\d", r[1]) and r[2], r)
        txt = await J("document.getElementById('app').innerText")
        ok("4 · en Inicio no queda ningún importe en euros a la vista", not DIGITOS_EUR.search(txt), DIGITOS_EUR.findall(txt)[:5])
        await pg.screenshot(path=SHOT + "3-inicio.png")
        await J("irA('patrimonio')"); await pg.wait_for_timeout(700)
        txt = await J("document.getElementById('app').innerText")
        ok("5 · en Patrimonio tampoco; los porcentajes sí se ven", not DIGITOS_EUR.search(txt) and re.search(r"\d+,\d\s?%", txt), [DIGITOS_EUR.findall(txt)[:5], re.findall(r"\d+,\d\s?%", txt)[:3]])
        await pg.screenshot(path=SHOT + "4-patrimonio.png")
        for sub in ("posiciones", "movimientos", "analisis"):
            await J("ui.sub='" + sub + "'; pintar(); 0"); await pg.wait_for_timeout(500)
            txt = await J("document.getElementById('app').innerText")
            ok("6 · Patrimonio › " + sub + ": sin importes a la vista", not DIGITOS_EUR.search(txt), DIGITOS_EUR.findall(txt)[:5])
        await J("ui.sub='resumen'; pintar(); abrirHud({fuente:{tipo:'total'}}); 0"); await pg.wait_for_timeout(900)
        r = await J("[[...document.querySelectorAll('.hud-eje')].map(x=>x.textContent).filter(t=>/\\d/.test(t)&&!/\\d{2}$/.test(t)), [...document.querySelectorAll('.hud-eje')].some(x=>x.textContent==='****'), document.querySelector('.hud').innerText]")
        ok("7 · gráfico a pantalla completa: el eje de valores sale como **** y la forma de la línea se ve", r[1] and not DIGITOS_EUR.search(r[2]), [r[0][:4], DIGITOS_EUR.findall(r[2])[:3]])
        await pg.screenshot(path=SHOT + "5-hud.png")
        await J("hudCopiar(); 0"); await pg.wait_for_timeout(300)
        r = await J("document.querySelector('.hud').innerText.includes('no se copian')")
        ok("8 · «Copiar» la tabla no copia cifras en modo incógnito y lo dice", r, r)
        await J("cerrarHud(true); abrirCampo({corta:true}); 0"); await pg.wait_for_timeout(2800)
        await J("PATIO.m.resalte=null; 0")
        r = await J("(()=>{const b=PATIO.m.cajas.find(x=>/MSCI/.test(PATIO.e.pos.find(q=>q.id===x.id).et));return b?b.id:null})()")
        txt = await J("document.getElementById('patio').innerText")
        ok("9 · en el patio, la cabecera y los carteles no enseñan euros", not DIGITOS_EUR.search(txt), DIGITOS_EUR.findall(txt)[:5])
        await pg.screenshot(path=SHOT + "6-patio.png")
        await J("cerrarCampo(true); 0"); await pg.wait_for_timeout(400)
        # copia y mudanza
        r = await J("(()=>{const t=exportarCSVs(S).map(x=>x.texto).join('\\n')+leemeTexto(S,false);return [t.includes('****'), /Patrimonio en el último corte: [\\d.]+,\\d\\d/.test(t), /incognito/i.test(t)]})()")
        ok("10 · la copia sale con las cifras reales y sin el modo incógnito", r == [False, True, False], r)
        despues = await J("(()=>{const t=totales(S,estadoAlDia(S));return [t.val,t.inv]})()")
        ok("11 · invariante: el modo incógnito no cambia ni el patrimonio ni lo aportado", antes == despues, [antes, despues])
        # ver cifras sin Face ID: pasa por el PIN
        await J("irA('inicio')"); await pg.wait_for_timeout(500)
        await pg.click('#cielo [data-a="verCifras"]'); await pg.wait_for_timeout(500)
        r = await J("[!!document.getElementById('cerrojo'), !!document.querySelector('#cerrojo [data-c=incog]')]")
        ok("12 · sin Face ID, «Ver cifras» pide el PIN (sin el interruptor en esa pantalla)", r == [True, False], r)
        await pin(pg)
        r = await J("[document.querySelector('#cielo .cifra-grande').textContent, !!document.querySelector('#cielo [data-a=verCifras]'), localStorage.getItem('m1m0ney2.incognito')]")
        ok("13 · tras el PIN se ven las cifras; el interruptor sigue encendido para la próxima vez", re.search(r"\d", r[0]) and not r[1] and r[2] == "1", r)
        await J("cerrar(); 0"); await pg.wait_for_timeout(400); await pin(pg)
        r = await J("document.querySelector('#cielo .cifra-grande').textContent")
        ok("14 · al volver a cerrarse la app, entra otra vez en incógnito", "Cifra oculta" in r, r)
        await J("cerrar(); 0"); await pg.wait_for_timeout(300)
        await pg.click('#cerrojo [data-c="incog"]'); await pg.wait_for_timeout(150); await pin(pg)
        r = await J("[document.querySelector('#cielo .cifra-grande').textContent, localStorage.getItem('m1m0ney2.incognito')]")
        ok("15 · apagado en el cerrojo, se entra con las cifras y se queda apagado", re.search(r"\d", r[0]) and r[1] is None, r)
        await J("cerrar(); 0"); await pg.wait_for_timeout(300); await pg.click('#cerrojo [data-c="incog"]'); await pin(pg)
        await J("hojaCerrojo(); 0"); await pg.wait_for_timeout(600)
        r = await J("document.getElementById('hoja').innerText")
        ok("16 · Ajustes › Cerrojo dice si el modo incógnito está encendido y dónde se cambia", "Modo incógnito" in r and "Encendido" in r, r[:200])
        await J("document.querySelector('[data-h=quitar]').click(); 0"); await pg.wait_for_timeout(500)
        r = await J("[localStorage.getItem('m1m0ney2.incognito'), document.querySelector('#cielo .cifra-grande').textContent]")
        ok("17 · al quitar el cerrojo se apaga el modo incógnito (sin cerrojo cualquiera podría quitarlo)", r[0] is None and re.search(r"\d", r[1]), r)
        todos += errs; await c.close()

        # ---------- Con Face ID (simulado) ----------
        c, pg, errs = await nueva(b, bio=True); J = pg.evaluate
        r = await J("(()=>{const a=document.querySelector('#cerrojo .cerrojo-abajo');return a?[...a.children].map(x=>x.dataset.c):null})()")
        ok("18 · con Face ID, el interruptor está encima de «Desbloquear», en la zona del pulgar", r and r[:2] == ["incog", "bio"], r)
        await pg.click('#cerrojo [data-c="incog"]'); await pg.wait_for_timeout(150)
        await pg.screenshot(path=SHOT + "7-cerrojo-bio.png")
        await pg.click('#cerrojo [data-c="bio"]'); await pg.wait_for_timeout(1200)
        r = await J("[!!document.getElementById('cerrojo'), document.querySelector('#cielo .cifra-grande').textContent]")
        ok("19 · Desbloquear con Face ID entra en incógnito", not r[0] and "Cifra oculta" in r[1], r)
        await pg.click('#cielo [data-a="verCifras"]'); await pg.wait_for_timeout(600)
        r = await J("[!!document.getElementById('cerrojo'), document.querySelector('#cielo .cifra-grande').textContent]")
        ok("20 · «Ver cifras» con Face ID: una sola vez y sin volver al cerrojo", not r[0] and re.search(r"\d", r[1]), r)
        todos += errs; await c.close()

        # ---------- Plantas proporcionales ----------
        c, pg, errs = await nueva(b); J = pg.evaluate
        await J("cerrojoGuardar(null); location.reload(); 0"); await pg.wait_for_timeout(1500)
        await J("abrirCampo({corta:true}); 0"); await pg.wait_for_timeout(2800)
        r = await J("PATIO.m.pos.filter(p=>p.bx!=null&&!p.oculta&&(p.v[PATIO.m.k]||0)>0).map(p=>{const o=PATIO.m.arbolCache(p,PATIO.m.k,1,1,1);return [p.et,p.v[PATIO.m.k],o.A.H,p.escFila]})")
        big = [x for x in r if x[2] > 12.5]
        ratios = [x[2] / x[1] for x in big]
        ok("21 · la altura de cada planta es proporcional a lo que vale (mismos px por euro) y todas a la misma escala",
           len(big) >= 3 and max(ratios) / min(ratios) < 1.02 and all(x[3] == 1 for x in r), [[x[0], round(x[1] / 100), round(x[2], 1)] for x in r])
        todos += errs; await c.close()

        # ---------- La rueda del Campo, bajo la isla ----------
        c = await b.new_context(viewport={"width": 393, "height": 852}, locale="es-ES"); await c.clock.install(time=FECHA)
        d = json.loads(json.dumps(DEMO)); d["settings"]["entradaVista"] = "2.23.0"
        await c.add_init_script("localStorage.setItem('m1m0ney2.v1', " + json.dumps(json.dumps(d)) + ");localStorage.setItem('m1m0ney2.ultimaApertura','" + FECHA[:10] + "');")
        pg = await c.new_page(); await pg.goto(URL); await pg.wait_for_timeout(1200)
        await pg.add_style_tag(content=":root{--safe-t:59px !important}")
        await pg.evaluate("irA('patrimonio')"); await pg.wait_for_timeout(600)
        r = await pg.evaluate("(()=>{const a=document.querySelector('#cielo .campo-rueda svg').getBoundingClientRect(),k=document.querySelector('#cielo .k').getBoundingClientRect();return [Math.round(a.top),Math.round(k.top)]})()")
        ok("22 · la rueda del Campo empieza por debajo de la zona de la isla (59 px) y a la altura del rótulo", r[0] >= 59 and abs(r[0] - r[1]) <= 2, r)
        await c.close()

        ok("23 · sin errores en la consola", not todos, todos[:5])
        await b.close()
    n = sum(1 for x in res if x[1]); print("\n%d de %d bien" % (n, len(res)))

asyncio.run(main())
