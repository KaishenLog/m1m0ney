"""2.27 · Repintar solo lo que cambia, cálculos de una ronda y módulos al abrir. Siempre contra el repintado completo."""
import sys,asyncio,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import base_ui; from base_ui import *
if os.environ.get("PUERTO"): base_ui.URL=URL.replace("8765",os.environ["PUERTO"])
IR=["irA('inicio')","irA('patrimonio')","irA('patrimonio','resumen')","irA('patrimonio','posiciones')","irA('patrimonio','movimientos')","ui.lab='reparto';irA('patrimonio','analisis')","ui.lab='rendimiento';irA('patrimonio','analisis')","ui.lab='calculadora';irA('patrimonio','analisis')","ui.lab='hacienda';irA('patrimonio','analisis')","irA('objetivos')","ACC.subObj('dinero')","ACC.subObj('vida')","ACC.subObj('tablero')","ACC.subObj('cielo')","irA('imagine')","ACC.subIm('ideas')","irA('ajustes')","ACC.aj('tu')","ACC.aj('dinero')","ACC.aj('copias')"]
CAMBIOS=["pintar()","ui.hacienda=!ui.hacienda;pintar()","S.settings.nombre='Otra';guardar();pintar()","S.posiciones.find(p=>p.id==='p-msci').name='Otro nombre';guardar();pintar()","(()=>{const c=S.posiciones.find(p=>esParado(S,p)&&p.active);S.movimientos.push({id:uid('m'),date:hoyISO(),createdAt:new Date().toISOString(),kind:'in',amount:12345,posId:c.id,counterId:null,currency:'EUR'});guardar();pintar()})()","ui.agrupar='tipo';pintar()","S.movimientos.pop();S.settings.nombre='Joan';S.posiciones.find(p=>p.id==='p-msci').name='MSCI World';ui.hacienda=false;ui.agrupar='familia';guardar();pintar()"]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); R=Res(); ok=R.ok
        c,pg,e=await abrir(b,con_yahoo(datos(gastoMensual=185000)),precio={"v":76.0}); J=pg.evaluate
        ok("98 · al arrancar, los módulos esperan",await J("['mod-graficos','mod-mesa','mod-patio'].map(i=>document.getElementById(i).textContent.length>1000)")==[True]*3)
        await J("""window.FI=()=>['cielo','vista'].map(i=>document.getElementById(i).innerHTML.replace(/ data-ar="\\d+"/g,'').replace(/ traza-linea" pathLength="1/g,'').replace(/"><\\/path><path class="lin-vale" d="M[\\d.]+ [\\d.]+/g,'').replace(/ llega/g,'').replace(/ espera"/g,'"').replace(/ inert=""/g,'').replace(/<div class="lqt-puntos">.*?<\\/div>/g,'').replace(/ src="blob:[^"]*"/g,'').replace(/ class="on"/g,'')).join('|');window.Q=[0,0];const o=ponerHTML;ponerHTML=function(a,h,m){const q=o(a,h,m);if(m){Q[0]+=q;Q[1]+=a.childElementCount}return q};0""")
        mal=[];n=0
        for v in IR:
            await J(v); await pg.clock.run_for(2600); await pg.wait_for_timeout(120)
            for x in CAMBIOS:
                r=await J("""x=>{(0,eval)(x);const a=FI();pintar.sitio=null;pintar();const b=FI();if(a===b)return null;let i=0;while(a[i]===b[i])i++;return[a.slice(Math.max(0,i-80),i+120),b.slice(Math.max(0,i-80),i+120)]}""",x); n+=1
                if r: mal.append((v,x[:40],r))
                await pg.clock.run_for(150)
        ok("99 · repintar por partes deja lo mismo que repintar entero (%d casos)"%n,not mal,[(m[0],m[1],m[2][0][:330],m[2][1][:330]) for m in mal[:3]]); q=await J("Q"); ok("y aprovecha bloques",q[0]>q[1]*.35,q)
        mal=await J("""(()=>{const m=[];for(const f of [()=>totales(S,estadoAlDia(S)),()=>impuestoLatente(S,estadoAlDia(S)).total,()=>tirAnual(S),()=>agrupar(S,estadoAlDia(S),'familia').map(g=>[g.val,g.inv]),()=>S.objetivos.map(o=>progresoObjetivo(S,o)),()=>loProximo(S),()=>rentaAnios(S).map(x=>[x.anio,x.gana,x.pct]),()=>S.cortes.length&&cortesOrdenados(S).map(c=>c.id)]){const l=x=>JSON.stringify(x,(k,v)=>k==='createdAt'?0:v),a=l(f()),b=enRonda(()=>l([f(),f(),f()]));if(b!=='['+[a,a,a]+']')m.push(f.toString())}return m})()"""); ok("los cálculos de una ronda dan lo mismo que sueltos",mal==[],mal)
        ok("y la ronda se corta al guardar",await J("enRonda(()=>{const a=totales(S,estadoAlDia(S)).inv,c=S.posiciones.find(p=>esParado(S,p)&&p.active);S.movimientos.push({id:'zz',date:hoyISO(),createdAt:new Date().toISOString(),kind:'in',amount:5000,posId:c.id,counterId:null,currency:'EUR'});guardar();const b=totales(S,estadoAlDia(S)).inv;S.movimientos.pop();guardar();return b-a})")==5000)
        # Un campo a medio escribir o un carrusel movido no se reaprovechan
        await J("ui.lab='reparto';irA('patrimonio','analisis')"); await pg.clock.run_for(700); await J("document.querySelector('[data-lab=margen]').value='777';pintar()"); ok("lo que está a medio escribir vuelve a su valor",await J("document.querySelector('[data-lab=margen]').value")=="5")
        for n,x,y in (("gráficos","irA('patrimonio');hudAbrirDesde('total',document.body)","!!HUD&&!!document.querySelector('.hud svg')"),("comparar","cerrarHud(true);abrirComparar({modo:'peso'})","!!(HUD&&HUD.cmp)"),("mesa","cerrarHud(true);abrirMesa()","!!_mesa"),("campo","_mesa.salir();ACC.campo()","!!document.querySelector('#patio canvas')")):
            await J(x); await pg.clock.run_for(1500); await pg.wait_for_timeout(200); ok("98 · se abre: "+n,await J(y))
        ok("sin errores",not e,e); R.fin(); await b.close()
asyncio.run(main())
