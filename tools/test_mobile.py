# Test klienta mobilnego w Chrome (widok telefonu) przeciwko atrapie hosta (tools/mock_host.js na porcie 18787).
# Uruchomienie: node tools/mock_host.js & ; python3 tools/test_mobile.py
import asyncio, subprocess, sys
from playwright.async_api import async_playwright
URL = 'http://127.0.0.1:18787/#t=TESTTOKEN_0123456789abcdef'
async def main():
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append('PAGE: ' + str(e))); pg.on('console', lambda m: errs.append('CON: ' + m.text) if m.type == 'error' else None)
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        assert await pg.evaluate("location.hash") == '', 'token zniknął z adresu'
        await pg.screenshot(path='/tmp/m0_lib.png')
        txt = await pg.inner_text('#lib-sub'); print('sub:', txt); assert '24 utwory' in txt or '24 utworów' in txt, txt
        assert await pg.locator('.pc').count() == 3
        # playlista + szukanie
        await pg.click('.pc >> nth=0'); await pg.wait_for_timeout(600)
        n0 = await pg.locator('#pl-body .row').count(); assert n0 == 12, n0
        await pg.fill('#q-pl', 'tlen'); await pg.wait_for_timeout(200)
        n1 = await pg.locator('#pl-body .row').count(); print('po szukaniu', n1); assert 0 < n1 < n0
        await pg.fill('#q-pl', ''); await pg.wait_for_timeout(200)
        await pg.screenshot(path='/tmp/m1_pl.png')
        # granie
        await pg.click('#pl-body .row >> nth=2'); await pg.wait_for_timeout(2500)
        st = await pg.evaluate("({t: document.getElementById('au').currentTime, p: document.getElementById('au').paused, src: document.getElementById('au').src.slice(0,40)})"); print('audio', st)
        assert not st['p'] and st['t'] > 0.5, st
        await pg.screenshot(path='/tmp/m2_mini.png')
        await pg.click('#m-op'); await pg.wait_for_timeout(500); await pg.screenshot(path='/tmp/m3_player.png')
        assert await pg.is_visible('#v-player')
        # pauza / wznowienie
        await pg.click('#b-pp'); await pg.wait_for_timeout(300); assert await pg.evaluate("document.getElementById('au').paused")
        await pg.click('#b-pp'); await pg.wait_for_timeout(500); assert not await pg.evaluate("document.getElementById('au').paused")
        # przewijanie kliknięciem w pasek
        box = await pg.locator('#p-sk').bounding_box(); await pg.mouse.click(box['x'] + box['width'] * 0.5, box['y'] + 22); await pg.wait_for_timeout(500)
        ct = await pg.evaluate("document.getElementById('au').currentTime"); d = await pg.evaluate("document.getElementById('au').duration"); print('seek', ct, d); assert ct > d * 0.35, (ct, d)
        # następny, losowo, powtarzanie
        t0 = await pg.inner_text('#p-t'); await pg.click('#b-nx'); await pg.wait_for_timeout(1200); t1 = await pg.inner_text('#p-t'); print(t0, '->', t1); assert t0 != t1
        await pg.click('#b-sh'); assert await pg.evaluate("window.FPM.Q.shuf"); await pg.click('#b-rp'); await pg.click('#b-rp'); assert await pg.evaluate("window.FPM.Q.rep") == 2
        await pg.screenshot(path='/tmp/m4_player2.png')
        # pamięć: dociąganie następnych utworów (bufor wyprzedzający)
        await pg.wait_for_timeout(7000)
        cached = await pg.evaluate("Object.keys(window.FPM.CACHE())"); print('w pamięci:', cached); assert len(cached) >= 1, cached
        # kolejka
        await pg.click('#p-q'); await pg.wait_for_timeout(500); await pg.screenshot(path='/tmp/m5_queue.png')
        assert await pg.locator('#q-body [data-q]').count() >= 5
        order0 = await pg.evaluate("window.FPM.Q.ids.slice()")
        hb = await pg.locator('#q-body .handle >> nth=0').bounding_box()
        await pg.mouse.move(hb['x'] + 20, hb['y'] + 20); await pg.mouse.down(); await pg.mouse.move(hb['x'] + 20, hb['y'] + 20 + 140, steps=8); await pg.mouse.up(); await pg.wait_for_timeout(300)
        order1 = await pg.evaluate("window.FPM.Q.ids.slice()"); print('kolejność zmieniona:', order0 != order1); assert order0 != order1 and sorted(order0) == sorted(order1)
        # host
        await pg.go_back(); await pg.wait_for_timeout(200)
        await pg.click('#p-src'); await pg.wait_for_timeout(400); await pg.screenshot(path='/tmp/m6_host.png')
        assert 'Połączono' in await pg.inner_text('#h-body')
        # zapis stanu kolejki
        q = await pg.evaluate("localStorage.getItem('fpm.q')"); assert q and 'ids' in q
        print('OK online'); print('błędy:', errs); assert not errs, errs
    await b.close()
async def offline():
    # klient jako lokalna strona (symulacja powłoki Capacitor): serwuje python http.server, host wyłączony
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
        ctx = await b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8777/index.html'); await pg.wait_for_timeout(500)
        # sparowanie z hostem online
        await pg.fill('#pr-in', 'http://127.0.0.1:18787/#t=TESTTOKEN_0123456789abcdef'); await pg.click('#pr-ok'); await pg.wait_for_timeout(2500)
        assert await pg.is_visible('#v-lib'), await pg.inner_text('#pr-err')
        await pg.click('.pc >> nth=0'); await pg.wait_for_timeout(500); await pg.click('#pl-body .row >> nth=0'); await pg.wait_for_timeout(9000)  # gra i dociąga następne
        cached = await pg.evaluate("Object.keys(window.FPM.CACHE())"); print('w pamięci przed wyłączeniem hosta:', cached); assert len(cached) >= 1
        await pg.click('#b-pp') if await pg.is_visible('#b-pp') else None
        subprocess.run(['pkill', '-f', 'mock_host.js']); await pg.wait_for_timeout(500)
        await pg.reload(); await pg.wait_for_timeout(2500)
        assert await pg.is_visible('#v-pl'), 'po przeładowaniu wraca ten sam widok'
        assert 'wyłączony' in (await pg.inner_text('#hc-pl')).lower(), await pg.inner_text('#hc-pl')
        await pg.screenshot(path='/tmp/m8_offline_pl.png')
        await pg.click('#v-pl [data-back]'); await pg.wait_for_timeout(400); await pg.screenshot(path='/tmp/m7_offline_lib.png')
        assert 'wyłączony' in (await pg.inner_text('#hc-lib')).lower()
        await pg.click('.pc >> nth=0'); await pg.wait_for_timeout(500)
        dim = await pg.locator('#pl-body .row.dim').count(); ok = await pg.locator('#pl-body .row:not(.dim)').count(); print('offline: wymagają hosta', dim, ', z pamięci', ok); assert dim > 0 and ok >= 1
        await pg.click('#pl-body .row.dim >> nth=0'); await pg.wait_for_timeout(300); assert 'wymaga hosta' in (await pg.inner_text('#toast')).lower()
        await pg.click('#pl-body .row:not(.dim) >> nth=0'); await pg.wait_for_timeout(1500)
        assert not await pg.evaluate("document.getElementById('au').paused"), 'utwór z pamięci powinien grać offline'
        print('OK offline')
        print('błędy strony:', errs); assert not errs
        await b.close()
mode = sys.argv[1] if len(sys.argv) > 1 else 'online'
asyncio.run(main() if mode == 'online' else offline())
