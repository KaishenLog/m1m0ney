"""2.23 · Arrastre desde el «+» y foto corta. Uso: test-223.py [ancho alto]"""
import sys,asyncio; sys.path.insert(0,__import__("os").path.dirname(__import__("os").path.abspath(__file__)))
from base_ui import *
from PIL import Image
W=int(sys.argv[1]) if len(sys.argv)>1 else 390; H=int(sys.argv[2]) if len(sys.argv)>2 else 844
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); c,pg,e=await abrir(b,con_yahoo(datos(gastoMensual=185000)),w=W,h=H,precio={"v":76.0}); cdp=await c.new_cdp_session(pg); J=pg.evaluate; fs=[]; r=Res()
        async def foto(): 
            f="/tmp/w%d.png"%len(fs); await pg.screenshot(path=f); fs.append(Image.open(f).convert("RGB").resize((W,H)))
        async def t(k,P): await cdp.send('Input.dispatchTouchEvent',{'type':k,'touchPoints':[{'x':x,'y':y} for x,y in P]})
        async def va(a,z,n=8):
            for i in range(1,n+1): await t('touchMove',[(a[0]+(z[0]-a[0])*i/n,a[1]+(z[1]-a[1])*i/n)]); await pg.clock.run_for(16)
        esp=lambda ms:pg.clock.run_for(ms)
        m=await J("(()=>{const r=document.querySelector('#tabbar .mas').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]})()"); C=lambda:J("_rueda.st.C")
        await t('touchStart',[m]); await va(m,(m[0]+40,m[1]-40)); c1=await C(); r.ok("arrastrar abre el abanico",await J("_rueda.st.abierta&&_rueda.st.modo")=="gesto")
        await va((m[0]+40,m[1]-40),c1[3]); await esp(500); await pg.wait_for_timeout(200); await foto(); r.ok("Moví señalado, con dos apuntes",await J("[_rueda.st.sel,_rueda.st.ops.length]")==[3,2],await J("_rueda.st.ops.map(x=>x.t)"))
        q=await J("(()=>{const r=document.querySelector('.ab-op').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2,r.left,r.right]})()"); r.ok("los apuntes caben",q[2]>=0 and q[3]<=W,q)
        await va(c1[3],q[:2]); await esp(400); await pg.wait_for_timeout(200); await foto(); await t('touchEnd',[]); await esp(900); await foto(); r.ok("soltar en el apunte abre Moví relleno",await J("!document.querySelector('#flujo').hidden&&/Moví/.test(document.querySelector('#flujo').innerText)&&document.querySelector('#pantalla')?.innerText.replace(/\\s/g,'')"),await J("document.querySelector('#flujo').innerText.slice(0,200)"))
        await J("cerrarFlujo();0"); await esp(300)
        await t('touchStart',[m]); await va(m,c1[2]); await t('touchEnd',[]); await esp(600); r.ok("soltar en Salió abre Salió",await J("/Salió/.test(document.querySelector('#flujo').innerText)")); await J("cerrarFlujo();0"); await esp(300)
        await t('touchStart',[m]); await va(m,c1[1]); await va(c1[1],m); await t('touchEnd',[]); await esp(600); r.ok("volver al «+» no hace nada",await J("document.querySelector('#flujo').hidden&&document.querySelector('#hoja').hidden&&!_rueda.st.abierta"))
        await t('touchStart',[m]); await esp(500); await t('touchEnd',[]); await esp(500); await foto(); r.ok("mantener y soltar lo deja abierto",await J("_rueda.st.abierta&&_rueda.st.modo")=="fija")
        await pg.touchscreen.tap(*c1[0]); await esp(900); r.ok("tocar Foto abre la foto",await J("!document.querySelector('#flujo').hidden&&/Foto de/.test(document.querySelector('#flujo').innerText)")); await J("cerrarFlujo();0"); await esp(300)
        await pg.touchscreen.tap(*m); await esp(800); r.ok("un toque abre Dime",await J("!!document.querySelector('#hoja [name=dime]')")); await J("cerrarHoja();0"); await esp(500)
        await t('touchStart',[(200,200)]); await va((200,200),(200,480)); await t('touchEnd',[]); await esp(400); r.ok("tirar hacia abajo ya no abre nada",await J("!_rueda.st.abierta"))
        v0=await J("totales(S,estadoAlDia(S)).val"); await J("flujoCorte(['p-rem','p-nom']);0"); await esp(900); await foto(); r.ok("foto corta con 2 cifras",await J("document.querySelectorAll('.ct-fila input').length")==2)
        await pg.fill("[name='ct:p-rem']","20.000,50"); await pg.click("[data-f=ctListo]"); await esp(900); await foto(); tx=await J("document.querySelector('#flujo').innerText"); r.ok("lleva al cierre de siempre","Guardar" in tx or "guardar" in tx,tx[:200])
        await J("document.querySelector('#flujo .btn.prim').click();0"); await esp(1500); r.ok("guarda bien la cifra",await J("estadoAlDia(S).v['p-rem'].val")==2000050,await J("estadoAlDia(S).v['p-rem'].val"))
        print(e); r.fin(); o=Image.new("RGB",((W+10)*len(fs),H)); [o.paste(x,((W+10)*i,0)) for i,x in enumerate(fs)]; o.save('/tmp/e3.png'); await b.close()
asyncio.run(main())
