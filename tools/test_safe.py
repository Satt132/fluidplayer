"""Test trybu kompaktowego w prawdziwym Electronie (xvfb): zmiana rozmiaru okna, proporcje, bufory GL, powrót do poprzedniego rozmiaru.
Pomiar pamięci jest tylko orientacyjny: w piaskownicy GL działa programowo (SwiftShader), więc liczby nie odpowiadają prawdziwemu GPU.
Uruchom: python3 tools/test_safe.py   (FP_BIN = spakowana wersja zamiast node_modules/.bin/electron)"""
import asyncio, os, subprocess, sys
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def procs():
    out = subprocess.run(['ps', '-eo', 'pid,rss,cputimes,args'], capture_output=True, text=True).stdout.splitlines()[1:]
    return [l.split(None, 3) for l in out if 'fp_ud_safe' in l and 'xvfb' not in l.lower()]
def rss_mb(): return round(sum(int(x[1]) for x in procs()) / 1024)
def cpu_s(): return sum(int(x[2]) for x in procs())
async def fps(pg):
    return await pg.evaluate("new Promise(r=>{let n=0,t0=performance.now();(function f(){n++;if(performance.now()-t0<3000)requestAnimationFrame(f);else r(Math.round(n/3))})()})")
async def cpu_load(pg, secs=6):
    c0 = cpu_s(); await pg.wait_for_timeout(secs * 1000); return round((cpu_s() - c0) / secs * 100)  # % jednego rdzenia
async def main():
    subprocess.run(['rm', '-rf', '/tmp/fp_ud_safe'])
    env = dict(os.environ, FP_TEST='1')
    proc = subprocess.Popen(['xvfb-run', '-a', '-s', '-screen 0 2560x1440x24', *(([os.environ['FP_BIN']]) if os.environ.get('FP_BIN') else [os.path.join(ROOT, 'node_modules/.bin/electron'), ROOT]), '--no-sandbox', '--user-data-dir=/tmp/fp_ud_safe', '--remote-debugging-port=9334', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        async with async_playwright() as p:
            b = None
            for _ in range(40):
                try: b = await p.chromium.connect_over_cdp('http://127.0.0.1:9334'); break
                except Exception: await asyncio.sleep(1)
            assert b, 'brak Electrona'
            pg = None
            for _ in range(20):
                for c in b.contexts:
                    for q in c.pages:
                        if 'FluidPlayer.html' in q.url: pg = q
                if pg: break
                await asyncio.sleep(1)
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.reload(); await pg.wait_for_function('window.__t && window.fpApp', timeout=20000); await pg.wait_for_timeout(1500)
            print('API:', await pg.evaluate("['getSafe','setSafe','cutoutRelease'].map(k=>typeof window.fpApp[k])"))
            await pg.evaluate("()=>{__t.UI.mask='halftone'; document.querySelector('#sg-sc [data-v=matrix]').click();}"); await pg.wait_for_timeout(2500)
            await pg.evaluate("document.querySelector('#play').click()"); await pg.wait_for_timeout(1500)
            full = await pg.evaluate("[window.outerWidth, window.outerHeight]"); r0 = rss_mb()
            print('okno pełne', full, 'RSS MB', r0, 'CPU % rdzenia (SwiftShader)', await cpu_load(pg), 'rAF/s', await fps(pg))
            await pg.click('#bsafe'); await pg.wait_for_timeout(2500)
            sm = await pg.evaluate("[window.outerWidth, window.outerHeight, document.getElementById('app').className, document.getElementById('glc').width, document.getElementById('mkc').width, document.getElementById('gl').width]")
            print('okno kompaktowe', sm, 'proporcje', round(sm[0] / sm[1], 2), 'cel', round(2288 / 292, 2), 'RSS MB', rss_mb(), 'CPU %', await cpu_load(pg), 'rAF/s', await fps(pg))
            p1 = await pg.evaluate("__t.S.pos"); await pg.wait_for_timeout(1500); p2 = await pg.evaluate("__t.S.pos")
            print('odtwarzanie w trybie kompaktowym: pozycja', round(p1, 2), '->', round(p2, 2), 'gra' if p2 > p1 else 'NIE GRA')
            await pg.click('#bsafe'); await pg.wait_for_timeout(2500)
            back = await pg.evaluate("[window.outerWidth, window.outerHeight, document.getElementById('app').className, document.getElementById('glc').width]")
            print('okno po powrocie', back, 'RSS MB', rss_mb(), 'ten sam rozmiar:', back[:2] == full)
            await pg.keyboard.press('k'); await pg.wait_for_timeout(1500); await pg.keyboard.press('k'); await pg.wait_for_timeout(1500)
            print('po K K', await pg.evaluate("[window.outerWidth, window.outerHeight]"), 'errs', errs)
    finally:
        proc.terminate(); subprocess.run(['pkill', '-f', 'fp_ud_safe']); subprocess.run(['pkill', 'Xvfb'])
asyncio.run(main())
