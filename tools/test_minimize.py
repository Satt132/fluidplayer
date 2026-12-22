"""Odtwarza błąd 'zapętlenie ostatniej sekundy po zminimalizowaniu okna':
pętla rysowania staje na ~2 s (rAF zatrzymany), a dźwięk gra dalej.
Po wznowieniu pozycja ma być bliska rzeczywistej (nie cofnięta)."""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from playwright.async_api import async_playwright
from stepper import ARGS, INIT, URL, CHROME
WAV = os.environ.get('FP_WAV', '/tmp/Test Band - Alpha 124.wav')
async def main(hb=False):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=ARGS + ['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1500, 'height': 870}); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.add_init_script(INIT)
        await pg.goto(URL + ('#test&hb' if hb else '#test')); await pg.wait_for_timeout(600); await pg.evaluate("__step(3,50)")
        await pg.evaluate("document.getElementById('bset').click()"); await pg.evaluate("__step(5,50)")
        await pg.evaluate("document.getElementById('sclose').click()"); await pg.evaluate("__step(5,50)")
        await pg.click('#blib'); await pg.evaluate("__step(5,50)")
        await pg.set_input_files('#lfile', [WAV]); await pg.wait_for_selector('#tks .tk', state='attached'); await pg.wait_for_timeout(800); await pg.evaluate("__step(3,50)")
        await pg.evaluate("document.querySelector('#tks .tk').click()"); await pg.evaluate("__step(3,50)")
        await pg.wait_for_timeout(300)
        for _ in range(20):
            await pg.evaluate("__step(1,50)"); await pg.wait_for_timeout(50)
        r0 = await pg.evaluate("[__t.S.pos, __t.S.playing]")
        await pg.wait_for_timeout(2500)   # okno 'zminimalizowane': brak klatek
        if hb: print('TIMER (bez klatek) pozycja:', await pg.evaluate('__t.S.pos'))
        r1 = await pg.evaluate("(()=>{__step(1,50); var a=[...document.querySelectorAll('audio')]; return [__t.S.pos, __t.S.playing]})()")
        await pg.evaluate("__step(1,50)"); await pg.wait_for_timeout(100); await pg.evaluate("__step(1,50)")
        r2 = await pg.evaluate("[__t.S.pos, __t.S.playing]")
        print('przed', r0, 'po wznowieniu', r1, 'chwilę później', r2, 'errs', errs)
        await b.close()
asyncio.run(main()); asyncio.run(main(hb=True))
