"""Panel kolejki: otwieranie z przycisku, tekst źródła, losowanie, kliknięcie utworu, Esc."""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from playwright.async_api import async_playwright
from stepper import boot
async def main():
    async with async_playwright() as p:
        b, pg, errs = await boot(p)
        await pg.evaluate("__step(3,50)")
        await pg.click('#que'); await pg.wait_for_timeout(900); await pg.evaluate("__step(2,50)"); await pg.wait_for_timeout(300); await pg.evaluate("__step(1,50)")
        print('on', await pg.evaluate("[document.getElementById('qp').classList.contains('on'), document.getElementById('que').getAttribute('aria-pressed'), document.getElementById('qinfo').innerText, document.getElementById('qlist').children.length]"))
        for _ in range(30):
            await pg.evaluate('__step(1,50)')
        await pg.wait_for_timeout(300); await pg.evaluate('__step(1,50)')
        print('szerokosc sceny qw -> sprawdz zrzut'); await pg.screenshot(path='/tmp/q1.png')
        await pg.evaluate("document.getElementById('shuf').click()"); await pg.evaluate("__step(2,50)")
        print('shuf', await pg.evaluate("document.getElementById('qinfo').innerText.replace(/\\n/g,' | ')"), await pg.evaluate("document.getElementById('qnh').textContent"))
        await pg.evaluate("document.getElementById('shuf').click()"); await pg.evaluate("__step(2,50)")
        before = await pg.evaluate("__t.S.i")
        await pg.evaluate("document.querySelector('#qlist .tk').click()"); await pg.evaluate("__step(2,50)")
        print('klik: S.i', before, '->', await pg.evaluate("[__t.S.i, __t.S.playing]"))
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(400); await pg.evaluate("__step(2,50)")
        print('esc', await pg.evaluate("[document.getElementById('qp').classList.contains('on'), __t.S.que]"))
        await pg.click('#que'); await pg.wait_for_timeout(700); await pg.click('#qclose'); await pg.evaluate("__step(2,50)")
        print('close', await pg.evaluate("document.getElementById('qp').classList.contains('on')"), 'errs', errs)
        await pg.click('#que'); await pg.wait_for_timeout(900); await pg.evaluate("__step(3,50)"); await pg.wait_for_timeout(300); await pg.evaluate("__step(1,50)")
        await pg.screenshot(path='/tmp/q2.png')
        await b.close()
asyncio.run(main())
