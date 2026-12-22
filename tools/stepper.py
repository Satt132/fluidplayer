import asyncio, math, os, io, base64
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__))
APP=os.environ.get('FP_HTML') or os.path.join(HERE,'..','FluidPlayer.html')
URL='file://'+os.path.abspath(APP)
CHROME=os.environ.get('FP_CHROME','/usr/bin/google-chrome')
ARGS=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
INIT="""window.__raf=[]; window.requestAnimationFrame=function(cb){window.__raf.push(cb);return 1;}; window.__ts=0;
window.__step=function(n,dtms){for(var i=0;i<n;i++){var q=window.__raf; window.__raf=[]; window.__ts+=dtms; q.forEach(function(cb){cb(window.__ts)});}};"""
async def boot(p, w=1500, h=870, covers=True):
    b=await p.chromium.launch(executable_path=CHROME,args=ARGS); pg=await b.new_page(viewport={'width':w,'height':h}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.add_init_script(INIT)
    await pg.goto(URL+'#test'); await pg.wait_for_timeout(600)
    await pg.evaluate("__step(3,50)")
    if covers:
        c1=fake_cover(0); c2=fake_cover(1)
        await pg.evaluate("([a,b])=>{__t.TR[0].cover=a; __t.TR[0].c=['#c98a4b','#e9c46a','#7a4a2a']; __t.TR[1].cover=b; __t.TR[1].c=['#2a4a8a','#e8c070','#101a30']; __t.S.i=0; document.querySelector('#sg-sc [data-v=matrix]').click(); }", [c1,c2])
    return b,pg,errs


def fake_cover(n):
    """Syntetyczna okładka do testów (bez prawdziwych obrazów)."""
    from PIL import Image, ImageDraw
    im=Image.new('RGB',(600,600),(30,30,40)); d=ImageDraw.Draw(im)
    for i in range(12):
        c=((60+i*15+n*70)%255,(120+i*9)%255,(200-i*10+n*40)%255); d.ellipse((60+i*20,60+i*20+n*30,540-i*20,540-i*20),outline=c,width=14)
    b=io.BytesIO(); im.save(b,'JPEG',quality=85); return 'data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode()
