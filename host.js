'use strict';
// Tryb hosta: serwer HTTP w procesie głównym. Telefon bierze z niego listę utworów, okładki i audio (z obsługą Range).
// Biblioteka mieszka w rendererze (utwory to Bloby), więc host prosi okno programu o metadane, kawałki plików i miniatury przez IPC.
// Dostęp: tylko z tego komputera i z sieci Tailscale (opcjonalnie też z sieci lokalnej), zawsze z tokenem.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const MIME = { mp3: 'audio/mpeg', flac: 'audio/flac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac', opus: 'audio/ogg' };
const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'],
  '/icon-192.png': ['icon-192.png', 'image/png'],
  '/icon-512.png': ['icon-512.png', 'image/png'],
};
const CHUNK = 1024 * 1024;           // tyle bajtów audio na jedno pytanie do renderera
const COVER_CACHE_MAX = 48 * 1024 * 1024;
const RPC_TIMEOUT = 20000;
const DEFAULTS = { enabled: false, port: 8787, scope: 'tailscale', autostart: false, keepAwake: true, token: '' };

const normIp = (a) => { a = String(a || ''); return a.startsWith('::ffff:') ? a.slice(7) : a; };
const isLoop = (a) => a === '::1' || /^127\./.test(a);
const isTs = (a) => { const m = /^100\.(\d+)\./.exec(a); if (m) { const n = +m[1]; return n >= 64 && n <= 127; } return /^fd7a:115c:a1e0:/i.test(a); };
const isLan = (a) => /^10\./.test(a) || /^192\.168\./.test(a) || /^172\.(1[6-9]|2\d|3[01])\./.test(a) || /^169\.254\./.test(a) || /^fe80:/i.test(a) || /^f[cd][0-9a-f]{2}:/i.test(a);
const newToken = () => crypto.randomBytes(24).toString('base64url');
const toBuf = (x) => (ArrayBuffer.isView(x) ? Buffer.from(x.buffer, x.byteOffset, x.byteLength) : Buffer.from(x));

class Host {
  // opts: { userData, webRoot, version, getWin(), power: { start(), stop() } | null }
  constructor(opts) {
    this.o = opts;
    this.cfg = Object.assign({}, DEFAULTS);
    this.srv = null; this.err = '';
    this.rid = 0; this.pend = new Map();
    this.fails = new Map(); this.seen = new Map();
    this.covers = new Map(); this.coverBytes = 0; this.coverQ = 0; this.coverWait = [];
    this.blk = null;
    this.load();
  }
  file() { return path.join(this.o.userData, 'host.json'); }
  load() {
    try {
      const j = JSON.parse(fs.readFileSync(this.file(), 'utf8'));
      if (typeof j.enabled === 'boolean') this.cfg.enabled = j.enabled;
      if (Number.isInteger(j.port) && j.port >= 1024 && j.port <= 65535) this.cfg.port = j.port;
      if (j.scope === 'lan' || j.scope === 'tailscale') this.cfg.scope = j.scope;
      if (typeof j.autostart === 'boolean') this.cfg.autostart = j.autostart;
      if (typeof j.keepAwake === 'boolean') this.cfg.keepAwake = j.keepAwake;
      if (typeof j.token === 'string' && j.token.length >= 16) this.cfg.token = j.token;
    } catch (e) { /* pierwszy start */ }
    if (!this.cfg.token) { this.cfg.token = newToken(); this.save(); }
  }
  save() { try { fs.writeFileSync(this.file(), JSON.stringify(this.cfg), { mode: 0o600 }); } catch (e) { /* brak zapisu: host działa dalej */ } }

  allowed(addr) { const a = normIp(addr); return isLoop(a) || isTs(a) || (this.cfg.scope === 'lan' && isLan(a)); }
  tokOk(t) {
    if (!t) return false;
    const a = Buffer.from(String(t)), b = Buffer.from(this.cfg.token);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  blocked(ip) { const f = this.fails.get(ip); return !!(f && f.until > Date.now()); }
  fail(ip) {
    const now = Date.now(), f = this.fails.get(ip) || { n: 0, t: now, until: 0 };
    if (now - f.t > 60000) { f.n = 0; f.t = now; }
    if (++f.n >= 8) f.until = now + 120000;
    this.fails.set(ip, f);
    if (this.fails.size > 200) this.fails.clear();
  }

  // ----- most do renderera -----
  rpc(req) {
    return new Promise((resolve, reject) => {
      const w = this.o.getWin();
      if (!w || w.isDestroyed() || w.webContents.isDestroyed()) { reject(new Error('Okno programu jest zamknięte')); return; }
      const rid = ++this.rid;
      const to = setTimeout(() => { this.pend.delete(rid); reject(new Error('Program nie odpowiada')); }, RPC_TIMEOUT);
      this.pend.set(rid, { resolve, reject, to });
      w.webContents.send('fp:host:req', Object.assign({ rid }, req));
    });
  }
  reply(rid, ok, data) {
    const p = this.pend.get(rid); if (!p) return;
    this.pend.delete(rid); clearTimeout(p.to);
    if (ok) p.resolve(data); else p.reject(new Error(String(data)));
  }

  // ----- stan i konfiguracja -----
  urls() {
    const out = [], ifs = os.networkInterfaces();
    for (const k of Object.keys(ifs)) for (const i of ifs[k] || []) {
      if (i.internal || i.family !== 'IPv4') continue;
      const kind = isTs(i.address) ? 'tailscale' : isLan(i.address) ? 'lan' : 'other';
      if (kind === 'tailscale' || (this.cfg.scope === 'lan' && kind === 'lan')) out.push({ kind, ip: i.address, url: 'http://' + i.address + ':' + this.cfg.port });
    }
    out.sort((a, b) => (a.kind === 'tailscale' ? 0 : 1) - (b.kind === 'tailscale' ? 0 : 1));
    return out;
  }
  state() {
    const now = Date.now(), cl = [];
    for (const [ip, v] of this.seen) if (now - v.t < 90000) cl.push({ ip, ago: Math.round((now - v.t) / 1000) });
    return { on: !!this.srv, port: this.cfg.port, scope: this.cfg.scope, autostart: this.cfg.autostart, keepAwake: this.cfg.keepAwake, token: this.cfg.token, err: this.err, urls: this.urls(), clients: cl, host: os.hostname() };
  }
  async set(c) {
    c = c || {};
    let restart = false;
    if (Number.isInteger(c.port) && c.port >= 1024 && c.port <= 65535 && c.port !== this.cfg.port) { this.cfg.port = c.port; restart = true; }
    if ((c.scope === 'lan' || c.scope === 'tailscale') && c.scope !== this.cfg.scope) { this.cfg.scope = c.scope; this.dropAll(); }
    if (typeof c.autostart === 'boolean') this.cfg.autostart = c.autostart;
    if (typeof c.keepAwake === 'boolean') { this.cfg.keepAwake = c.keepAwake; this.blocker(); }
    if (typeof c.enabled === 'boolean') this.cfg.enabled = c.enabled;
    this.save();
    if (this.cfg.enabled) { if (restart) await this.stop(); await this.start(); } else await this.stop();
    return this.state();
  }
  regen() { this.cfg.token = newToken(); this.save(); this.dropAll(); this.seen.clear(); return this.state(); }
  dropAll() { if (this.srv && this.srv.closeAllConnections) this.srv.closeAllConnections(); }
  blocker() {
    const p = this.o.power; if (!p) return;
    const want = !!this.srv && this.cfg.keepAwake;
    if (want && this.blk == null) this.blk = p.start();
    else if (!want && this.blk != null) { p.stop(this.blk); this.blk = null; }
  }

  start() {
    return new Promise((resolve) => {
      if (this.srv) { resolve(this.state()); return; }
      this.err = '';
      const srv = http.createServer((q, r) => { this.onReq(q, r).catch(() => { try { this.send(r, 500, { error: 'Błąd hosta' }); } catch (e) { /* ignoruj */ } }); });
      srv.on('connection', (s) => { if (!this.allowed(s.remoteAddress)) s.destroy(); });
      srv.keepAliveTimeout = 30000; srv.requestTimeout = 0; srv.headersTimeout = 20000;
      let host = '::', done = false;
      const fin = () => { if (!done) { done = true; resolve(this.state()); } };
      srv.on('error', (e) => {
        if (!done && host === '::' && (e.code === 'EAFNOSUPPORT' || e.code === 'EADDRNOTAVAIL')) { host = '0.0.0.0'; srv.listen({ port: this.cfg.port, host }); return; }
        this.err = e.code === 'EADDRINUSE' ? 'Port ' + this.cfg.port + ' jest zajęty przez inny program' : String((e && e.message) || e);
        if (this.srv === srv) this.srv = null;
        this.blocker(); fin();
      });
      srv.on('listening', () => { this.srv = srv; this.blocker(); fin(); });
      srv.listen({ port: this.cfg.port, host, ipv6Only: false });
    });
  }
  stop() {
    return new Promise((resolve) => {
      const s = this.srv; this.srv = null; this.blocker();
      for (const p of this.pend.values()) { clearTimeout(p.to); p.reject(new Error('Host wyłączony')); }
      this.pend.clear();
      if (!s) { resolve(this.state()); return; }
      s.close(() => resolve(this.state()));
      if (s.closeAllConnections) s.closeAllConnections();
    });
  }

  // ----- HTTP -----
  cors(res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Range, Content-Type, If-None-Match');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Content-Length, ETag');
    res.setHeader('Access-Control-Max-Age', '600');
  }
  send(res, code, obj, extra) {
    const b = Buffer.from(JSON.stringify(obj));
    this.cors(res);
    res.writeHead(code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': b.length, 'Cache-Control': 'no-store' }, extra || {}));
    res.end(b);
  }
  async onReq(req, res) {
    const ip = normIp(req.socket.remoteAddress);
    if (req.method === 'OPTIONS') { this.cors(res); res.writeHead(204); res.end(); return; }
    if (req.method !== 'GET' && req.method !== 'HEAD') { this.send(res, 405, { error: 'Metoda niedozwolona' }); return; }
    const u = new URL(req.url, 'http://x'), p = u.pathname;
    const st = STATIC[p];
    if (st) { // sama aplikacja kliencka: nie zawiera danych ani tokenu
      let b; try { b = fs.readFileSync(path.join(this.o.webRoot, st[0])); } catch (e) { this.send(res, 404, { error: 'Brak pliku klienta' }); return; }
      this.cors(res); res.writeHead(200, { 'Content-Type': st[1], 'Content-Length': b.length, 'Cache-Control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : b); return;
    }
    if (!p.startsWith('/api/')) { this.send(res, 404, { error: 'Nie znaleziono' }); return; }
    if (this.blocked(ip)) { this.send(res, 429, { error: 'Za dużo błędnych prób, spróbuj za chwilę' }, { 'Retry-After': '120' }); return; }
    const m = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || '');
    if (!this.tokOk(m ? m[1] : u.searchParams.get('t'))) { this.fail(ip); this.send(res, 401, { error: 'Zły token' }); return; }
    this.seen.set(ip, { t: Date.now() });
    const parts = p.split('/').filter(Boolean); // ['api', 'audio', id]
    const kind = parts[1], id = parts[2] ? decodeURIComponent(parts[2]) : '';
    if (kind === 'ping') { this.send(res, 200, { ok: true, app: 'FluidPlayer', v: this.o.version, name: os.hostname(), t: Date.now() }); return; }
    try {
      if (kind === 'library') return await this.library(req, res, u);
      if (kind === 'audio' && id) return await this.audio(req, res, id);
      if (kind === 'cover' && id) return await this.cover(req, res, id, u, false);
      if (kind === 'plcover' && id) return await this.cover(req, res, id, u, true);
    } catch (e) { this.send(res, 503, { error: String((e && e.message) || e) }); return; }
    this.send(res, 404, { error: 'Nie znaleziono' });
  }
  async library(req, res, u) {
    const d = await this.rpc({ k: 'lib' });
    const rev = String(d.rev || '');
    if (rev && u.searchParams.get('rev') === rev) { this.send(res, 200, { same: true, rev }); return; }
    this.send(res, 200, d);
  }
  async audio(req, res, id) {
    const st = await this.rpc({ k: 'stat', id });
    if (!st) { this.send(res, 404, { error: 'Nie ma takiego utworu' }); return; }
    const size = st.size | 0;
    let s = 0, e = size - 1, code = 200;
    const rg = req.headers.range;
    if (rg) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(String(rg).trim());
      if (!m || (m[1] === '' && m[2] === '')) { this.send(res, 416, { error: 'Zły zakres' }, { 'Content-Range': 'bytes */' + size }); return; }
      if (m[1] === '') { s = Math.max(0, size - +m[2]); } else { s = +m[1]; if (m[2] !== '') e = Math.min(+m[2], size - 1); }
      if (s > e || s >= size) { this.send(res, 416, { error: 'Zakres poza plikiem' }, { 'Content-Range': 'bytes */' + size }); return; }
      code = 206;
    }
    const ext = String(st.fn || '').split('.').pop().toLowerCase();
    const h = { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Length': e - s + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=3600' };
    if (code === 206) h['Content-Range'] = 'bytes ' + s + '-' + e + '/' + size;
    this.cors(res); res.writeHead(code, h);
    if (req.method === 'HEAD' || size === 0) { res.end(); return; }
    let closed = false, wake = null;
    res.on('close', () => { closed = true; if (wake) wake(); });
    for (let pos = s; pos <= e && !closed;) {
      const q = Math.min(e + 1, pos + CHUNK);
      let buf;
      try { buf = await this.rpc({ k: 'read', id, s: pos, e: q }); } catch (err) { res.destroy(); return; }
      if (closed) return;
      const b = toBuf(buf);
      if (b.length !== q - pos) { res.destroy(); return; }
      if (!res.write(b)) await new Promise((r) => { wake = r; res.once('drain', r); });
      wake = null; pos = q;
    }
    if (!closed) res.end();
  }
  async cover(req, res, id, u, pl) {
    const s = (+u.searchParams.get('s') || 160) <= 200 ? 160 : 480, key = (pl ? 'p' : 't') + id + '|' + s + '|' + (u.searchParams.get('v') || '');
    let hit = this.covers.get(key);
    if (!hit) {
      await this.coverSlot();
      try { const d = await this.rpc({ k: 'cover', id, s, pl }); hit = { buf: d ? toBuf(d) : null }; }
      finally { this.coverFree(); }
      if (hit.buf) { this.covers.set(key, hit); this.coverBytes += hit.buf.length; for (const [k, v] of this.covers) { if (this.coverBytes <= COVER_CACHE_MAX) break; this.covers.delete(k); this.coverBytes -= v.buf ? v.buf.length : 0; } }
    }
    if (!hit.buf) { this.send(res, 404, { error: 'Brak okładki' }); return; }
    this.cors(res);
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': hit.buf.length, 'Cache-Control': 'private, max-age=31536000, immutable' });
    res.end(req.method === 'HEAD' ? undefined : hit.buf);
  }
  coverSlot() { return new Promise((r) => { if (this.coverQ < 3) { this.coverQ++; r(); } else this.coverWait.push(r); }); }
  coverFree() { const n = this.coverWait.shift(); if (n) n(); else this.coverQ--; }
}

module.exports = { Host, isTs, isLan, isLoop, normIp };
