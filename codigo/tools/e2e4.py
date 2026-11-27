import asyncio
from playwright.async_api import async_playwright
SH="/home/claude/m2/shots/"; BASE="http://localhost:8766/m1m0ney/v2/index.html"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, locale="es-ES", timezone_id="Europe/Madrid", color_scheme="dark")
        pg = await ctx.new_page(); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE); await pg.wait_for_timeout(1500)
        await pg.click('[data-f="cero"]'); await pg.click('[data-f="sig"]'); await pg.click('[data-f="fin"]'); await pg.wait_for_timeout(300)
        await pg.evaluate("S.settings.tema='oscuro'; guardar(); pintar()")
        # posición y corte rápidos por código para tener datos
        await pg.evaluate("""(() => { const t=S.tipos.find(x=>x.nombre=='Fondos indexados'), c=S.tipos.find(x=>x.parado);
          S.posiciones.push({id:'a',name:'Indexado',tipoId:t.id,currency:'EUR',active:true,fotos:[]},{id:'b',name:'Cuenta',tipoId:c.id,currency:'EUR',active:true,fotos:[]});
          S.cortes.push(construirCorte(S,'2026-10-01',{a:{nat:500000,inv:450000},b:{nat:200000}}));
          S.cortes.push(construirCorte(S,'2026-11-01',{a:{nat:530000},b:{nat:210000}}));
          S.ingresos.push({id:'i',date:'2026-11-01',sourceId:S.fuentes[0].id,net:200000,currency:'EUR'}); guardar(); pintar(); })()""")
        pasos = [("tab:patrimonio",None),("sub:posiciones",None),("sub:movimientos",None),("sub:ingresos",None),("sub:analisis",None),("tab:objetivos",None),("tab:imagine",None),("tab:ajustes",None)]
        for a,_ in pasos:
            await pg.click(f'[data-a="{a}"]'); await pg.wait_for_timeout(250)
        await pg.screenshot(path=SH+"30-ajustes-oscuro.png", full_page=True)
        for a in ["lista:familias","lista:tipos","lista:proveedores","lista:fuentes","plantillas","monedas","perfiles","parametros","tema"]:
            await pg.click('[data-a="tab:ajustes"]'); await pg.wait_for_timeout(150)
            await pg.click(f'[data-a="{a}"]'); await pg.wait_for_timeout(350)
            if a == "perfiles":
                await pg.click('#hoja [data-h="ed:fp-es"]'); await pg.wait_for_timeout(300)
                await pg.screenshot(path=SH+"31-perfil.png")
                await pg.click('#hoja [data-h="__volver"]'); await pg.wait_for_timeout(200)
                await pg.click('#hoja [data-h="duplicar"]'); await pg.wait_for_timeout(300)
                await pg.fill('#hoja [name="pais"]', "Australia"); await pg.click('#hoja button[type="submit"]'); await pg.wait_for_timeout(300)
            await pg.click('#hoja [data-h="__cerrar"]'); await pg.wait_for_timeout(280)
        print("perfiles:", await pg.evaluate("S.perfiles.map(p=>p.pais+' desde '+p.vigenteDesde).join(' | ')"))
        await pg.click('[data-a="tab:patrimonio"]'); await pg.click('[data-a="sub:movimientos"]'); await pg.wait_for_timeout(200)
        for k in ["in","out","buy","sell","move"]:
            await pg.click(f'[data-a="mov:{k}"]'); await pg.wait_for_timeout(300)
            if k == "sell":
                await pg.select_option('#hoja [name="posId"]', "a"); await pg.wait_for_timeout(300)
                await pg.fill('#hoja [name="amount"]', "530"); await pg.wait_for_timeout(200)
                print("ganancia propuesta al vender 530 de 5.300 (aportado 4.500):", await pg.input_value('#hoja [name="gain"]'))
                await pg.screenshot(path=SH+"32-venta.png")
            await pg.click('#hoja [data-h="__cerrar"]'); await pg.wait_for_timeout(280)
        await pg.click('[data-a="tab:inicio"]'); await pg.wait_for_timeout(1400)
        await pg.screenshot(path=SH+"33-inicio-oscuro.png")
        await pg.click("#fab"); await pg.wait_for_timeout(350); await pg.screenshot(path=SH+"34-menu.png")
        print("ERRORES:", errs)
        await b.close()
asyncio.run(main())
