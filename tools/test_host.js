// Test jednostkowy hosta (bez Electrona): atrapa okna programu odpowiada na pytania hosta jak renderer.
// Uruchomienie: node tools/test_host.js
'use strict';
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { Host, isTs, isLan, isLoop, normIp } = require('../host');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fp-host-'));
const web = path.join(tmp, 'www'); fs.mkdirSync(web);
fs.writeFileSync(path.join(web, 'index.html'), '<!doctype html><title>klient</title>');
const audio = crypto.randomBytes(3 * 1024 * 1024 + 123); // 3 MB losowych bajtów udających plik
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
let readCalls = 0;
const lib = { rev: 'r1', tracks: [{ id: 'a1', t: 'Tytuł', a: 'Wykonawca', d: 200, sz: audio.length, fn: 'x.mp3', cv: 5, c: ['#111', '#222', '#333'] }], playlists: [{ id: 'p1', name: 'Lista', ids: ['a1'], cv: 0 }] };
let host;
const win = {
  isDestroyed: () => false,
  webContents: {
    isDestroyed: () => false,
    send: (ch, r) => {
      assert.strictEqual(ch, 'fp:host:req');
      setImmediate(() => {
        if (r.k === 'lib') host.reply(r.rid, true, lib);
        else if (r.k === 'stat') host.reply(r.rid, true, r.id === 'a1' ? { size: audio.length, fn: 'x.mp3' } : null);
        else if (r.k === 'read') { readCalls++; const ab = new Uint8Array(audio.subarray(r.s, r.e)); host.reply(r.rid, true, ab.buffer.slice(ab.byteOffset, ab.byteOffset + ab.byteLength)); }
        else if (r.k === 'cover') host.reply(r.rid, true, r.id === 'a1' ? new Uint8Array(JPG) : null);
        else host.reply(r.rid, false, 'nieznane');
      });
    },
  },
};
let blockers = 0;
host = new Host({ userData: tmp, webRoot: web, version: '0.0.0-test', getWin: () => win, power: { start: () => ++blockers, stop: () => { blockers--; } } });

function get(p, headers, method) {
  return new Promise((res, rej) => {
    const q = http.request({ host: '127.0.0.1', port: host.cfg.port, path: p, method: method || 'GET', headers: headers || {} }, (r) => { const ch = []; r.on('data', (c) => ch.push(c)); r.on('end', () => res({ s: r.statusCode, h: r.headers, b: Buffer.concat(ch) })); });
    q.on('error', rej); q.end();
  });
}

(async () => {
  // adresy
  assert(isTs('100.64.0.1') && isTs('100.127.255.1') && !isTs('100.128.0.1') && !isTs('100.63.0.1') && isTs('fd7a:115c:a1e0::1'));
  assert(isLan('192.168.1.5') && isLan('10.0.0.1') && isLan('172.16.0.1') && !isLan('172.32.0.1') && !isLan('8.8.8.8'));
  assert(isLoop('127.0.0.1') && isLoop('::1') && normIp('::ffff:1.2.3.4') === '1.2.3.4');
  assert(!host.allowed('8.8.8.8') && host.allowed('::ffff:100.100.1.1') && !host.allowed('192.168.1.5'));
  host.cfg.scope = 'lan'; assert(host.allowed('192.168.1.5')); host.cfg.scope = 'tailscale';

  host.cfg.port = 18787;
  let st = await host.set({ enabled: true, port: 18787 });
  assert(st.on && !st.err, 'host powinien wystartować: ' + st.err); assert.strictEqual(blockers, 1, 'blokada usypiania');
  const T = host.cfg.token;
  assert(T.length >= 32);

  // klient statyczny bez tokenu, API tylko z tokenem
  let r = await get('/'); assert.strictEqual(r.s, 200); assert(/klient/.test(r.b.toString())); assert.strictEqual(r.h['access-control-allow-origin'], '*');
  r = await get('/api/ping'); assert.strictEqual(r.s, 401);
  r = await get('/api/ping?t=zly'); assert.strictEqual(r.s, 401);
  r = await get('/api/ping?t=' + T); assert.strictEqual(r.s, 200); assert.strictEqual(JSON.parse(r.b).ok, true);
  r = await get('/api/ping', { Authorization: 'Bearer ' + T }); assert.strictEqual(r.s, 200);
  r = await get('/api/library?t=' + T); assert.strictEqual(r.s, 200); assert.strictEqual(JSON.parse(r.b).tracks.length, 1);
  r = await get('/api/library?t=' + T + '&rev=r1'); assert.strictEqual(JSON.parse(r.b).same, true);
  r = await get('/nic'); assert.strictEqual(r.s, 404);
  r = await get('/api/ping', {}, 'OPTIONS'); assert.strictEqual(r.s, 204);

  // audio: całość, zakresy, końcówka, błędy
  r = await get('/api/audio/a1?t=' + T); assert.strictEqual(r.s, 200); assert(r.b.equals(audio), 'całość'); assert.strictEqual(r.h['accept-ranges'], 'bytes'); assert.strictEqual(r.h['content-type'], 'audio/mpeg');
  r = await get('/api/audio/a1?t=' + T, { Range: 'bytes=100-199' }); assert.strictEqual(r.s, 206); assert(r.b.equals(audio.subarray(100, 200))); assert.strictEqual(r.h['content-range'], 'bytes 100-199/' + audio.length);
  r = await get('/api/audio/a1?t=' + T, { Range: 'bytes=' + (1024 * 1024 - 5) + '-' + (1024 * 1024 + 9) }); assert(r.b.equals(audio.subarray(1024 * 1024 - 5, 1024 * 1024 + 10)), 'zakres na granicy kawałków');
  r = await get('/api/audio/a1?t=' + T, { Range: 'bytes=' + (audio.length - 50) + '-' }); assert.strictEqual(r.s, 206); assert(r.b.equals(audio.subarray(audio.length - 50)));
  r = await get('/api/audio/a1?t=' + T, { Range: 'bytes=-77' }); assert(r.b.equals(audio.subarray(audio.length - 77)));
  r = await get('/api/audio/a1?t=' + T, { Range: 'bytes=' + audio.length + '-' }); assert.strictEqual(r.s, 416);
  r = await get('/api/audio/a1?t=' + T, { Range: 'bytes=abc' }); assert.strictEqual(r.s, 416);
  r = await get('/api/audio/nie?t=' + T); assert.strictEqual(r.s, 404);
  r = await get('/api/audio/a1?t=' + T, {}, 'HEAD'); assert.strictEqual(r.s, 200); assert.strictEqual(+r.h['content-length'], audio.length); assert.strictEqual(r.b.length, 0);

  // przerwane pobieranie nie zawiesza hosta
  await new Promise((res) => { const q = http.get({ host: '127.0.0.1', port: 18787, path: '/api/audio/a1?t=' + T }, (rs) => { rs.once('data', () => { q.destroy(); res(); }); }); });
  await new Promise((res) => setTimeout(res, 150));
  r = await get('/api/ping?t=' + T); assert.strictEqual(r.s, 200);

  // okładki (z pamięcią podręczną)
  const before = readCalls;
  r = await get('/api/cover/a1?t=' + T + '&s=160&v=5'); assert.strictEqual(r.s, 200); assert.strictEqual(r.h['content-type'], 'image/jpeg'); assert(r.b.equals(JPG));
  r = await get('/api/cover/a1?t=' + T + '&s=160&v=5'); assert(r.b.equals(JPG));
  r = await get('/api/cover/b?t=' + T); assert.strictEqual(r.s, 404);
  assert.strictEqual(readCalls, before);

  // limiter błędnych tokenów
  for (let i = 0; i < 9; i++) await get('/api/ping?t=x' + i);
  r = await get('/api/ping?t=' + T); assert.strictEqual(r.s, 429, 'po serii błędów blokada');
  host.fails.clear();

  // nowy token unieważnia stary
  const old = T; host.regen(); r = await get('/api/ping?t=' + old); assert.strictEqual(r.s, 401); r = await get('/api/ping?t=' + host.cfg.token); assert.strictEqual(r.s, 200);

  // stan, zmiana portu, wyłączenie
  st = host.state(); assert(st.on && st.clients.length >= 1);
  st = await host.set({ port: 18788 }); assert(st.on && st.port === 18788);
  st = await host.set({ enabled: false }); assert(!st.on); assert.strictEqual(blockers, 0);
  await assert.rejects(get('/api/ping'), /ECONNREFUSED/);
  assert(JSON.parse(fs.readFileSync(path.join(tmp, 'host.json'), 'utf8')).token === host.cfg.token, 'token zapisany');
  const h2 = new Host({ userData: tmp, webRoot: web, version: 'x', getWin: () => win, power: null }); assert.strictEqual(h2.cfg.token, host.cfg.token); assert.strictEqual(h2.cfg.port, 18788);

  // zajęty port
  const blocker = http.createServer().listen(18790, '0.0.0.0'); await new Promise((res) => blocker.once('listening', res));
  st = await host.set({ enabled: true, port: 18790 }); assert(!st.on && /zajęty/.test(st.err), 'zajęty port: ' + st.err);
  blocker.close(); await host.set({ enabled: false });
  console.log('OK: test_host.js');
  process.exit(0);
})().catch((e) => { console.error('BŁĄD', e); process.exit(1); });
