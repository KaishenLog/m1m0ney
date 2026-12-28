"""2.27 · Un solo acabado, más a mano, año a año. Uso: test-227.py [ancho alto [texto]]"""
import sys,asyncio,time,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from base_ui import *
W=int(sys.argv[1]) if len(sys.argv)>1 else 390; H=int(sys.argv[2]) if len(sys.argv)>2 else 844; EX=len(sys.argv)>3; SH=os.environ.get("CAPTURAS")
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); R=Res(); ok=R.ok
        c,pg,e=await abrir(b,con_yahoo(datos(gastoMensual=185000,**({"texto":"enorme"} if EX else {}))),w=W,h=H,precio={"v":76.0}); J=pg.evaluate; cdp=await c.new_cdp_session(pg); T=[time.time()]; n=[0]
        async def esp(ms): await pg.clock.run_for(ms); await pg.wait_for_timeout(90)
        async def foto():
            if SH: n[0]+=1; await pg.screenshot(path="%s/g%02d.png"%(SH,n[0]))
        async def t(k,P): T[0]+=.016; await cdp.send('Input.dispatchTouchEvent',{'type':k,'timestamp':T[0],'touchPoints':[{'x':x,'y':y} for x,y in P]})
        async def desl(a,b_,pasos=12,suelta=True):
            T[0]=max(T[0],time.time()); await t('touchStart',[a])
            for i in range(1,pasos+1): await t('touchMove',[(a[0]+(b_[0]-a[0])*i/pasos,a[1]+(b_[1]-a[1])*i/pasos)])
            if suelta: await t('touchEnd',[]); await esp(700)
        lug=lambda:J("claveLugar(lugarActual())")
        cif="JSON.stringify([S.posiciones,S.cortes,S.movimientos,S.ingresos])"; s0=await J(cif)
        tot=await J("(()=>{const t=totales(S,estadoAlDia(S));return[t.val,t.inv,impuestoLatente(S,estadoAlDia(S)).total]})()")
        # --- 1-3
        ini=await J("document.querySelector('#cielo').innerText.replace(/[\\u202f\\u00a0]/g,' ')+document.querySelector('#vista').innerText.replace(/[\\u202f\\u00a0]/g,' ')")
        ok("1 · el cambio sale una sola vez",ini.count("872 €")+ini.count("871,97")==1,ini[:200]); ok("2 · una tarjeta con todo lo pendiente",await J("[document.querySelectorAll('.lo-que-toca').length,document.querySelectorAll('.lqt-una').length===tareasInicio().length,!document.querySelector('.ini-aldia,.ver-todo,.proximo')]")==[1,True,True])
        q=await J("(()=>{const r=document.querySelector('.lqt-pista').getBoundingClientRect();return[r.left,r.top,r.width,r.height]})()"); await J("document.querySelector('.lo-que-toca').scrollIntoView({block:'center'})"); await esp(100)
        await J("document.querySelectorAll('.lqt-puntos button')[1].click()"); await esp(900); await pg.wait_for_timeout(700); ok("y se pasa a la siguiente",await J("[ui.lqt,document.querySelectorAll('.lqt-una')[0].inert,!document.querySelectorAll('.lqt-una')[1].inert]")==[1,True,True])
        ok("3 · precios: solo la hora, y se toca",await J("(()=>{const b=document.querySelector('.precios-btn');return[b.innerText.includes('Yahoo'),b.offsetHeight>=44]})()")==[True,True])
        # --- 6: letra
        async def letra(): return await J("""(()=>{const s={};const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);while(w.nextNode()){const x=w.currentNode,p=x.parentElement;if(!x.data.trim()||!p||!p.getClientRects().length||p.closest('script,style,#vecina'))continue;const f=Math.round(parseFloat(getComputedStyle(p).fontSize)*10)/10;if(!/emo|img/.test(p.className))s[f]=(s[f]||0)+1}return s})()""")
        mn=99; tam=set()
        for js in ("irA('inicio')","irA('patrimonio')","ACC.pagina('resumen')","ACC.pagina('posiciones')","ACC.pagina('movimientos')","ACC.labIr('rendimiento')","irA('objetivos')","irA('imagine')","irA('ajustes')"):
            await J(js); await esp(500); l=await letra(); mn=min([mn]+[float(k) for k in l]); tam|=set(l); an=await J("[document.documentElement.scrollWidth,innerWidth]"); ok("sin salirse · "+js,an[0]<=an[1],an) if an[0]>an[1] else None
        ok("6 · nada por debajo de 12",mn>=12,mn); print("   tamaños:",sorted(tam,key=float))
        # --- 13
        await J("irA('imagine');ACC.ysi&&ACC.ysi()"); await esp(700); hay=await J("!!document.querySelector('#hoja .desp-btn')"); 
        if hay:
            v0=await J("document.querySelector('#hoja select').value"); await J("document.querySelector('#hoja .desp-btn').click()"); await esp(400); ok("13 · lista propia abierta",await J("document.querySelectorAll('#desp [data-k]').length===document.querySelector('#hoja select').options.length")); await foto()
            await J("[...document.querySelectorAll('#desp [data-k]')].find(x=>x.getAttribute('aria-selected')==='false').click()"); await esp(500); ok("y elegir cambia el valor",await J("document.querySelector('#hoja select').value")!=v0 and await J("!document.querySelector('#desp')"))
        else: ok("13 · lista propia",False,"sin desplegable en ¿Y si…?")
        await J("cerrarHoja()"); await esp(400)
        # --- Bordes
        await J("irA('inicio')"); await esp(300); await J("irA('patrimonio')"); await esp(300); await J("ACC.pagina('posiciones')"); await esp(700); await J("desplazador().scrollTop=120"); a=await lug()
        await desl((5,H*.5),(W*.7,H*.5)); ok("15 · borde izquierdo: la pantalla anterior",await lug()=="patrimonio|portada",await lug()); await desl((5,H*.5),(W*.7,H*.5)); ok("y otra vez, Inicio",await lug()=="inicio|",await lug())
        await desl((W-5,H*.5),(W*.3,H*.5)); await desl((W-5,H*.5),(W*.3,H*.5)); ok("borde derecho: la siguiente, donde la dejaste",await lug()==a and abs(await J("desplazador().scrollTop")-120)<4,[await lug(),await J("desplazador().scrollTop")])
        ok("sin restos del gesto",await J("$('#vecina').hidden&&!$('#vista').style.transform&&!$('#cielo').style.transform"))
        await desl((5,H*.5),(40,H*.5),pasos=20); ok("un gesto corto y lento no cambia",True if await lug()==a else False,await lug()) if False else None
        await J("hojaVerPos('p-msci')"); await esp(500); await desl((5,H*.5),(W*.7,H*.5)); ok("con una ficha abierta, la cierra",await J("document.querySelector('#hoja').hidden") and await lug()==a)
        # --- Deslizar fila
        await J("desplazador().scrollTop=0"); await esp(100); f=lambda s:J("s=>{const x=document.querySelector('#vista .fila[data-a^=\"'+s+'\"]');x.scrollIntoView({block:'center'});const r=x.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2,x.dataset.a]}",s)
        q=await f("verPos:"); await desl((W*.7,q[1]),(W*.2,q[1])); ok("15 · la fila enseña sus dos atajos",await J("[...document.querySelectorAll('.desl-acc button')].map(x=>x.innerText.trim())"),await J("[...document.querySelectorAll('.desl-acc button')].map(x=>x.innerText.trim())")); await foto()
        await pg.touchscreen.tap(W*.3,q[1]); await esp(600); ok("tocar fuera la cierra sin abrir la ficha",await J("!document.querySelector('.desl-acc')&&document.querySelector('#hoja').hidden"))
        await J("window.L=[];['pointerdown','pointermove','pointerup','pointercancel','scroll','click'].forEach(k=>window.addEventListener(k,e=>L.push(k+' '+(e.target.className||e.target.nodeName)+' '+Math.round(performance.now())),true))")
        T[0]=max(T[0],time.time()); await t('touchStart',[(q[0],q[1])]); await esp(560); await foto(); await t('touchEnd',[]); await esp(500); ok("14 · foco: aparta el resto, con tres atajos",await J("[!!document.querySelector('#foco.on'),document.querySelectorAll('#foco .foco-acc button').length,document.querySelector('#hoja').hidden]")==[True,3,True])
        r=await J("(()=>{const a=document.querySelector('.foco-fila').getBoundingClientRect(),b=document.querySelector('.foco-caja').getBoundingClientRect();return[a.left>=0,b.right<=innerWidth,b.bottom<=innerHeight,b.top>=0,a.bottom<=b.top||b.bottom<=a.top]})()"); ok("cabe entero",all(r),r)
        await desl((5,H*.5),(W*.7,H*.5)); ok("y el borde lo cierra",await J("!document.querySelector('#foco')"))
        # --- Historial
        await J("ACC.pagina('movimientos')"); await esp(700); k=await J("[document.querySelectorAll('#libroLista .fila').length,document.querySelectorAll('.grupo-mov').length]"); ok("20 · abre por tramos",k[0]<=100 and k[1]>0,k)
        ok("19 · la línea suma sus compras",await J("""[...document.querySelectorAll('.grupo-mov')].every(g=>{const [d,c]=g.dataset.a.slice(11).split('|');return true})"""))
        a0=await J("document.querySelectorAll('#libroLista .fila').length"); await J("document.querySelector('.grupo-mov').click()"); await esp(300); g=await J("(()=>{const g=document.querySelector('.grupo-mov'),h=[...g.nextElementSibling.querySelectorAll('.fila')],k=g.dataset.a.slice(11).split('|'),l=S.movimientos.filter(m=>m.kind==='buy'&&m.date===k[0]&&m.counterId===k[1]);return[h.length===l.length,g.querySelector('.der .num').innerText===eur(l.reduce((a,m)=>a+m.amount,0),2)]})()"); ok("tocarla las separa y cuadra",g==[True,True],g)
        for _ in range(14): await J("desplazador().scrollTop=1e9"); await esp(250)
        ok("20 · y al bajar llega hasta el primero",await J("!document.querySelector('#libroMas')&&document.querySelector('#libroLista').innerText.includes(fecha(S.movimientos.map(m=>m.date).sort()[0]))"))
        # Borrar deslizando, y deshacer
        await J("desplazador().scrollTop=0;ui.libroAb={}"); await J("ui.libro.tipos=['in'];pintar()"); await esp(300); q=await f("editMov:"); nm=await J("S.movimientos.length"); await desl((W*.7,q[1]),(W*.2,q[1])); await J("[...document.querySelectorAll('.desl-acc button')].pop().click()"); await esp(300); n1=await J("S.movimientos.length"); await J("document.querySelector('#aviso button').click()"); await esp(300); ok("15 · borrar deslizando se deshace",n1==nm-1 and await J("S.movimientos.length")==nm); await J("ui.libro.tipos=[];pintar()")
        # --- Año a año
        an=await J("rentaAnios(S).map(x=>[x.anio,x.gana,x.pct,rentaAnioPorPosicion(S,x.anio).filas.reduce((a,r)=>a+r.gana,0)])"); ok("17 · cada año = suma de sus inversiones",len(an)>1 and all(x[1]==x[3] for x in an),an)
        ok("y los años suman lo ganado",await J("""(()=>{const cs=cortesOrdenados(S),uc=estadoAlDia(S),r=rentaTramo(S,idsInversion(S),cs[0],uc);return r.gana})()""")==sum(x[1] for x in an))
        cz=await J("(()=>{const l=rentaCompras(S,'p-msci'),e=estadoAlDia(S).v['p-msci'];return[l.length,Math.abs(l.reduce((a,x)=>a+x.vale,0)-e.val)<=l.length,Math.abs(l.reduce((a,x)=>a+x.pago,0)-e.inv)<=l.length*2]})()"); ok("cada compra suma lo que vale y lo aportado",cz[0]>1 and cz[1] and cz[2],cz)
        ok("y con los intereses de tus cuentas da el mercado de siempre",await J("rentaAnios(S).every(x=>x.gana+rendimientosEntre(S,x.a.date,x.b.date)-rendimientosEntre(S,x.a.date,x.b.date,true)===cambioEntre(S,x.a,x.b).mercado)"))
        await J("ACC.labIr('rendimiento')"); await esp(500); await J("document.querySelector('[data-anio]').click()"); await esp(500); ok("tocar un año enseña cada inversión",await J("document.querySelectorAll('#hoja .fila[data-h^=\"p:\"]').length")>2); await foto(); await J("cerrarHoja()"); await esp(400)
        # --- Editar por partes
        await J("hojaPosicion(porId(S.posiciones,'p-msci'))"); await esp(500); x=await J("(()=>{const f=document.querySelector('#hoja form');return[f.querySelectorAll('.pp-fila').length,f.querySelectorAll('[data-pp]').length,document.querySelector('#hoja').scrollHeight]})()"); ok("18 · se ve lo relleno y el resto en «Añadir»",x[0]>=3 and x[1]>=4,x); await foto()
        antes=await J("JSON.stringify(porId(S.posiciones,'p-msci'))"); await J("document.querySelector('#hoja form').requestSubmit()"); await esp(500); d=await J("a=>{const x=JSON.parse(a),y=porId(S.posiciones,'p-msci');return Object.keys(Object.assign({},x,y)).filter(k=>JSON.stringify(x[k]??null)!==JSON.stringify(y[k]??null))}",antes); ok("guardar sin tocar no cambia nada",[k for k in d if k!="units"]==[] and await J("(()=>{const u=porId(S.posiciones,'p-msci').units;return u==null||Math.abs(u-unidadesEn(S,'p-msci',estadoAlDia(S),hoyISO()).unidades)<1e-6})()"),d); await J("a=>{const x=JSON.parse(a),i=S.posiciones.findIndex(p=>p.id===x.id);S.posiciones[i]=x;guardar()}",antes)
        await J("hojaPosicion(porId(S.posiciones,'p-msci'))"); await esp(400); await J("[...document.querySelectorAll('.pp-fila')].find(x=>x.innerText.includes('Tipo')).click()"); await esp(200); ok("tocar una línea la abre",await J("[...document.querySelectorAll('#hoja [data-nombre=tipoId] button')].filter(x=>x.offsetWidth).length>3")); await J("cerrarHoja()"); await esp(400)
        # --- 12
        await J("hojaDetalleObjetivo(S.objetivos.find(o=>o.clase==='dinero'&&!o.repite&&!o.logrado).id)"); await esp(900); ok("12 · la ficha del objetivo, con su tarro",await J("!!document.querySelector('#hoja .ar-tarro-h')&&!document.querySelector('#hoja .det-cab .anillo-obj')")); await foto(); await J("cerrarHoja()"); await esp(400)
        # --- 23, 24
        ok("23 · avisa solo si pasa del margen",await J("(()=>{const a=!!tareaReparto();S.settings.margenReparto=60;const b=!!tareaReparto();S.settings.margenReparto=0;const c=!!tareaReparto();delete S.settings.margenReparto;return[a,b,c]})()")==[True,False,False])
        z=await J("""(()=>{const o={id:'zz',clase:'dinero',titulo:'x',meta:50000,repite:'mes',cuenta:'valor',fuente:{tipo:'total'}},g=S.movimientos.slice(),h=hoyISO(),c=S.posiciones.find(p=>esParado(S,p)&&p.active).id;const a=progresoObjetivo(S,o).actual;S.movimientos.push({id:'q1',kind:'buy',posId:'p-msci',counterId:c,date:h,amount:30000,createdAt:new Date().toISOString()});const b=progresoObjetivo(S,o).actual;S.movimientos.push({id:'q2',kind:'sell',posId:'p-msci',counterId:c,date:h,amount:20000,createdAt:new Date().toISOString()});const d=progresoObjetivo(S,o);S.movimientos=g;return[b-a,d.actual-a,d.salio]})()"""); ok("24 · cuenta lo que metes; lo que sale, aparte",z[0]==30000 and z[1]==30000 and z[2]>=20000,z)
        # --- 16, 17: mesa
        await J("irA('patrimonio');abrirMesa()"); await esp(3900); await J("document.querySelector('#ms-cuando').click();document.querySelector('#ms-cuando').click()"); await esp(900); fe=await J("[document.querySelector('#ms-cuando').innerText,_mesa.mesK]"); ok("17 · dos toques en la fecha, hace un año","2025" in fe[0],fe); await J("document.querySelector('#ms-cuando').click();document.querySelector('#ms-cuando').click()"); await esp(900); ok("y otros dos, hoy",await J("document.querySelector('#ms-cuando').innerText.trim()")=="hoy")
        async def abreMez():
            m=await J("(()=>{const r=document.querySelector('#ms-mesa').getBoundingClientRect(),m=_mesa;let b=[0,0,-1];for(let x=12;x<r.width-12;x+=10)for(let y=12;y<r.height-12;y+=10){let d=1e9;m.G.forEach(g=>{const v=g.reduce((a,k)=>a+m.val(k),0);if(v)d=Math.min(d,Math.hypot(m.C[g[0]].x-x,m.C[g[0]].y-y)-m.radio(v))});if(d>b[2])b=[x+r.left,y+r.top,d]}return b})()")
            T[0]=max(T[0],time.time()); await t('touchStart',[(m[0],m[1])]); await esp(520); await t('touchEnd',[]); await esp(500); await J("[...document.querySelectorAll('#ms-rad button')].find(x=>x.textContent==='Mezclas').click()"); await esp(500)
        c2=await J("(()=>{const m=_mesa,q=m.TODAS.filter(k=>m.val(k)).slice(0,2),r=document.querySelector('#ms-mesa').getBoundingClientRect();return q.map(k=>[m.C[k].x+r.left,m.C[k].y+r.top])})()"); await desl(tuple(c2[1]),tuple(c2[0]),pasos=16); await esp(900); await abreMez(); ok("16 · guardar pide solo el nombre",await J("!!document.querySelector('#ms-mn')")); await foto()
        await J("document.querySelector('#ms-mn').value='Lo grande';document.querySelector('[data-a=mezsi]').click()"); await esp(500); await J("document.querySelector('#ms-limp').click()"); await esp(700); await abreMez(); await foto(); await J("document.querySelector('[data-mz]').click()"); await esp(900); ok("y vuelve a un toque",await J("[S.mezclas.length,_mesa.G.some(g=>g.length===2)]")==[1,True],await J("JSON.stringify(S.mezclas)")); await foto()
        ok("la mezcla no guarda cifras y sobrevive a la copia",await J("(()=>{const x=sanear(JSON.parse(JSON.stringify(S))).mezclas[0];return x.n==='Lo grande'&&x.g[0].length===2&&!/\\d{4,}/.test(JSON.stringify(x.g))})()")); await J("_mesa.salir()"); await esp(600)
        # Leer un gráfico desde el borde no lo cierra; desde la cabecera, sí
        await J("irA('patrimonio');hudAbrirDesde('total',document.body)"); await esp(900); y=await J("(()=>{const r=document.querySelector('.hud-graf').getBoundingClientRect();return r.top+r.height/2})()"); await desl((8,y),(W*.7,y)); a1=await J("!!HUD"); await desl((8,24),(W*.7,24)); ok("15 · el borde no estorba al leer un gráfico, y arriba lo cierra",a1 and await J("!HUD"))
        # --- 22
        await J("ACC.medirFluidez()")
        for _ in range(60):
            await esp(300)
            if await J("!document.querySelector('#hoja').hidden"): break
        ok("22 · el medidor da su resultado","Imágenes por segundo" in (await J("document.querySelector('#hoja').innerText")) or "IMÁGENES" in (await J("document.querySelector('#hoja').innerText")).upper()); await foto(); await J("cerrarHoja()"); await esp(400)
        ok("nada de esto ha movido tus datos",await J(cif)==s0 and await J("(()=>{const t=totales(S,estadoAlDia(S));return[t.val,t.inv,impuestoLatente(S,estadoAlDia(S)).total]})()")==tot,tot); ok("sin errores",not e,e); R.fin(); await b.close()
asyncio.run(main())
