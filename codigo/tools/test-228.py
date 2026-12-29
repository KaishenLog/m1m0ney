"""2.28 · Resguardo, Excel, informe, cuentas nuevas y más a mano. Uso: test-228.py [ancho alto [texto]]"""
import sys,asyncio,time,os,io,zipfile; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from base_ui import *
W=int(sys.argv[1]) if len(sys.argv)>1 else 390; H=int(sys.argv[2]) if len(sys.argv)>2 else 844; EX=len(sys.argv)>3; SH=os.environ.get("CAPTURAS")
AND="Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); R=Res(); ok=R.ok; aj=dict(gastoMensual=185000,**({"texto":"enorme"} if EX else {}))
        c,pg,e=await abrir(b,con_yahoo(datos(**aj)),w=W,h=H,precio={"v":76.0},accept_downloads=True); J=pg.evaluate; cdp=await c.new_cdp_session(pg); T=[time.time()]; n=[0]
        async def esp(ms): await pg.clock.run_for(ms); await pg.wait_for_timeout(90)
        async def foto():
            if SH: n[0]+=1; await pg.screenshot(path="%s/h%02d.png"%(SH,n[0]))
        async def t(k,P): T[0]+=.016; await cdp.send('Input.dispatchTouchEvent',{'type':k,'timestamp':T[0],'touchPoints':[{'x':x,'y':y} for x,y in P]})
        async def desl(a,b_,pasos=12):
            T[0]=max(T[0],time.time()); await t('touchStart',[a])
            for i in range(1,pasos+1): await t('touchMove',[(a[0]+(b_[0]-a[0])*i/pasos,a[1]+(b_[1]-a[1])*i/pasos)])
            await t('touchEnd',[]); await esp(700)
        lug=lambda:J("claveLugar(lugarActual())"); hoja=lambda:J(HOJA)
        cif="JSON.stringify([S.posiciones,S.cortes,S.movimientos,S.ingresos,S.objetivos])"; s0=await J(cif)
        sale=lambda:J("(()=>{const h=document.querySelector('#hoja');return h.hidden?0:[...h.querySelectorAll('*')].filter(x=>!x.closest('.chips,.ap-chips:not(.ex-chips),.fotos,svg,.arena')&&x.getBoundingClientRect().right>h.getBoundingClientRect().right+1&&x.getClientRects().length).length})()")
        # --- 92
        await J("versionesLista().then(l=>l.length)"); await J("(()=>{S.settings.nombre='Joan';guardar()})()"); await pg.wait_for_timeout(300)
        l=await J("versionesLista().then(l=>l.map(x=>[x.id.slice(0,10),x.antes,x.json.length>1000]))"); ok("92 · el primer cambio del día guarda cómo estaba",len(l)==1 and l[0][2] and l[0][1]=="",l)
        await J("(()=>{S.settings.nombre='J';guardar();guardar()})()"); await pg.wait_for_timeout(200); ok("una por día, no por cambio",len(await J("versionesLista()"))==1)
        for d in (26,27,28,29):
            await J("d=>{S.movimientos.push({id:'mx'+d,date:'2026-12-'+d,createdAt:'2026-12-'+d+'T10:00:00Z',kind:'in',amount:1000,posId:'p-nom',note:''});S.updatedAt='2026-12-'+(d)+'T10:00:00.000Z';localStorage.setItem(KEY,JSON.stringify(S));return guardarVersion(localStorage.getItem(KEY))}",d)
        l=await J("versionesLista().then(l=>l.map(x=>x.id.slice(0,10)))"); ok("solo las tres últimas",l==["2026-12-29","2026-12-28","2026-12-27"],l)
        await J("(()=>{hojaVersiones()})()"); await pg.wait_for_timeout(200); await esp(500); h=await hoja(); ok("se ven en Ajustes",h and h.count("posiciones")==3,h and h[:300]); await foto(); ok("la hoja no se sale",await sale()==0)
        m0=await J("S.movimientos.length"); await J("document.querySelectorAll('#hoja [data-h^=\"v:\"]')[2].click()"); await esp(500); h=await hoja(); ok("dice lo que se pierde","2 movimientos" in (h or ""),h and h[-420:]); await foto()
        await J("document.querySelector('#hoja form').requestSubmit()"); await pg.wait_for_timeout(300); await esp(600); ok("vuelve a esa versión",await J("S.movimientos.length")==m0-2)
        l=await J("versionesLista().then(l=>l.map(x=>x.antes))"); ok("y lo de antes queda guardado","de volver atrás" in l,l)
        await J("localStorage.setItem('m1m0ney2.v1',%s);S=cargar();pintar()"%json.dumps(json.dumps(con_yahoo(datos(**aj))))); await esp(200)
        await J("hojaVaciar();document.querySelector('#hoja [data-h=vaciar]').click()"); await pg.wait_for_timeout(300); await esp(300); ok("vaciar deja una versión para volver",await J("S.posiciones.length")==0 and "de vaciar" in await J("versionesLista().then(l=>l.map(x=>x.antes))"))
        await J("localStorage.setItem('m1m0ney2.v1',%s);S=cargar();pintar()"%json.dumps(json.dumps(con_yahoo(datos(**aj))))); await esp(8000); ok("datos de vuelta",await J(cif)==s0)
        # --- 91
        await J("(()=>{guardarCopia(false)})()"); await pg.wait_for_timeout(600); await esp(600); h=await hoja(); ok("91 · la copia se comprueba","Comprobada" in (h or ""),h and h[:260]); await foto()
        r=await J("(()=>{const N=clone(S);N.cortes[3].v['p-msci'].val+=1;const M=clone(S);M.movimientos.pop();return[compararCopia(S,clone(S)),compararCopia(S,N),compararCopia(S,M)]})()"); ok("y un céntimo o un movimiento de menos se nota",r[0]==[] and len(r[1])==1 and len(r[2])>=1,r)
        ok("un archivo roto, también",(await J("comprobarCopia(new Uint8Array([80,75,3,4,1,2,3]),0)"))["ok"]==False)
        # --- Excel
        await J("ACC.irAj('copias')"); await esp(500); ok("en Ajustes hay «Tablas para Excel» e «Informe del año»",await J("[!!document.querySelector('[data-a=excel]'),!!document.querySelector('[data-a=informe]')]")==[True,True]); await J("ACC.excel()"); await esp(500); await foto()
        await J("document.querySelector('#hoja [data-h=\"t:detalle\"]').click();document.querySelector('#hoja [data-h=\"q:2025\"]').click();document.querySelector('#hoja [data-h=\"c:movimientos\"]').click();document.querySelector('#hoja [data-h=\"k:movimientos:11\"]').click()"); await esp(200); ok("no se sale",await sale()==0)
        async with pg.expect_download() as dl: await J("document.querySelector('#hoja [data-h=bajar]').click()")
        z=zipfile.ZipFile(await (await dl.value).path()); nm=z.namelist(); mv=[x for x in nm if x.startswith("Movimientos")][0]; tx=z.read(mv).decode("utf-8-sig").split("\r\n"); ok("sale un CSV por tabla elegida",len(nm)==4,nm)
        ok("solo 2025 y sin la columna quitada","Nota" not in tx[0] and all(x[:4]=="2025" for x in tx[1:] if x) and len([x for x in tx[1:] if x])==await J("S.movimientos.filter(m=>m.date.slice(0,4)==='2025'&&!esPractica(S,m.posId)).length"),[tx[0],len(tx)])
        q=await J("(()=>{ui.excel={si:Object.fromEntries(tablasExcel().map(t=>[t.id,1])),no:{},cuando:'todo'};const n=s=>Math.round(parseFloat(String(s).replace(',','.')||0)*100),L=archivosExcel().map(a=>csvLeer(a.texto)),t=totales(S,estadoAlDia(S)),u=L[0][L[0].length-1],c=totales(S,ultimoCorte(S));return[L[1].reduce((a,r)=>a+n(r['Vale hoy €']),0)-t.val,L[1].reduce((a,r)=>a+n(r['Aportado €']),0)-t.inv,n(u['Patrimonio €'])-c.val,L[2].filter(r=>r.Fecha===u.Fecha).reduce((a,r)=>a+n(r['Valor €']),0)-c.val,L.map(x=>x.length)]})()"); ok("las tablas suman lo mismo que la app",q[:4]==[0,0,0,0],q)
        r=await J("(()=>{const p=S.posiciones[0],x=p.motivo;p.motivo='=1+1';const t=tablasExcel()[1].filas().some(f=>f.some(c=>/^=/.test(c)));p.motivo=x;INCOG.on=true;const a=archivosExcel()[1].texto.includes('***');INCOG.on=false;return[t,a]})()"); ok("sin fórmulas coladas y con cifras reales en incógnito",r==[False,False],r)
        await J("ui.excel.cuando='fechas';ui.excel.desde='2026-05-01';ui.excel.hasta='2026-04-01';hojaExcel();sacarExcel(false)"); await esp(100); ok("fechas al revés: avisa","después" in await J("$('#aviso').innerText")); ok("con fechas no se sale",await sale()==0)
        # --- 95
        r=await J("['2024','2025','2026'].map(y=>{const b=pdfInforme(S,y),t=new TextDecoder().decode(b),x=+t.match(/startxref\\n(\\d+)/)[1],d=datosInforme(S,y);return[t.slice(0,8),t.slice(x,x+4),b.length===t.length,(t.match(/ 0 obj/g)||[]).length,d.ch.total===d.ch.tuyo+d.ch.mercado]})"); ok("95 · PDF válido de cada año, y cuadra",all(x[0]=="%PDF-1.4" and x[1]=="xref" and x[2] and x[4] for x in r),r)
        ok("los datos sobran de página sin perderse",await J("(()=>{const A=S;S=clone(S);for(let i=0;i<70;i++)S.movimientos.push({id:'v'+i,date:'2026-0'+(1+i%9)+'-05',createdAt:'2026-01-05T10:00:00Z',kind:'sell',amount:1000,gain:100,posId:'p-msci',counterId:'p-nom',units:.01});const t=new TextDecoder().decode(pdfInforme(S,'2026'));S=A;return (t.match(/Venta/g)||[]).length})()")==70)
        await J("ACC.informe('')"); await esp(500); h=await hoja(); ok("su hoja","PDF" in h and await sale()==0); await foto(); await J("cerrarHoja()"); await esp(400)
        # --- 64
        a=await J("(()=>{const c=cortesOrdenados(S)[20];hojaCorte(c);return[c.id,totales(S,c).val]})()"); await esp(500); await J("(()=>{const i=document.querySelector('#hoja [name=\"v_p-msci\"]');i.value='100+50';i.dispatchEvent(new Event('input',{bubbles:true}))})()"); await esp(100); h=await hoja(); ok("64 · antes y después, sin tocar nada","si guardas" in h.lower() and "→" in h and await J(cif)==s0); await J("document.querySelector('#fotoCambio').scrollIntoView({block:'center'})"); await foto()
        dif=await J("(()=>{const t=document.querySelector('#fotoCambio .der').innerText;return parseNum(t.replace(/[^\\d,.−-]/g,'').replace('−','-'))})()"); await J("document.querySelector('#hoja form').requestSubmit()"); await esp(500); b1=await J("id=>totales(S,porId(S.cortes,id)).val",a[0]); ok("y al guardar cambia justo eso",round(dif*100)==b1-a[1],[dif,b1-a[1]]); await J("document.querySelector('#aviso button').click()"); await esp(300); ok("se deshace",await J(cif)==s0)
        # --- 62
        await J("flujoMovimiento(null,{verbo:'entro',hacia:'p-nom'})"); await esp(500)
        for k in "1200+150,5": await J("k=>document.querySelector('#flujo [data-f=\"k:'+k+'\"]').click()",k)
        await esp(100); h=await J("document.querySelector('#pantalla').innerText.replace(/\\s+/g,' ')"); ok("62 · la suma y su resultado","1.200 + 150,5" in h and "1.350,50" in h,h); ok("cabe todo el teclado",await J("(()=>{const r=[...document.querySelectorAll('#flujo .teclado button,#apPrim')].map(x=>x.getBoundingClientRect());return r.every(q=>q.right<=innerWidth&&q.bottom<=innerHeight&&q.height>=36)})()")); await foto()
        await J("document.querySelector('#apPrim').click()"); await esp(900); ok("se guarda el resultado",await J("S.movimientos[S.movimientos.length-1].amount")==135050,await J("S.movimientos[S.movimientos.length-1]")); await J("localStorage.setItem('m1m0ney2.v1',%s);S=cargar();cerrarFlujo();if(hojaActual)cerrarHoja();pintar()"%json.dumps(json.dumps(con_yahoo(datos(**aj))))); await esp(500)
        await J("hojaMaquina()"); await esp(500); i=pg.locator('#hoja [name="aporte"]'); await i.scroll_into_view_if_needed(); await i.focus(); await i.fill("200"); await esp(50); ok("en un campo salen + y −",await J("!document.querySelector('#sumas').hidden")); await foto(); await J("document.querySelector('#sumas [data-s=\"+\"]').click()"); await pg.keyboard.type("50"); await esp(80); ok("con el resultado al lado","250,00" in await J("document.querySelector('#sumas output').innerText") and await J("ui.maq.aporte")==25000); await J("document.activeElement.blur()"); await esp(50); ok("al salir queda el total",await J("document.querySelector('#hoja [name=aporte]').value")=="250,00" and await J("document.querySelector('#sumas').hidden"))
        # --- 89
        h=await hoja(); r=await J("esperadoContraReal(S)"); ok("89 · ¿acertaste?, y la diferencia cuadra","¿Acertaste hace un año?".lower() in h.lower() and r["dif"]==r["difTuyo"]+r["difMercado"] and r["real"]==await J("totales(S,estadoAlDia(S)).val"),r); await J("cerrarHoja()"); await esp(400)
        # --- 74, 73
        await J("hojaCamino()"); await esp(900); h=await hoja(); ok("74 · caída y recuperación","mayor caída" in h and "recuperarse" in h and await J("!!document.querySelector('.cm-vuelve')"),h[-420:]); await foto(); await J("cerrarHoja()"); await esp(400)
        ok("si no se ha recuperado, lo dice",await J("(()=>{const m=mayorCaida([1,1.1,1,1.05].map((x,i)=>({fecha:'2026-0'+(i+1)+'-01',indice:x})));return[m.vuelve,Math.round(m.falta*10),fraseCaida(m).includes('sin recuperarse')]})()")==[None,48,True])
        await J("ACC.irLab('rendimiento')"); await esp(700); ok("73 · lo que metes, marcado",await J("document.querySelectorAll('.ap-marcas i').length")>=6); await foto()
        # --- 54
        await J("(()=>{S.posiciones.find(p=>p.id=='p-msci').com={compra:{fijo:100},ter:.2,venta:{fijo:100}};S.posiciones.find(p=>p.id=='p-pp').com={ter:1.5};pintar();ACC.costeCom()})()"); await esp(500); h=await hoja(); r=await J("costeComisiones(S,null,10)"); ok("54 · comisiones a diez años","Te restarían".lower() in h.lower() and r["coste"]==sum(x["coste"] for x in r["filas"]) and r["coste"]>r["pagado"]>0,[r["coste"],r["pagado"]]); await foto()
        ok("cuadra con la cuenta a mano",await J("(()=>{const T={settings:{rentab:{media:0},base:'EUR'},posiciones:[{id:'a',active:true,tipoId:'t',currency:'EUR',com:{ter:1,venta:{fijo:500}}}],tipos:[{id:'t'}],familias:[],cortes:[{id:'c',date:hoyISO(),v:{a:{val:1000000,inv:1000000}}}],movimientos:[],ingresos:[],objetivos:[]};const r=costeComisiones(T,null,1);return Math.abs(r.coste-(1000000-1000000*Math.pow(1-.01/12,12)+500))<3})()"))
        await J("localStorage.setItem('m1m0ney2.v1',%s);S=cargar();cerrarHoja();pintar()"%json.dumps(json.dumps(con_yahoo(datos(**aj))))); await esp(500)
        # --- 80, 81
        await J("irA('objetivos');ACC.subObj('dinero');ui.metaSel='o-piso';pintar()"); await esp(900); ok("80 · la raya de hoy, dentro del tarro",await J("(()=>{const m=document.querySelector('.tarro-marca').getBoundingClientRect(),t=document.querySelector('.ar-tarro-g').getBoundingClientRect();return m.top>t.top&&m.bottom<t.bottom&&m.left>=t.left-8&&m.right<=t.right+8})()")); await foto()
        await J("hojaDetalleObjetivo('o-piso')"); await esp(600); h=await hoja(); ok("con su frase","hoy deberías llevar" in h and await sale()==0,h[:500]); await J("document.querySelector('[data-h=\"masObj:200\"]').click()"); r=await J("[document.querySelector('#masRes').innerText,(()=>{const p=progresoObjetivo(S,porId(S.objetivos,'o-piso'));return conMasAlMes(p,20000)})()]"); ok("81 · con 200 € más, cuándo",r[1]["gana"]>0 and str(r[1]["gana"]) in r[0],r); await J("document.querySelector('#masRes').scrollIntoView({block:'center'})"); await foto(); await J("cerrarHoja()"); await esp(400)
        # --- 36
        await J("irA('inicio');hojaDime()"); await esp(500)
        async def esc_(v): await J("v=>{const i=document.querySelector('#hoja [name=dime]');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}))}",v); await esp(300); return await J("[...document.querySelectorAll('.busca-res .fila strong')].map(x=>x.innerText)")
        r=[await esc_("msci"),await esc_("pin"),await esc_("japon"),await esc_("nómina")]; ok("36 · encuentra posición, ajuste, objetivo y movimientos",r[0][0].startswith("MSCI") and "Cerrojo" in r[1] and any("Japón" in x for x in r[2]) and any("movimientos" in x for x in r[3]),r); await foto()
        await esc_("metí 200 en msci ayer"); ok("apuntar sigue igual",await J("!!document.querySelector('.dm-piezas')&&!document.querySelector('.busca-res')"))
        await esc_("spotify"); await esc_("excel"); await J("document.querySelector('.busca-res .fila').click()"); await esp(900); ok("y lleva al sitio","Tablas para Excel" in (await hoja() or "")); await J("cerrarHoja()"); await esp(400)
        ok("todas las rutas existen",await J("IR_A.filter(x=>!ACC[x[1].split(':')[0]]).map(x=>x[0])")==[],await J("IR_A.filter(x=>!ACC[x[1].split(':')[0]]).map(x=>x[0])"))
        await J("ACC.buscaMov('msci')"); await esp(600); r=await J("(()=>{const l=filtrarLibro(),c=l.filter(m=>m.kind==='buy').reduce((a,m)=>a+m.amount,0);return document.querySelector('.suma-libro').innerText.includes(eur(c,2))})()"); ok("69 · la suma de lo buscado",r); await foto()
        await J("ACC.libroLimpiar()"); await esp(200); ok("sin filtro no sale",await J("!document.querySelector('.suma-libro')")); await J("desplazador().scrollTop=900"); await esp(300); r=await J("(()=>{const b=document.querySelector('.mes-cab.pegado');if(!b)return 0;const r=b.getBoundingClientRect();return[Math.round(r.top),r.height>=44,document.querySelectorAll('.mes-cab.pegado').length]})()"); ok("67 · el mes se queda arriba",r and 0<=r[0]<=110 and r[1] and r[2]==1,r); await foto()
        # --- 66, 71
        await J("ACC.irPag('posiciones')"); await esp(500); base0=await J("[...document.querySelectorAll('#vista .fila[data-a^=\"verPos\"]')].length")
        for o,f in (("valor","r.val"),("gana","esParado(S,r.pos)?-Infinity:r.ben"),("nombre","0")):
            await J("o=>{ACC.ordenPos();document.querySelector('#hoja [data-h=\"o:'+o+'\"]').click()}",o); await esp(400); r=await J("(()=>{const l=posOrdenadas(estadoAlDia(S))[0].filas,v=l.map(r=>"+f+");return[document.querySelectorAll('#vista .fila[data-a^=\"verPos\"]').length,v.every((x,i)=>!i||v[i-1]>=x)]})()"); ok("66 · orden "+o,r==[base0,True],r)
        await J("S.settings.ordenPos='anio';pintar()"); await esp(300); await foto(); await J("S.settings.ordenPos='valor';guardar();pintar()"); ids=await J("posOrdenadas(estadoAlDia(S))[0].filas.map(r=>r.pos.id)")
        await J("id=>hojaVerPos(id)",ids[0]); await esp(500); await desl((W*.8,H*.45),(W*.2,H*.45)); ok("71 · deslizar pasa a la siguiente",await J("hojaActual.ficha")==ids[1],await J("hojaActual.ficha")); await desl((W*.2,H*.45),(W*.8,H*.45)); ok("y vuelve",await J("hojaActual.ficha")==ids[0]); await desl((W*.2,H*.45),(W*.8,H*.45)); ok("en la primera no hay más",await J("hojaActual.ficha")==ids[0] and await J("!document.querySelector('#hoja form').style.transform"))
        await J("document.querySelector('.ficha-pasa .sig').click()"); await esp(300); ok("con su botón, también",await J("hojaActual.ficha")==ids[1]); await J("cerrarHoja()"); await esp(400); ok("nada de esto toca los datos",await J(cif)==s0); ok("sin errores",not e,e); await c.close()
        # --- 26
        c,pg,e=await abrir(b,datos(**aj),w=W,h=H,user_agent=AND); J=pg.evaluate
        async def atras(): await pg.evaluate("history.back()"); await pg.wait_for_timeout(200); await pg.clock.run_for(700)
        await J("document.dispatchEvent(new PointerEvent('pointerup'))"); await J("irA('patrimonio');ACC.pagina('posiciones');hojaVerPos('p-msci')"); await pg.clock.run_for(600); L=[]
        for _ in range(3): await atras(); L.append(await J("[document.querySelector('#hoja').hidden,claveLugar(lugarActual())]"))
        ok("26 · atrás: cierra la ficha, vuelve de página y a Inicio",L==[[True,"patrimonio|posiciones"],[True,"patrimonio|portada"],[True,"inicio|"]],L); await atras(); ok("en Inicio avisa y deja salir","otra vez" in await J("$('#aviso').innerText") and await J("!history.state")); ok("sin errores (Android)",not e,e)
        await b.close(); R.fin()
asyncio.run(main())
