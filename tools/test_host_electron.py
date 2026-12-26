"""Test hosta w prawdziwym Electronie (xvfb): import syntetycznych utworów do biblioteki, włączenie hosta przez IPC (jak z Ustawień),
potem zapytania HTTP z zewnątrz: biblioteka, audio z Range (bajt w bajt jak plik), okładka, token, wyłączenie.
Uruchom: python3 tools/test_host_electron.py"""
import asyncio, os, subprocess, json, urllib.request, urllib.error
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILES = ['/tmp/Test Band - Alpha 124.wav', '/tmp/Test Band - Bravo 128.wav', '/tmp/Krótki.wav']
def http(url, headers=None):
    try:
        r = urllib.request.urlopen(urllib.request.Request(url, headers=headers or {}), timeout=20); return r.status, r.read(), dict(r.headers)
    except urllib.error.HTTPError as e: return e.code, e.read(), dict(e.headers)
async def main():
    subprocess.run('pkill -f fp_ud_host; pkill Xvfb; true', shell=True); subprocess.run(['rm', '-rf', '/tmp/fp_ud_host'])
    env = dict(os.environ, FP_TEST='1')
    proc = subprocess.Popen(['xvfb-run', '-a', '-s', '-screen 0 2560x1440x24', os.path.join(ROOT, 'node_modules/.bin/electron'), ROOT, '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--user-data-dir=/tmp/fp_ud_host', '--remote-debugging-port=9335'], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    try:
        async with async_playwright() as p:
            b = None
            for _ in range(40):
                try: b = await p.chromium.connect_over_cdp('http://127.0.0.1:9335'); break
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
            await pg.reload(); await pg.wait_for_function('window.__t && window.fpApp', timeout=20000); await pg.wait_for_timeout(1200)
            api = await pg.evaluate("['hostState','hostSet','hostRegen','onHostReq','hostReply'].map(k=>typeof window.fpApp[k])"); print('API:', api); assert all(x == 'function' for x in api)
            # import utworów przez bibliotekę
            await pg.click('#blib'); await pg.wait_for_timeout(900)
            await pg.set_input_files('#lfile', FILES); await pg.wait_for_function("document.querySelectorAll('#tks .tk').length>=3", timeout=20000); await pg.wait_for_timeout(800)
            # strona w Ustawieniach
            await pg.click('#lclose') if await pg.locator('#lclose').count() else None
            await pg.click('#bset'); await pg.wait_for_timeout(800); await pg.click('.ni[data-pg=host]'); await pg.wait_for_timeout(500)
            await pg.screenshot(path='/tmp/h0_off.png')
            assert 'wyłączony' in (await pg.inner_text('#hs-st')).lower(), await pg.inner_text('#hs-st')
            await pg.click('#sw-hs'); await pg.wait_for_timeout(1500)
            st = await pg.evaluate("window.fpApp.hostState()"); print('stan:', {k: st[k] for k in ['on', 'port', 'scope', 'err', 'urls']}); assert st['on'] and not st['err']
            tok = st['token']; base = 'http://127.0.0.1:%d' % st['port']
            await pg.screenshot(path='/tmp/h1_on.png')
            s, body, h = http(base + '/api/ping'); assert s == 401
            s, body, h = http(base + '/api/library', {'Authorization': 'Bearer ' + tok}); lib = json.loads(body); print('biblioteka:', len(lib['tracks']), 'utwory,', len(lib['playlists']), 'playlisty, rev', lib['rev']); assert len(lib['tracks']) == 3
            t = lib['tracks'][0]; print('utwór:', {k: t[k] for k in ['id', 't', 'a', 'd', 'sz', 'fn']})
            s, full, h = http(base + '/api/audio/%s?t=%s' % (t['id'], tok)); print('audio', s, len(full), h.get('Content-Type')); assert s == 200 and len(full) == t['sz']
            src = [f for f in FILES if os.path.basename(f) == t['fn']]; assert src and os.path.getsize(src[0]) == t['sz'], 'plik źródłowy'; assert open(src[0], 'rb').read() == full, 'bajty różne od pliku'
            s, part, h = http(base + '/api/audio/%s?t=%s' % (t['id'], tok), {'Range': 'bytes=1000-5999'}); assert s == 206 and part == full[1000:6000], s
            s, part, h = http(base + '/api/audio/%s?t=%s' % (t['id'], tok), {'Range': 'bytes=-500'}); assert s == 206 and part == full[-500:]
            s, _, _ = http(base + '/api/library?t=zly'); assert s == 401
            s, same, _ = http(base + '/api/library?t=%s&rev=%s' % (tok, lib['rev'])); assert json.loads(same).get('same') is True
            # klient mobilny serwowany przez host
            s, html, h = http(base + '/'); assert s == 200 and b'FluidPlayer' in html and 'text/html' in h['Content-Type']
            s, js, h = http(base + '/app.js'); assert s == 200 and b'syncLib' in js
            # nowy token
            old = tok; st2 = await pg.evaluate("window.fpApp.hostRegen()"); assert st2['token'] != old
            s, _, _ = http(base + '/api/ping?t=' + old); assert s == 401
            s, _, _ = http(base + '/api/ping?t=' + st2['token']); assert s == 200
            # zakres i wyłączenie
            await pg.click('#sg-hscope [data-v=lan]'); await pg.wait_for_timeout(900); assert (await pg.evaluate("window.fpApp.hostState()"))['scope'] == 'lan'
            await pg.click('#sw-hs'); await pg.wait_for_timeout(1200)
            try: http(base + '/api/ping?t=' + st2['token']); raise AssertionError('host powinien być wyłączony')
            except (urllib.error.URLError, ConnectionError): pass
            # token nie trafia do localStorage ani do eksportu
            ls = await pg.evaluate("JSON.stringify(Object.assign({}, localStorage))"); assert tok not in ls and st2['token'] not in ls, 'token w localStorage!'
            print('hostjson:', os.path.exists('/tmp/fp_ud_host/host.json'), oct(os.stat('/tmp/fp_ud_host/host.json').st_mode & 0o777))
            print('błędy strony:', errs); assert not errs, errs
            print('OK: test_host_electron.py')
    finally:
        proc.terminate(); subprocess.run('pkill -f fp_ud_host; pkill Xvfb; true', shell=True)
asyncio.run(main())
