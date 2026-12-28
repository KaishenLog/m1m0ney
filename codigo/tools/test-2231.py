"""2.23 · La mesa con datos y gestos. Uso: test-2231.py [ancho alto [texto]]"""
import sys,asyncio,math; sys.path.insert(0,__import__("os").path.dirname(__import__("os").path.abspath(__file__)))
from base_ui import *
from PIL import Image
W=int(sys.argv[1]) if len(sys.argv)>1 else 390; H=int(sys.argv[2]) if len(sys.argv)>2 else 844; EX=sys.argv[3] if len(sys.argv)>3 else ""
SYNC=[1]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); d=con_yahoo(datos(gastoMensual=185000,**({"texto":"enorme"} if "texto" in EX else {}))); c,pg,e=await abrir(b,d,w=W,h=H,precio={"v":76.0}); cdp=await c.new_cdp_session(pg); J=pg.evaluate; fs=[]; r=Res(); T=[__import__('time').time()]
        async def esp(ms): T[0]+=ms/1000; await pg.clock.run_for(ms)
        async def foto(): 
            await pg.wait_for_timeout(120); f="/tmp/w%d.png"%len(fs); await pg.screenshot(path=f); fs.append(Image.open(f).convert("RGB").resize((W,H)))
        async def t(k,P): T[0]+=.012; await cdp.send('Input.dispatchTouchEvent',{'type':k,'timestamp':T[0],'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(P)]})
        async def dedos(A,B=None,n=10):
            T[0]=max(T[0],__import__('time').time())
            for k in range(1,len(A)+1): await t('touchStart',A[:k])
            if B:
                for i in range(1,n+1): await t('touchMove',[(a[0]+(z[0]-a[0])*i/n,a[1]+(z[1]-a[1])*i/n) for a,z in zip(A,B)]); await pg.clock.run_for(16)
            for k in range(len(A)-1,-1,-1): await t('touchEnd',(B or A)[:k])
            await esp(700)
        rec=lambda a,z,n=12:[(a[0]+(z[0]-a[0])*i/n,a[1]+(z[1]-a[1])*i/n) for i in range(n+1)]
        async def cam(P,fin=True):
            if SYNC[0]: T[0]=max(T[0],__import__('time').time())
            await t('touchStart',[P[0]])
            for q in P[1:]: await t('touchMove',[q]); await pg.clock.run_for(12)
            if fin: await t('touchEnd',[]); await esp(200)
        pos=lambda k:J("k=>{const r=document.querySelector('#ms-mesa').getBoundingClientRect(),c=_mesa.C[k],m=_mesa.cam;return[c.x*m.z+m.x+r.left,c.y*m.z+m.y+r.top]}",k)
        idx=lambda n:J("n=>_mesa.P.findIndex(p=>p.n===n)",n)
        await J("irA('patrimonio');ACC_EXTRA.pagina('resumen');0"); await esp(900); v0=await J("totales(S,estadoAlDia(S)).val"); s0=await J("JSON.stringify(S)")
        await J("document.querySelector('[data-a=mesa]').scrollIntoView({block:'center'});0"); await esp(300); await foto(); await pg.click('[data-a=mesa]'); await esp(2200); await foto()
        r.ok("abre desde el anillo",await J("!!document.querySelector('#mesaapp')&&document.querySelector('#app').inert"))
        r.ok("el total es el de la app",await J("_mesa.total()")==v0,[await J("_mesa.total()"),v0]); q=await J("[_mesa.hac(),impuestoLatente(S,estadoAlDia(S)).total]"); r.ok("Hacienda es la de la app",abs(q[0]-q[1])<=2,q)
        sol=await J("""(()=>{const e=[...document.querySelectorAll('.ms-e')].filter(x=>x.innerText.trim()).map(x=>x.getBoundingClientRect()),m=document.querySelector('#ms-mesa').getBoundingClientRect();let n=0;for(let i=0;i<e.length;i++)for(let j=i+1;j<e.length;j++)if(e[i].left<e[j].right-2&&e[j].left<e[i].right-2&&e[i].top<e[j].bottom-3&&e[j].top<e[i].bottom-3)n++;return[n,e.filter(x=>x.left<m.left-1||x.right>m.right+1||x.bottom>m.bottom+2).length,Math.round(m.width),Math.round(m.height),e.filter(x=>x.left<m.left-1||x.right>m.right+1||x.bottom>m.bottom+2).map(x=>[x.left,x.right,x.bottom,m.bottom])]})()"""); r.ok("nombres sin pisarse ni salirse",sol[0]==0 and sol[1]==0,sol)
        corta=await J("[...document.querySelectorAll('#mesaapp button')].filter(b=>b.offsetWidth&&!b.closest('.ms-f')).filter(b=>{const r=b.getBoundingClientRect();return r.left<-1||r.right>innerWidth+1||r.bottom>innerHeight+1||r.width<40||r.height<34}).map(b=>b.id||b.textContent)"); r.ok("botones dentro y de buen tamaño",corta==[],corta)
        ms=await idx('MSCI World'); sp=await idx('S&P 500'); pp=await idx('Plan de pensiones'); cr=await J("(()=>{const r=document.querySelector('#ms-mesa').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2,r.left,r.top,r.width,r.height]})()")
        await cam(rec(await pos(sp),await pos(ms))); await esp(900); r.ok("juntar",await J("_mesa.G.length<_mesa.P.length"),await J("JSON.stringify(_mesa.G)")); await foto()
        await dedos([(cr[0]-40,cr[1]),(cr[0]+40,cr[1])]); r.ok("2 dedos: deshacer",await J("_mesa.G.length===_mesa.P.length"))
        await dedos([(cr[0]-60,cr[1]),(cr[0],cr[1]),(cr[0]+60,cr[1])]); r.ok("3 dedos: rehacer",await J("_mesa.G.length<_mesa.P.length"))
        await dedos([(cr[0]-60,cr[3]+30),(cr[0],cr[3]+30),(cr[0]+60,cr[3]+30)],[(cr[0]-60,cr[3]+130),(cr[0],cr[3]+130),(cr[0]+60,cr[3]+130)]); r.ok("3 dedos abajo: limpiar",await J("_mesa.G.length===_mesa.P.length&&_mesa.total()")==v0)
        a=await pos(ms); await t('touchStart',[a]); await esp(600); await foto(); rd=await J("[...document.querySelectorAll('#ms-rad button')].map(b=>b.getBoundingClientRect()).filter(r=>r.left<-2||r.right>innerWidth+2||r.top<-2||r.bottom>innerHeight+2).length"); r.ok("los atajos caben alrededor",rd==0,rd)
        z=await J("(()=>{const r=document.querySelector('#ms-rad [data-r=\"1\"]').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]})()"); 
        for q in rec(a,z,6)[1:]: await t('touchMove',[q]); await pg.clock.run_for(16)
        await t('touchEnd',[]); await esp(1300); await foto(); r.ok("mantener y deslizar: cortar",await J("Object.values(_mesa.corte).some(x=>x)"))
        await J("document.querySelector('#ms-limp').click();0"); await esp(900); a=await pos(pp); T[0]=max(T[0],__import__('time').time()); await t('touchStart',[a]); await t('touchEnd',[]); await t('touchStart',[a]); await t('touchEnd',[]); await esp(1400); await foto(); r.ok("doble toque: ampliar",await J("_mesa.cam.z")>1.5)
        await J("document.querySelector('#ms-limp').click();document.querySelector('[data-l=hacienda]').click();document.querySelector('#ms-formas [data-f=anillo]').click();0"); await esp(1500); await foto()
        await J("document.querySelector('#ms-formas [data-f=columnas]').click();0"); await esp(1500); await foto()
        await J("document.querySelector('#ms-esc [data-e=nomina]').click();0"); await esp(1200); await J("document.querySelector('[data-a=ncomo]').click();0"); await esp(1200); await foto(); r.ok("Repartir propone el último mes",await J("_mesa.echado.reduce((a,b)=>a+b,0)")==50000,await J("JSON.stringify([_mesa.echado,_mesa.CUB])"))
        await J("document.querySelector('#ms-esc [data-e=sacar]').click();0"); await esp(1300); a=await pos(ms); await cam(rec(a,(a[0]+70,a[1]+60))); await esp(900); await foto(); im=await J("(()=>{const k=_mesa.P.findIndex(p=>p.n==='MSCI World'),c=_mesa.sacado[k];return[c,impuestoEstimado(S,'p-msci',c,gananciaPropuesta(S,'p-msci',c,0,hoyISO()),hoyISO()).importe,document.querySelector('.ms-t').innerText]})()"); r.ok("Sacar usa la Hacienda de la app",im[0] and str(round(im[1]/100))[-3:] in im[2].replace('.',''),im)
        await J("document.querySelector('#ms-esc [data-e=futuro]').click();0"); await esp(1000); M=await J("(()=>{const r=document.querySelector('#ms-mesa').getBoundingClientRect();return[r.left,r.top,r.width,r.height]})()"); await cam(rec((M[0]+M[2]*.3,M[1]+M[3]*.6),(M[0]+M[2]*.75,M[1]+M[3]*.28))); await esp(900); await foto(); r.ok("Futuro calcula al mes",await J("/al mes/.test(document.querySelector('.ms-t').innerText)"),await J("document.querySelector('.ms-t').innerText"))
        r.ok("nada se ha guardado jugando",await J("JSON.stringify(S)")==s0)
        await J("document.querySelector('#ms-esc [data-e=nomina]').click();0"); await esp(900); await J("document.querySelector('[data-a=ncomo]').click();document.querySelector('[data-a=nrev]').click();0"); await esp(900); await foto(); n0=await J("S.movimientos.length"); await J("document.querySelector('[data-a=nok]').click();0"); await esp(1200); await foto(); mv=await J("S.movimientos.slice(%d).map(m=>[m.kind,m.amount,m.posId,m.counterId,m.units])"%n0); r.ok("confirmar apunta y cierra la mesa",not await J("!!document.querySelector('#mesaapp')"),mv)
        fl=await J("document.querySelector('#flujo').hidden?null:document.querySelector('#flujo').innerText.slice(0,150)"); print("apuntados",mv,"| pantalla siguiente:",fl); r.ok("mover no cambia el patrimonio",await J("totales(S,estadoAlDia(S)).val")==v0,await J("totales(S,estadoAlDia(S)).val"))
        r.ok("la app vuelve a responder",not await J("document.querySelector('#app').inert")); print(e); r.fin(); n=len(fs); w=(n+1)//2 if W<H else 4; h=math.ceil(n/w); o=Image.new("RGB",((W+8)*w,(H+8)*h)); [o.paste(x,((W+8)*(i%w),(H+8)*(i//w))) for i,x in enumerate(fs)]; o.save('/tmp/m%d%s.png'%(W,EX)); await b.close()
asyncio.run(main())
