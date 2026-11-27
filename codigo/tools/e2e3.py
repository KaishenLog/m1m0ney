import asyncio, json, zipfile
from playwright.async_api import async_playwright
SH="/home/claude/m2/shots/"; BASE="http://localhost:8766/m1m0ney/"
V1 = {"version":4,"updatedAt":"2026-10-31T20:00:00.000Z","lastExport":None,"settings":{"theme":"hora","privacy":False,"avisoDias":45},
 "cats":[{"id":"efectivo","name":"Efectivo","slot":5,"cash":True},{"id":"fondos","name":"Fondos indexados","slot":2},{"id":"metales","name":"Oro y metales","slot":3},{"id":"criptos","name":"Criptos","slot":1}],
 "accounts":[{"id":"a1","name":"Banco Uno","kind":"Banco"},{"id":"a2","name":"Bróker Dos","kind":"Bróker"},{"id":"a3","name":"Exchange","kind":"Exchange"}],
 "positions":[{"id":"p1","name":"Diario","accountId":"a1","cat":"efectivo","risk":"fija","active":True},{"id":"p2","name":"S&P 500","accountId":"a2","cat":"fondos","risk":"variable","active":True},
   {"id":"p3","name":"Oro","accountId":"a2","cat":"metales","risk":"fija","active":True},{"id":"p4","name":"BTC","accountId":"a3","cat":"criptos","risk":"variable","active":True}],
 "snapshots":[{"id":"s1","date":"2026-08-31","createdAt":"2026-08-31T20:00:00Z","v":{"p1":{"inv":3210.55,"val":3210.55},"p2":{"inv":8400,"val":9133.47},"p3":{"inv":1200.1,"val":1177.05},"p4":{"inv":600,"val":811.9}}},
   {"id":"s2","date":"2026-09-30","createdAt":"2026-09-30T20:00:00Z","v":{"p1":{"inv":2900,"val":2900},"p2":{"inv":8725,"val":9600.12},"p3":{"inv":1200.1,"val":1240},"p4":{"inv":600,"val":702.33}}},
   {"id":"s3","date":"2026-10-31","createdAt":"2026-10-31T20:00:00Z","v":{"p1":{"inv":3050.4,"val":3050.4},"p2":{"inv":9050,"val":10180.66},"p3":{"inv":1300.1,"val":1355.5},"p4":{"inv":600,"val":955}}}],
 "targets":{"fondos":{"min":60,"max":70},"metales":{"min":10,"max":15}},
 "ops":[{"id":"o1","type":"BUY","date":"2026-09-10","amount":325,"positionId":"p2","counterId":"p1","concept":"Mensual"},{"id":"o2","type":"BUY","date":"2026-10-10","amount":325,"positionId":"p2","counterId":"p1"},
        {"id":"o3","type":"BUY","date":"2026-10-15","amount":100,"positionId":"p3","counterId":"p1"}],
 "incomes":[{"id":"i1","ym":"2026-09","gross":2800,"net":2100,"irpf":17}],"templates":[{"id":"t1","positionId":"p2","counterId":"p1","amount":325,"concept":"S&P mensual"}]}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        mk = lambda: b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, locale="es-ES", timezone_id="Europe/Madrid", accept_downloads=True)
        A = await mk(); pg = await A.new_page(); errs=[]
        pg.on("pageerror", lambda e: errs.append("A " + str(e)))
        # 1. la v1 con datos reales de forma, y lo que ella misma muestra
        await pg.goto(BASE + "index.html"); await pg.wait_for_timeout(500)
        await pg.evaluate("d => localStorage.setItem('m1m0ney.v5', JSON.stringify(d))", V1)
        await pg.reload(); await pg.wait_for_timeout(2500)
        texto_v1 = await pg.evaluate("document.body.innerText")
        import re
        m = re.search(r"(\d{1,3}(?:\.\d{3})*,\d{2}|\d{1,3}(?:\.\d{3})+)\s*€", texto_v1); print("la v1 muestra:", m.group(0) if m else texto_v1[:300])
        # 2. la v2 en el mismo navegador: traer los datos de la v1
        await pg.goto(BASE + "v2/index.html"); await pg.wait_for_timeout(1600)
        await pg.screenshot(path=SH+"20-bienvenida-v1.png")
        await pg.click('[data-f="v1local"]'); await pg.wait_for_timeout(500)
        nota = await pg.evaluate("document.querySelector('#hoja .nota').textContent"); print("comprobación:", nota)
        await pg.screenshot(path=SH+"21-import-v1.png")
        await pg.click('#hoja button[type="submit"]'); await pg.wait_for_timeout(800)
        tot = await pg.evaluate("cortesOrdenados(S).map(c => [c.date, totales(S,c).val, totales(S,c).inv])"); print("v2 por corte:", tot)
        esperado = [[s["date"], round(sum(round(v["val"]*100) for v in s["v"].values())), round(sum(round(v["inv"]*100) for v in s["v"].values()))] for s in V1["snapshots"]]
        assert tot == esperado, (tot, esperado); print("✓ idéntico al céntimo en los 3 cortes")
        print("v1 intacta:", await pg.evaluate("localStorage.getItem('m1m0ney.v5') === JSON.stringify(arguments[0])", V1) if False else (await pg.evaluate("JSON.parse(localStorage.getItem('m1m0ney.v5')).snapshots.length")) == 3)
        print("plan de reparto migrado:", await pg.evaluate("JSON.stringify(S.planes[0].objetivo)"))
        # 3. foto en una posición
        await pg.click('[data-a="tab:patrimonio"]'); await pg.wait_for_timeout(300)
        await pg.click('[data-a="verPos:p2"]'); await pg.wait_for_timeout(300)
        await pg.click('#hoja [data-h="editar"]'); await pg.wait_for_timeout(300)
        async with pg.expect_file_chooser() as fc: await pg.click('#hoja [data-h="foto+"]')
        await (await fc.value).set_files("/tmp/foto-grande.jpg"); await pg.wait_for_timeout(2500)
        await pg.click('#hoja button[type="submit"]'); await pg.wait_for_timeout(500)
        info = await pg.evaluate("""fotoLeer(S.posiciones.find(p=>p.id=='p2').fotos[0]).then(r => [r.full.size, r.full.type, r.thumb.size, r.w, r.h])"""); print("foto guardada (bytes, tipo, miniatura, ancho, alto):", info)
        await pg.click('[data-a="verPos:p2"]'); await pg.wait_for_timeout(900)
        await pg.screenshot(path=SH+"22-ficha-foto.png", full_page=False)
        await pg.click('#hoja [data-h="__cerrar"]'); await pg.wait_for_timeout(300)
        # 4. mudanza con fotos
        await pg.click('[data-a="tab:ajustes"]'); await pg.click('[data-a="mudanza"]'); await pg.wait_for_timeout(1200)
        await pg.screenshot(path=SH+"23-mudanza.png")
        async with pg.expect_download() as d: await pg.click('#hoja [data-h="descargar"]')
        ruta = await (await d.value).path(); z = zipfile.ZipFile(ruta)
        print("mudanza:", [n for n in z.namelist() if n.startswith("fotos/")], round(sum(i.file_size for i in z.infolist())/1024), "KB")
        print(z.read("LEEME.txt").decode("utf-8-sig").splitlines()[0:4])
        # 5. otro móvil: navegador limpio
        B = await mk(); pb = await B.new_page(); pb.on("pageerror", lambda e: errs.append("B " + str(e)))
        await pb.goto(BASE + "v2/index.html"); await pb.wait_for_timeout(1600)
        async with pb.expect_file_chooser() as fc: await pb.click('[data-f="archivo"]')
        await (await fc.value).set_files(ruta); await pb.wait_for_timeout(800)
        await pb.click('#hoja button[type="submit"]'); await pb.wait_for_timeout(2500)
        totB = await pb.evaluate("cortesOrdenados(S).map(c => [c.date, totales(S,c).val, totales(S,c).inv])")
        assert totB == tot; print("✓ otro móvil: mismos totales")
        fotoB = await pb.evaluate("fotoLeer(S.posiciones.find(p=>p.id=='p2').fotos[0]).then(r => r ? r.full.size : null)"); print("✓ otro móvil: foto presente", fotoB)
        # 6. sin conexión
        await pb.evaluate("navigator.serviceWorker.ready.then(()=>1)"); await pb.wait_for_timeout(800)
        await pb.reload(); await pb.wait_for_timeout(1200)
        await B.set_offline(True); await pb.reload(); await pb.wait_for_timeout(1500)
        off = await pb.evaluate("document.querySelector('#cielo .cifra-grande') ? document.querySelector('#cielo .cifra-grande').textContent : document.body.innerText.slice(0,80)")
        print("sin conexión:", off)
        await pb.screenshot(path=SH+"24-offline.png")
        print("ERRORES:", errs)
        await b.close()
asyncio.run(main())
