import asyncio, json, zipfile, io, sys
from playwright.async_api import async_playwright
SH="/home/claude/m2/shots/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, locale="es-ES", timezone_id="Europe/Madrid", has_touch=False, accept_downloads=True)
        pg = await ctx.new_page()
        errs=[]
        pg.on("pageerror", lambda e: errs.append("PAGEERROR "+str(e)))
        pg.on("console", lambda m: errs.append(m.text) if m.type=="error" and "404" not in m.text else None)
        await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1500)
        await pg.click("text=Empezar de cero"); await pg.click('[data-f="sugProv:Banco"]'); await pg.click('[data-f="sugProv:Bróker"]')
        await pg.click('[data-f="sig"]'); await pg.click('[data-f="fin"]'); await pg.wait_for_timeout(300)
        J = lambda e: pg.evaluate(e)
        async def hoja_btn(texto): await pg.click(f'#hoja button:has-text("{texto}")')
        # --- monedas: añadir USD con cambio 1,08
        await pg.click('[data-a="tab:ajustes"]'); await pg.click('[data-a="monedas"]')
        await pg.click('#hoja [data-h="sel:nueva:USD"]'); await pg.wait_for_timeout(200)
        await pg.fill('#hoja [name="fx_USD"]', "1,08"); await hoja_btn("Guardar"); await pg.wait_for_timeout(300)
        # --- tres posiciones
        async def nueva(nombre, tipo, moneda=None):
            await pg.click("#fab"); await pg.click('#hoja [data-h="pos"]'); await pg.wait_for_timeout(300)
            await pg.fill('#hoja [name="name"]', nombre)
            tid = await J(f'S.tipos.find(t=>t.nombre=="{tipo}").id')
            await pg.click(f'#hoja [data-h="sel:tipoId:{tid}"]')
            if moneda:
                await pg.click('#hoja summary'); await pg.click(f'#hoja [data-h="sel:currency:{moneda}"]')
            await hoja_btn("Añadir"); await pg.wait_for_timeout(350)
        await nueva("Cuenta nómina", "Cuenta"); await nueva("S&P 500", "Fondos indexados"); await nueva("Apple", "Acciones", "USD")
        print("posiciones:", await J("S.posiciones.map(p=>p.name+'/'+p.currency).join(', ')"))
        # --- primer corte con el teclado propio
        await pg.click("#fab"); await pg.click('#hoja [data-h="corte"]'); await pg.wait_for_timeout(400)
        await pg.screenshot(path=SH+"10-corte-intro.png")
        await pg.click('[data-f="empezar"]'); await pg.wait_for_timeout(350)
        async def teclear(txt):
            for ch in txt: await pg.click(f'[data-f="k:{ch}"]')
        orden = await J("Array.from(document.querySelectorAll('#flujo h3')).map(h=>h.textContent)")
        vals = {"Cuenta nómina": ("5000", None), "S&P 500": ("11000", "10000"), "Apple": ("2160", "2000")}
        for _ in range(3):
            nombre = await J("document.querySelector('#flujo h3').textContent")
            v, a = vals[nombre]
            await teclear(v)
            if nombre == "Apple": await pg.screenshot(path=SH+"11-corte-pos.png")
            await pg.click('[data-f="sig"]'); await pg.wait_for_timeout(300)
            if a:
                await teclear(a); await pg.click('[data-f="sig"]'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=SH+"12-corte-cierre.png")
        await pg.click('[data-f="guardar"]'); await pg.wait_for_timeout(300)
        await pg.click('#flujo [data-f="salir"]'); await pg.wait_for_timeout(300)
        t1 = await J("JSON.stringify(totales(S, ultimoCorte(S)))"); print("corte 1:", t1)
        # Apple: 2160 USD / 1,08 = 2000 €; total 5000+11000+2000 = 18000; aportado 5000+10000+2000 = 17000
        assert json.loads(t1)["val"] == 1800000 and json.loads(t1)["inv"] == 1700000, t1
        # --- compra de 500 € del banco al fondo
        await pg.click("#fab"); await pg.click('#hoja [data-h="mov"]'); await pg.wait_for_timeout(300)
        sp = await J("S.posiciones.find(p=>p.name=='S&P 500').id")
        await pg.select_option('#hoja [name="posId"]', sp); await pg.wait_for_timeout(300)
        await pg.fill('#hoja [name="amount"]', "500"); await hoja_btn("Apuntar"); await pg.wait_for_timeout(350)
        # --- segundo corte: cuenta 4.600, fondo 11.700, Apple 2.268 USD al 1,05, se cambia el cambio en la intro
        await pg.click("#fab"); await pg.click('#hoja [data-h="corte"]'); await pg.wait_for_timeout(400)
        await pg.fill('#flujo [name="fx_USD"]', "1,05"); await pg.click('[data-f="empezar"]'); await pg.wait_for_timeout(300)
        vals2 = {"Cuenta nómina": "4600", "S&P 500": "11700", "Apple": "2268"}
        for _ in range(3):
            nombre = await J("document.querySelector('#flujo h3').textContent")
            await teclear(vals2[nombre]); await pg.click('[data-f="sig"]'); await pg.wait_for_timeout(300)
        partes = await J("Array.from(document.querySelectorAll('.partes b')).map(b=>b.textContent)")
        print("cierre 2 (tuyo, mercado, divisa):", partes)
        await pg.screenshot(path=SH+"13-cierre2.png")
        await pg.click('[data-f="guardar"]'); await pg.wait_for_timeout(300); await pg.click('#flujo [data-f="salir"]'); await pg.wait_for_timeout(300)
        t2 = json.loads(await J("JSON.stringify(totales(S, ultimoCorte(S)))")); print("corte 2:", t2)
        assert t2["val"] == 1846000 and t2["inv"] == 1710000, t2   # 4600+11700+2160 ; 4600+10500+2000
        assert await J("totales(S, cortesOrdenados(S)[0]).val") == 1800000
        await pg.click('[data-a="tab:inicio"]'); await pg.wait_for_timeout(1400)
        await pg.screenshot(path=SH+"14-inicio.png", full_page=True)
        await pg.click('[data-a="tab:patrimonio"]'); await pg.wait_for_timeout(500)
        await pg.screenshot(path=SH+"15-patrimonio.png", full_page=True)
        # --- interruptor Hacienda: ganancias ahorro 1.200 + 160 = 1.360 → 258,40 €
        await pg.click('[data-a="hacienda"]')
        neto = await J("document.querySelector('.cielo .cifra-grande').textContent"); print("neto de Hacienda:", neto)
        await pg.click('[data-a="hacienda"]')
        # --- borrar un tipo en uso no mueve el patrimonio
        antes = await J("totales(S, ultimoCorte(S)).val")
        await pg.click('[data-a="tab:ajustes"]'); await pg.click('[data-a="lista:tipos"]')
        acc = await J("S.tipos.find(t=>t.nombre=='Acciones').id")
        await pg.click(f'#hoja [data-h="ed:{acc}"]'); await pg.click('#hoja [data-h="borrar"]'); await pg.wait_for_timeout(250)
        await hoja_btn("Borrar y pasar"); await pg.wait_for_timeout(300)
        despues = await J("totales(S, ultimoCorte(S)).val"); print("borrar tipo:", antes, "→", despues); assert antes == despues
        # --- copia CSV: descargar el ZIP y abrirlo
        await pg.click('[data-a="copia"]'); await pg.wait_for_timeout(800)
        async with pg.expect_download() as d: await hoja_btn("Descargar")
        dl = await d.value; ruta = await dl.path(); nombre_zip = dl.suggested_filename
        z = zipfile.ZipFile(ruta); print("ZIP:", nombre_zip, z.namelist())
        print(z.read("01 resumen.csv").decode("utf-8-sig"))
        print(z.read("03 cortes.csv").decode("utf-8-sig").splitlines()[0:3])
        # --- vaciar y restaurar desde el ZIP
        await pg.click('[data-a="vaciar"]'); await pg.click('#hoja [data-h="vaciar"]'); await pg.wait_for_timeout(300)
        assert await J("S.posiciones.length") == 0
        await pg.click('[data-a="tab:ajustes"]')
        async with pg.expect_file_chooser() as fc: await pg.click('[data-a="recibir"]')
        await (await fc.value).set_files(ruta); await pg.wait_for_timeout(800)
        await pg.screenshot(path=SH+"16-restaurar.png")
        await hoja_btn("Traer mis datos"); await pg.wait_for_timeout(500)
        t3 = json.loads(await J("JSON.stringify(totales(S, ultimoCorte(S)))")); print("restaurado:", t3)
        assert t3 == t2
        print("ERRORES:", errs)
        await b.close()
asyncio.run(main())
