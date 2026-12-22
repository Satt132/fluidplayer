// Discord Rich Presence przez lokalne IPC (bez zewnętrznych bibliotek).
// Protokół: ramki [opcode int32 LE][długość int32 LE][JSON]. 0 = handshake, 1 = ramka, 2 = zamknięcie.
const net = require('net');
const path = require('path');

const OP = { HANDSHAKE: 0, FRAME: 1, CLOSE: 2 };

function pipePath(n) {
  if (process.platform === 'win32') return '\\\\?\\pipe\\discord-ipc-' + n;
  const base = process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || process.env.TMP || process.env.TEMP || '/tmp';
  return path.join(base, 'discord-ipc-' + n);
}
function encode(op, obj) {
  const body = Buffer.from(JSON.stringify(obj), 'utf8'), head = Buffer.alloc(8);
  head.writeInt32LE(op, 0); head.writeInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

class DiscordPresence {
  constructor(onStatus) {
    this.onStatus = onStatus || (() => {});
    this.clientId = ''; this.sock = null; this.ready = false; this.buf = Buffer.alloc(0);
    this.want = null; this.sent = ''; this.timer = null; this.retry = null; this.lastSend = 0; this.status = 'off';
    this.artCache = new Map(); this.art = false; this.nonce = 0;
  }
  setStatus(s) { if (s !== this.status) { this.status = s; this.onStatus(s); } }
  configure(cfg) {
    const id = String((cfg && cfg.id) || '').trim(), valid = /^\d{15,25}$/.test(id);
    this.art = !!(cfg && cfg.art);
    if (!valid) { this.clientId = ''; this.stop(); this.setStatus(id ? 'badid' : 'off'); return; }
    if (id !== this.clientId) { this.stop(); this.clientId = id; this.connect(); }
  }
  stop() { this.ready = false; clearTimeout(this.retry); clearTimeout(this.timer); if (this.sock) { try { this.sock.destroy(); } catch (e) {} this.sock = null; } this.sent = ''; }
  connect(n = 0) {
    if (!this.clientId) return;
    if (n > 9) { this.setStatus('nodiscord'); this.retry = setTimeout(() => this.connect(0), 15000); return; }
    const s = net.createConnection(pipePath(n)); let opened = false; this.buf = Buffer.alloc(0);
    s.on('connect', () => { opened = true; this.sock = s; s.write(encode(OP.HANDSHAKE, { v: 1, client_id: this.clientId })); });
    s.on('data', (d) => this.onData(d));
    s.on('error', () => { if (!opened) this.connect(n + 1); });
    s.on('close', () => { if (opened) { this.ready = false; this.sock = null; this.sent = ''; this.setStatus('nodiscord'); clearTimeout(this.retry); this.retry = setTimeout(() => this.connect(0), 10000); } });
  }
  onData(d) {
    this.buf = Buffer.concat([this.buf, d]);
    while (this.buf.length >= 8) {
      const op = this.buf.readInt32LE(0), len = this.buf.readInt32LE(4);
      if (this.buf.length < 8 + len) return;
      let msg = null; try { msg = JSON.parse(this.buf.slice(8, 8 + len).toString('utf8')); } catch (e) {}
      this.buf = this.buf.slice(8 + len);
      if (op === OP.CLOSE) { this.setStatus('rejected'); this.stop(); return; }
      if (msg && msg.evt === 'READY') { this.ready = true; this.setStatus('connected'); this.flush(true); }
      else if (msg && msg.evt === 'ERROR') { this.setStatus('error'); }
    }
  }
  // payload: null (wyczyść) albo { t, a, pos, dur, playing }
  update(p) { this.want = p; this.flush(false); }
  flush(force) {
    if (!this.ready || !this.sock) return;
    const wait = 1500 - (Date.now() - this.lastSend);
    if (wait > 0 && !force) { clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(true), wait); return; }
    this.build(this.want).then((activity) => {
      if (!this.ready || !this.sock) return;
      const key = JSON.stringify(activity); if (key === this.sent) return; this.sent = key; this.lastSend = Date.now();
      this.sock.write(encode(OP.FRAME, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity }, nonce: String(++this.nonce) }));
    });
  }
  async build(p) {
    if (!p) return null;
    const clip = (x, n) => { x = String(x || ''); return x.length > n ? x.slice(0, n - 1) + '…' : x; };
    const act = { type: 2, details: clip(p.t, 128) || 'FluidPlayer', state: clip(p.a, 128).length >= 2 ? clip(p.a, 128) : 'Nieznany wykonawca', assets: { large_image: 'logo', large_text: clip(p.t, 128) || 'FluidPlayer' } };
    if (p.playing && p.dur > 0) { const start = Math.round(Date.now() - p.pos * 1000); act.timestamps = { start, end: Math.round(start + p.dur * 1000) }; }
    else if (!p.playing) act.state = clip((p.a ? p.a + ' · ' : '') + 'wstrzymano', 128);
    if (this.art) { const u = await this.cover(p.t, p.a); if (u) { act.assets.large_image = u; act.assets.small_image = 'logo'; act.assets.small_text = 'FluidPlayer'; } }
    return act;
  }
  // Okładka z publicznego wyszukiwarki iTunes (tylko gdy użytkownik włączył opcję). Wysyła tytuł i wykonawcę.
  async cover(t, a) {
    const key = (a + '|' + t).toLowerCase(); if (this.artCache.has(key)) return this.artCache.get(key);
    let url = '';
    try {
      const q = encodeURIComponent((a ? a + ' ' : '') + t), r = await fetch('https://itunes.apple.com/search?media=music&entity=song&limit=1&term=' + q, { signal: AbortSignal.timeout(4000) });
      if (r.ok) { const j = await r.json(); const u = j && j.results && j.results[0] && j.results[0].artworkUrl100; if (typeof u === 'string' && /^https:\/\//.test(u)) url = u.replace(/\d+x\d+bb/, '512x512bb'); }
    } catch (e) { /* brak sieci albo odmowa: zostaje logo */ }
    this.artCache.set(key, url); return url;
  }
}
module.exports = { DiscordPresence, encode };
