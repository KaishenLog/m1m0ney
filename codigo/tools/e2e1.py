import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, locale="es-ES", timezone_id="Europe/Madrid", has_touch=True)
        pg = await ctx.new_page()
        errs=[]
        pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
        pg.on("pageerror", lambda e: errs.append("PAGEERROR "+str(e)))
        await pg.goto("http://localhost:8765/index.html")
        await pg.wait_for_timeout(1600)
        await pg.screenshot(path="/home/claude/m2/shots/01-bienvenida.png")
        await pg.click("text=Empezar de cero")
        await pg.fill('#flujo [name="prov"]', "Mi banco"); await pg.click('[data-f="addProv"]')
        await pg.click('[data-f="sugProv:Bróker"]')
        await pg.screenshot(path="/home/claude/m2/shots/02-proveedores.png")
        await pg.click('[data-f="sig"]')
        await pg.screenshot(path="/home/claude/m2/shots/03-tipos.png")
        await pg.click('[data-f="fin"]')
        await pg.wait_for_timeout(400)
        await pg.screenshot(path="/home/claude/m2/shots/04-inicio-vacio.png")
        st = await pg.evaluate("JSON.stringify({p:S.proveedores.map(x=>x.nombre),t:S.tipos.map(x=>x.nombre),f:S.familias.map(x=>x.nombre),fu:S.fuentes.length})")
        print(st)
        print("ERRORES:", errs)
        await b.close()
asyncio.run(main())
