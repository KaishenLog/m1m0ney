"""2.28.1 · Planes de pensiones por su código de la DGS. Uso: test-2281.py [ancho alto]"""
import sys,asyncio,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from base_ui import *
W=int(sys.argv[1]) if len(sys.argv)>1 else 390; H=int(sys.argv[2]) if len(sys.argv)>2 else 844; SH=os.environ.get("CAPTURAS")
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); R=Res(); ok=R.ok; c,pg,e=await abrir(b,con_yahoo(datos(gastoMensual=185000)),w=W,h=H,precio={"v":76.0}); J=pg.evaluate; ped=[]
        PLAN={"p":27.640193,"m":"EUR","f":"2026-12-24","n":"INDEXA MAS RENTABILIDAD ACCIONES","x":"QueFondos"}
        async def ruta(r,q):
            u=q.url; ped.append(u); cab={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"X-Clave"}; o={"ok":True}
            if "/buscar" in u: o["resultados"]=[dict(PLAN,s="N5138",t="plan de pensiones")] if u.endswith("N5138") else []
            elif "/precios" in u: o["precios"]={"N5138":PLAN} if "N5138" in u else {}
            await r.fulfill(status=200,headers=cab,body=json.dumps(o))
        await c.unroute("**/*.workers.dev/**"); await c.route("**/*.workers.dev/**",ruta)
        async def esp(ms): await pg.clock.run_for(ms); await pg.wait_for_timeout(120)
        async def foto(n):
            if SH: await pg.screenshot(path="%s/%s.png"%(SH,n))
        ok("el código se entiende escrito de varias formas",await J("['N5138','n5138',' N-5138','DGS N5138','n 5138','DGS: N5138','IWDA.AS','IE00B03HCZ61','7203'].map(codigoMercado)")==["N5138"]*6+["IWDA.AS","IE00B03HCZ61","7203"])
        v0=await J("totales(S,estadoAlDia(S)).val"); pp=await J("(()=>{const e=estadoAlDia(S).v['p-pp'];return[e.val,e.inv,e.units]})()"); print("plan antes",pp)
        async def busca(q):
            await J("q=>{const i=document.querySelector('#hoja [name=q]');i.value=q;document.querySelector('#hoja form').requestSubmit()}",q); await esp(400); return await J("document.querySelector('#mercadoRes').innerText")
        await J("window._d=clone(porId(S.posiciones,'p-pp'));hojaBuscarMercado(_d,()=>{})"); await esp(500)
        r=await busca("F1234"); ok("con el código del fondo (F…), explica cuál necesita","el de tu plan" in r,r); r=await busca("N9999"); ok("si no existe, lo dice","ningún plan" in r,r); r=await busca("5138"); ok("sin la N, lo avisa","N5138" in r,r)
        r=await busca("n-5138"); ok("encuentra el plan con su valor","INDEXA" in r and "27,64" in r and "¿Es este tu plan?".lower() in r.lower(),r); ok("solo viaja el código",ped[-1].endswith("/buscar?q=N5138"),ped[-1]); await foto("a")
        await J("document.querySelector('#hoja [data-h=\"elegir:0\"]').click()"); await esp(200); ok("queda vinculado",await J("_d.mercado")=={"s":"N5138","n":"INDEXA MAS RENTABILIDAD ACCIONES","m":"EUR","x":"QueFondos"},await J("_d.mercado"))
        await J("cerrarHoja();cambiar(()=>{const q=porId(S.posiciones,'p-pp');q.mercado=_d.mercado;ultimoCorte(S).v['p-pp'].units=500})"); await esp(500); await J("refrescarPreciosVivos(true)"); await esp(400)
        r=await J("[estadoAlDia(S).v['p-pp'].val,cuentaInfo(S,porId(S.posiciones,'p-pp')),estadoAlDia(S).v['p-pp'].inv]"); ok("vale participaciones × precio, al céntimo",r[0]==round(500*2764.0193),r); ok("y dice que viene de QueFondos","QueFondos" in r[1]["texto"] and "Yahoo" not in r[1]["texto"],r[1]); ok("lo aportado no se mueve",r[2]==pp[1],[r[2],pp[1]])
        ok("solo cambia el plan",await J("totales(S,estadoAlDia(S)).val")-v0==r[0]-pp[0])
        await J("hojaVerPos('p-pp')"); await esp(500); t=await J("document.querySelector('#hoja').innerText"); ok("la ficha nombra la fuente","QueFondos" in t); await foto("b"); await J("hojaPosicion(porId(S.posiciones,'p-pp'))"); await esp(500); q=await J("(()=>{const s=document.querySelector('#hoja [name=cuenta]');return s?[...s.closest('.campo').querySelectorAll('option,button,label')].map(o=>o.textContent.trim()).join('|'):document.querySelector('#hoja form').textContent})()"); ok("en Editar, «QueFondos / A mano»","QueFondos" in q and "A mano" in q,q[:200]); await J("cerrarHoja()"); await esp(400)
        ok("la copia lo conserva",await J("(()=>{const r=desdeZip;return sanear(clone(S)).posiciones.find(p=>p.id==='p-pp').mercado.s})()")=="N5138"); await J("irA('patrimonio');ACC.pagina('posiciones')"); await esp(500); ok("la lista lo enseña","QueFondos · 24 dic" in await J("(()=>{S.movimientos=S.movimientos.filter(m=>m.posId!=='p-pp'&&m.counterId!=='p-pp');pintar();return document.querySelector('#vista').innerText})()")); await foto("c"); ok("sin errores",not e,e); await b.close(); R.fin()
asyncio.run(main())
