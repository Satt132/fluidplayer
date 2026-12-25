"""Test Ożywienia obrazu w prawdziwym Electronie (xvfb) z prawdziwym modelem i okładkami z /tmp/cut/paths.txt.
Uruchom: python3 tools/test_cutout.py   (WIDE=1: z wycinkiem okładki dla okna głównego; potrzebuje models/isnet-general-use.onnx i okładek; nie działa bez nich)"""
import asyncio, base64, os, subprocess, sys, time
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IDS = open('/tmp/cut/paths.txt').read().split()
PICK = [int(a) for a in (sys.argv[1:] or ['6', '9', '3', '17'])]
def cover(n):
    from PIL import Image; import io
    im = Image.open(f'/mnt/user-data/uploads/{IDS[n-1]}-image.png').convert('RGB'); im.thumbnail((900, 900))
    b = io.BytesIO(); im.save(b, 'JPEG', quality=88); return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
STEP = "(()=>{const o=window.requestAnimationFrame;})()"
async def main():
    subprocess.run(['rm', '-rf', '/tmp/fp_ud_test'])
    env = dict(os.environ, FP_TEST='1')
    proc = subprocess.Popen(['xvfb-run', '-a', '-s', '-screen 0 2560x1440x24', *(([os.environ['FP_BIN']]) if os.environ.get('FP_BIN') else [os.path.join(ROOT, 'node_modules/.bin/electron'), ROOT]), '--no-sandbox', '--user-data-dir=/tmp/fp_ud_test', '--remote-debugging-port=9333', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    try:
        async with async_playwright() as p:
            b = None
            for _ in range(40):
                try: b = await p.chromium.connect_over_cdp('http://127.0.0.1:9333'); break
                except Exception: await asyncio.sleep(1)
            assert b, 'brak Electrona'
            pg = None
            for _ in range(20):
                for c in b.contexts:
                    for q in c.pages:
                        if 'FluidPlayer.html' in q.url: pg = q
                if pg: break
                await asyncio.sleep(1)
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: print('console', m.type, m.text) if m.type in ('error', 'warning') else None)
            await pg.reload(); await pg.wait_for_timeout(1500)
            await pg.wait_for_function('window.__t && window.fpApp', timeout=20000)
            print('fpApp:', await pg.evaluate('Object.keys(window.fpApp)'))
            print('status:', await pg.evaluate('window.fpApp.cutoutStatus()'))
            print('keys:', await pg.evaluate('Object.keys(__t)'))
            print('size:', await pg.evaluate("[innerWidth, innerHeight, document.getElementById('app').dataset.sz]"))
            await pg.evaluate("()=>{__t.UI.mask='halftone'; document.querySelector('#sg-sc [data-v=matrix]').click();}")
            for i, n in enumerate(PICK):
                c = cover(n)
                t0 = time.time(); await pg.evaluate("__t.CO.dyn='wait'")
                await pg.evaluate("([c,i,w])=>{ const T=__t.TR[i%2]; T.cover=c; T.crop=w?[0.1,0.1,0.8,0.8*0.4584*1.0]:null; T.c=['#888','#aaa','#444']; __t.S.i=i%2; if(window.__app) window.__app.render(); }", [c, i, bool(os.environ.get('WIDE'))])
                res = None
                for k in range(120):
                    await pg.wait_for_timeout(250)
                    d = await pg.evaluate("__t.CO.dyn + '|' + (__t.MK.co||[]).join(',')")
                    if d.startswith('ok') or d.startswith('bad'): res = d; break
                    if k == 119: res = 'TIMEOUT ' + d
                print(f'okładka {n}: {res} po {time.time()-t0:.1f}s')
                await pg.wait_for_timeout(2500)
                await pg.screenshot(path=f'/tmp/co_{n}.png')
            print('cache IDB:', await pg.evaluate("new Promise(r=>{const q=indexedDB.open('plr-cut');q.onsuccess=()=>{const t=q.result.transaction('m').objectStore('m').count();t.onsuccess=()=>r(t.result)}})"))
            def procs():
                o = subprocess.run("ps -eo rss,args | grep -- '--type=utility' | grep -v grep | awk '{s+=$1; n++} END {print n+0, int(s/1024)}'", shell=True, capture_output=True, text=True).stdout.split(); return o
            print('procesy utility (liczba, MB) zaraz po pracy:', procs())
            await pg.wait_for_timeout(36000)
            print('procesy utility po 36 s bezczynności:', procs())
            print('errors:', errs)
    finally:
        proc.terminate(); subprocess.run(['pkill', '-f', 'node_modules/electron/dist/electron']); subprocess.run(['pkill', '-f', 'linux-unpacked'])
asyncio.run(main())
