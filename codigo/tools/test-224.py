"""2.24 · Gráficos de sectores que se desmontan y mesa por familias. Uso: test-224.py [ancho alto [texto]]"""
import sys,asyncio,time,math; sys.path.insert(0,__import__("os").path.dirname(__import__("os").path.abspath(__file__)))
from base_ui import *
W=int(sys.argv[1]) if len(sys.argv)>1 else 390; H=int(sys.argv[2]) if len(sys.argv)>2 else 844; EX=sys.argv[3] if len(sys.argv)>3 else ""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); c,pg,e=await abrir(b,con_yahoo(datos(gastoMensual=185000,**({"texto":"enorme"} if "texto" in EX else {}))),w=W,h=H,precio={"v":76.0}); J=pg.evaluate; cdp=await c.new_cdp_session(pg); T=[time.time()]; r=Res(); ok=r.ok
        async def esp(ms): await pg.clock.run_for(ms); await pg.wait_for_timeout(100)
        async def t(k,P): T[0]+=.012; await cdp.send('Input.dispatchTouchEvent',{'type':k,'timestamp':T[0],'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(P)]})
        async def toca(P,n=1):
            T[0]=max(T[0],time.time())
            for _ in range(n): await t('touchStart',[P]); await t('touchEnd',[])
            await esp(1300)
        async def arr(a,z,n=10):
            T[0]=max(T[0],time.time()); await t('touchStart',[a])
            for i in range(1,n+1): await t('touchMove',[(a[0]+(z[0]-a[0])*i/n,a[1]+(z[1]-a[1])*i/n)]); await pg.clock.run_for(30); T[0]+=.03
            T[0]+=.3; await t('touchEnd',[]); await esp(1300)
        s0=await J("JSON.stringify([S.posiciones,S.cortes,S.movimientos])"); v0=await J("totales(S,estadoAlDia(S)).val")
        await J("irA('patrimonio');ACC_EXTRA.pagina('resumen');0"); await esp(1200)
        sector=lambda f,q=.84:J("([f,q])=>{const a=document.querySelector('.anillo.toca');a.scrollIntoView({block:'center'});const r=a.getBoundingClientRect(),g=f*Math.PI*2-Math.PI/2;return[r.left+r.width/2*(1+Math.cos(g)*q),r.top+r.height/2*(1+Math.sin(g)*q)]}",[f,q])
        ley=lambda:J("[...document.querySelectorAll('.rep-vivo .ley-fila.abierta')].map(x=>x.innerText.split('\\n')[0])")
        P=await J("agrupar(S,estadoAlDia(S),'familia').map(g=>[g.grupo.nombre,g.peso,g.val,g.n])"); ac=0; mal=[]
        for n,w,_,_ in P:
            q=await sector((ac+w/2)/100); await esp(500); await pg.mouse.click(*q); await esp(500); l=await ley()
            if l!=[n]: mal.append([n,l])
            ac+=w
        ok("tocar cada sector abre el suyo",not mal,mal)
        q=await sector(.25,.1); await pg.mouse.click(*q); await esp(500); ok("tocar el centro lo monta",await ley()==[])
        for d in ["familia","tipo","proveedor","moneda","riesgo"]:
            await J("d=>{ui.agrupar=d;ui.desm={};pintar()}",d); await esp(600); q=await sector(.4); await pg.mouse.dblclick(*q); await esp(1000)
            q=await J("(d=>{const r=_repartos['r-'+d],w=document.documentElement.scrollWidth;return[r.items.every(g=>Math.abs(g.hijos.reduce((a,h)=>a+h.val,0)-g.val)<1),r.items.reduce((a,g)=>a+g.val,0),document.querySelectorAll('.ley-fila.abierta').length===r.items.length,w<=innerWidth,[...document.querySelectorAll('.rep-vivo button')].filter(b=>{const z=b.getBoundingClientRect();return z.height<43||z.right>innerWidth+1}).length]})('%s')"%d)
            ok("por "+d+": todo desmontado, cuadra y cabe",q[0] and abs(q[1]-v0)<1 and q[2] and q[3] and q[4]==0,q)
        n=await J("(()=>{const l=ARENA.lienzo(),n=l.N.aro,g={};for(let i=0;i<n.n;i++){g[n.a[i*12+10]]=(g[n.a[i*12+10]]||0)+1}return[n.pos[2],Object.keys(g).length,n.n]})()"); ok("la arena está formada en el aro grande",n[0]>60 and n[1]==len(await J("_repartos['r-riesgo'].items")),n)
        await J("alternarIncognito();0"); await esp(900); q=await J("[...new Set(Array.from({length:ARENA.lienzo().N.aro.n},(_,i)=>ARENA.lienzo().N.aro.a[i*12+8]))].length"); tx=await J("document.querySelector('.rep-vivo').innerText"); ok("con las cifras ocultas no se escapa nada",q==4 and not __import__('re').search(r"\d[\d.]*,?\d* €",tx),[q,tx[:200]]); await J("alternarIncognito();0"); await esp(600)
        await J("ui.agrupar='familia';ui.desm={};pintar();0"); await esp(500); await J("(()=>{const b=document.querySelector('[data-des]');b.focus();b.click()})()"); await esp(300); ok("el foco se queda en la fila",await J("document.activeElement.dataset.des&&document.activeElement.getAttribute('aria-expanded')==='true'"))
        await J("document.querySelector('.ley-ver').click();0"); await esp(900); ok("«Ver a fondo» abre la familia",await J("!document.querySelector('#hoja').hidden&&/Reparto por posici/i.test(document.querySelector('#hoja').innerText)")); await J("document.querySelector('#hoja [data-des]').click();0"); await esp(900); tx=await J("document.querySelector('#hoja .rep-vivo').innerText"); q=await J("(()=>{const x=Object.keys(_repartos).filter(k=>k.startsWith('g-')).map(k=>_repartos[k].items[0])[0];return[x.val,x.hijos.reduce((a,h)=>a+h.val,0)]})()"); ok("una posición se desmonta en tuyo y mercado",("Aportado" in tx and "Del mercado" in tx or "Queda de lo aportado" in tx or "parado" in tx) and q[0]==q[1],[q,tx[:120]])
        await J("cerrarHoja();0"); await esp(600)
        # La mesa
        q=await sector(.3); await pg.mouse.dblclick(*q); await esp(700); a1=await J("ui.desm['r-familia']||null"); q=await sector(.3); await esp(500); await pg.mouse.dblclick(*q); await esp(700); ok("doble toque: desmonta todo o lo monta",[a1,await J("ui.desm['r-familia']||null")] in ([None,"*"],["*",None]),a1); ok("la pista desaparece al aprenderlo",await J("ui.desm={};pintar();!document.querySelector('.rep-pista')")); ok("pocos botones: solo «Abrir la mesa» y «Ver en el tiempo»",await J("document.querySelectorAll('.rep-vivo button:not([data-des])').length")==2)
        q=await sector(.2); T[0]=max(T[0],time.time()); await t('touchStart',[q]); await esp(700); await t('touchEnd',[]); await esp(1900); ok("mantener pulsado abre la mesa",await J("!!document.querySelector('#mesaapp')"))
        vac=lambda:J("(()=>{const r=document.querySelector('#ms-mesa').getBoundingClientRect(),m=_mesa;let b=[0,0,-1];for(let x=12;x<r.width-12;x+=10)for(let y=12;y<r.height-12;y+=10){let d=1e9;m.G.forEach(g=>{const v=g.reduce((a,k)=>a+m.val(k),0);if(v)d=Math.min(d,Math.hypot(m.C[g[0]].x-x,m.C[g[0]].y-y)-Math.max(24,m.radio(v)))});if(d>b[2])b=[x,y,d]}return[r.left+b[0],r.top+b[1]]})()")
        ok("la mesa no gana botones",await J("document.querySelectorAll('#ms-pan .ms-f button').length")==5); await toca(await vac(),2)
        N=lambda:J("_mesa.G.filter(g=>g.some(_mesa.val)).map(_mesa.nomG).sort()"); fam=sorted(x[0] for x in P)
        ok("Agrupar: una pieza por familia, con su nombre",await N()==fam,await N()); ok("y valen lo que tu reparto",await J("P=>P.every(p=>{const g=_mesa.G.find(g=>_mesa.nomG(g)===p[0]);return Math.abs(g.reduce((a,k)=>a+_mesa.val(k),0)-p[2])<1})",P) and await J("_mesa.total()")==v0)
        sol=lambda:J("(()=>{const e=[...document.querySelectorAll('.ms-e')].filter(x=>x.innerText.trim()&&x.style.opacity!=='0').map(x=>x.getBoundingClientRect()),m=document.querySelector('#ms-mesa').getBoundingClientRect();let n=0;for(let i=0;i<e.length;i++)for(let j=i+1;j<e.length;j++)if(e[i].left<e[j].right-3&&e[j].left<e[i].right-3&&e[i].top<e[j].bottom-4&&e[j].top<e[i].bottom-4)n++;return[n,e.filter(x=>x.left<m.left-2||x.right>m.right+2||x.bottom>m.bottom+3).length]})()")
        q=await sol(); ok("nombres sin pisarse ni salirse",q==[0,0],q)
        pos=lambda n:J("n=>{const r=document.querySelector('#ms-mesa').getBoundingClientRect(),g=_mesa.G.find(g=>_mesa.nomG(g)===n),c=_mesa.C[g[0]];return[c.x+r.left,c.y+r.top]}",n)
        big=P[0][0]; await toca(await pos(big),2); g1=await N(); ok("doble toque abre la familia",big not in g1 and len(g1)==len(P)-1+P[0][3],g1); q=await sol(); ok("abierta, tampoco se pisan",q==[0,0],q)
        await J("document.querySelector('#ms-desh').click();0"); await esp(1200); ok("deshacer la cierra",await N()==fam); await J("document.querySelector('#ms-reh').click();0"); await esp(1200); ok("rehacer la abre",await N()==g1)
        await J("document.querySelector('[data-f=anillo]').click();0"); await esp(1400); q=await sol(); ok("anillo por familias sin nombres encima",q==[0,0],q)
        cen=lambda:J("(()=>{const r=document.querySelector('#ms-mesa').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height*.47,Math.min(r.width*.26,r.height*.32)]})()")
        x,y,R=await cen(); a=.06*math.pi*2-math.pi/2; await toca((x+math.cos(a)*R,y+math.sin(a)*R),2); ok("doble toque en el anillo la cierra",await N()==fam,await N())
        a=.25*math.pi*2-math.pi/2; A=(x+math.cos(a)*R,y+math.sin(a)*R); await arr(A,(A[0]+20,A[1]-36),4); ok("un tirón corto no saca nada",await J("_mesa.fuera.length")==0); await arr(A,(x-R-75 if W>420 and H<500 else x+R*.3,y-R-75 if H>=500 else y)); 
        if H>=500: ok("tirar del sector lo saca de la cuenta",await J("_mesa.total()")==v0-round(P[0][2]),[await J("_mesa.total()"),await J("_mesa.fuera.length")])
        await J("document.querySelector('#ms-limp').click();0"); await esp(1200); ok("limpiar lo deja todo como al abrir",await J("!_mesa.porG&&_mesa.G.length===_mesa.P.length&&_mesa.fuera.length===0&&document.querySelector('#ms-limp').disabled"))
        await J("document.querySelector('[data-l=familia]').click();document.querySelector('[data-l=moneda]').click();0"); await esp(1300); ok("con luz de moneda agrupa por moneda",await N()==sorted(await J("agrupar(S,estadoAlDia(S),'moneda').map(g=>g.grupo.nombre)")),await N()); await J("document.querySelector('[data-l=sitio]').click();0"); await esp(1300); ok("y por sitio",len(await N())==len(await J("agrupar(S,estadoAlDia(S),'proveedor')")),await N()); q=await sol(); ok("sitios sin pisarse",q==[0,0],q)
        await J("document.querySelector('[data-l=familia]').click();0"); await esp(900); await J("(()=>{const t=document.querySelector('#ms-tiempo');t.value=2;t.dispatchEvent(new Event('input',{bubbles:true}));t.dispatchEvent(new Event('change',{bubbles:true}))})()"); await esp(1300); ok("viajar en el tiempo, agrupado",await J("(()=>{const e=_mesa.P;return _mesa.mesK===2&&_mesa.total()===totales(S,cortesOrdenados(S)[2]).val})()"),await J("[_mesa.mesK,_mesa.total(),totales(S,cortesOrdenados(S)[2]).val]"))
        await J("document.querySelector('[data-f=columnas]').click();0"); await esp(1200); q=await sol(); ok("columnas por familias",q==[0,0],q)
        k=await J("[...document.querySelectorAll('#mesaapp button')].filter(b=>b.offsetWidth&&!b.closest('.ms-f')).filter(b=>{const r=b.getBoundingClientRect();return r.left<-1||r.right>innerWidth+1||r.bottom>innerHeight+1}).length"); ok("botones dentro",k==0,k)
        await J("document.querySelector('#ms-esc [data-e=sacar]').click();0"); await esp(1100); ok("Sacar vuelve a piezas sueltas",await J("!_mesa.porG&&_mesa.G.length===_mesa.P.length")); await J("_mesa.salir();0"); await esp(600)
        ok("tus datos no han cambiado",await J("JSON.stringify([S.posiciones,S.cortes,S.movimientos])")==s0 and await J("totales(S,estadoAlDia(S)).val")==v0); ok("sin errores",not e,e); r.fin() if hasattr(r,'fin') else None; await b.close()
asyncio.run(main())
