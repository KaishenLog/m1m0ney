"""2.23 · La mesa en casos raros: 42 posiciones, una, ninguna, sin WebGL, movimiento reducido."""
import sys,asyncio,json; sys.path.insert(0,__import__("os").path.dirname(__import__("os").path.abspath(__file__)))
from base_ui import *
GL=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]
r=Res()
SOL="""(()=>{const e=[...document.querySelectorAll('.ms-e')].filter(x=>x.innerText.trim()&&x.style.opacity!=='0').map(x=>x.getBoundingClientRect());let n=0;for(let i=0;i<e.length;i++)for(let j=i+1;j<e.length;j++)if(e[i].left<e[j].right-2&&e[j].left<e[i].right-2&&e[i].top<e[j].bottom-3&&e[j].top<e[i].bottom-3)n++;return n})()"""
async def caso(p,n,d,args=GL,ctx={},W=390,H=844,antes=None):
    b=await p.chromium.launch(args=args); c,pg,e=await abrir(b,d,w=W,h=H,precio={"v":76.0},**ctx); J=pg.evaluate
    if antes: await J(antes)
    await J("abrirMesa();0"); await pg.clock.run_for(1800); await pg.wait_for_timeout(300); await pg.screenshot(path="/tmp/x-%s.png"%n); return b,pg,e,J
async def main():
    async with async_playwright() as p:
        d=con_yahoo(datos()); base0=[x for x in d["posiciones"] if x["id"]=="p-sp"][0]
        for i in range(32):
            q=json.loads(json.dumps(base0)); q.update(id="p-x%d"%i,name="Fondo de prueba número %d"%i); d["posiciones"].append(q)
            for c in d["cortes"][-3:]: c["v"]["p-x%d"%i]={"val":50000+i*9000,"inv":40000,"nat":50000+i*9000}
        b,pg,e,J=await caso(p,"40",d); v=await J("[_mesa.P.length,_mesa.total(),totales(S,estadoAlDia(S)).val]"); r.ok("42 posiciones: 22 piezas y el total exacto",v[0]==22 and v[1]==v[2],v); r.ok("42 posiciones: nombres sin pisarse",await J(SOL)<=1,await J(SOL)); r.ok("sin errores",e==[],e); await b.close()
        d=datos(); d["posiciones"]=[x for x in d["posiciones"] if x["id"]=="p-nom"]; d["movimientos"]=[]; d["objetivos"]=[]
        for c in d["cortes"]: c["v"]={k:v for k,v in c["v"].items() if k=="p-nom"}
        b,pg,e,J=await caso(p,"1",d); r.ok("una sola posición",await J("_mesa.P.length")==1 and e==[],e)
        for z in ("nomina","sacar","futuro"): await J("document.querySelector('#ms-esc [data-e=%s]').click();0"%z); await pg.clock.run_for(700)
        r.ok("una posición: las cuatro escenas sin errores",e==[],e); await J("_mesa.salir();0"); await pg.clock.run_for(500); r.ok("se cierra",not await J("!!document.querySelector('#mesaapp')")); await b.close()
        b,pg,e,J=await caso(p,"0",datos(),antes="S.cortes=[];0"); r.ok("sin fotos: avisa y no abre",not await J("!!document.querySelector('#mesaapp')") and e==[],e); await b.close()
        b,pg,e,J=await caso(p,"incog",datos(),antes="INCOG.on=true;0"); r.ok("con las cifras ocultas no abre",not await J("!!document.querySelector('#mesaapp')")); await b.close()
        b,pg,e,J=await caso(p,"plano",datos(),args=["--disable-gpu","--disable-3d-apis"]); await pg.wait_for_timeout(300); n=await J("(()=>{const c=document.querySelector('#ms-cv'),g=c.getContext('2d');if(!g)return -1;const d=g.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=40)if(d[i])n++;return n})()"); r.ok("sin tarjeta gráfica también se dibuja",n>300 and e==[],[n,e]); await b.close()
        b,pg,e,J=await caso(p,"quieto",datos(reducirMovimiento=True)); await J("document.querySelector('#ms-formas [data-f=anillo]').click();0"); await pg.clock.run_for(100); r.ok("con movimiento reducido, al instante",e==[],e); await b.close()
        x=datos(); x["posiciones"][0]["name"]="<img src=x onerror=window.MAL=1>"; b,pg,e,J=await caso(p,"xss",x); 
        for z in ("nomina","sacar","mesa"): await J("document.querySelector('#ms-esc [data-e=%s]').click();0"%z); await pg.clock.run_for(600)
        for l in ("sitio","moneda"): await J("document.querySelector('[data-l=%s]').click();0"%l); await pg.clock.run_for(300)
        r.ok("un nombre con código no se ejecuta",not await J("!!window.MAL")); await b.close(); r.fin()
asyncio.run(main())
