// Atrapa programu dla testów klienta mobilnego: prawdziwy Host (host.js) + syntetyczna biblioteka (tony WAV).
// Uruchomienie: node tools/mock_host.js [port] [liczba utworów]   (token wypisywany na starcie)
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Host } = require('../host');
const port = +process.argv[2] || 18787, N = +process.argv[3] || 24;
function wav(freq, sec, rate = 16000) {
  const n = Math.floor(sec * rate), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(2 * Math.PI * freq * i / rate) * 9000 * (0.6 + 0.4 * Math.sin(i / rate * 3))), 44 + i * 2);
  return b;
}
const names = ['Szkło i świt', 'Autostrada nocą', 'Tlen', 'Ciepły beton', 'Zimna kawa', 'Szósty bieg', 'Pętla', 'Półcień'], arts = ['Mara Kolt', 'Delta Pięć', 'Wiktor Lis', 'Ośmiu', 'Nina Orzech'];
const covers = [0, 1, 2].map((i) => { try { return fs.readFileSync('/tmp/cov' + i + '.jpg'); } catch (e) { return null; } });
const audio = {}, tracks = [];
for (let i = 0; i < N; i++) {
  const id = 't' + i, sec = 8 + (i % 5) * 3, buf = wav(220 + i * 18, sec);
  audio[id] = buf;
  tracks.push({ id, t: names[i % names.length] + (i >= names.length ? ' ' + (Math.floor(i / names.length) + 1) : ''), a: arts[i % arts.length], d: sec, sz: buf.length, fn: id + '.wav', c: ['hsl(' + (i * 47 % 360) + ',70%,45%)', 'hsl(' + ((i * 47 + 50) % 360) + ',75%,52%)', 'hsl(' + ((i * 47 + 110) % 360) + ',60%,38%)'], cv: i % 3 === 0 ? 'k' + (i % 9) : 0, at: i });
}
const lib = { rev: 'm1', name: 'Test', tracks, playlists: [
  { id: 'p1', name: 'Wieczorne', desc: '', ids: tracks.slice(0, 12).map((t) => t.id), cv: 0 },
  { id: 'p2', name: 'Spacer', desc: '', ids: tracks.slice(6, N).map((t) => t.id), cv: 'k' },
  { id: 'p3', name: 'Krótka', desc: '', ids: tracks.slice(0, 3).map((t) => t.id), cv: 0 }] };
let host;
const win = { isDestroyed: () => false, webContents: { isDestroyed: () => false, send: (ch, r) => setImmediate(() => {
  if (r.k === 'lib') host.reply(r.rid, true, lib);
  else if (r.k === 'stat') host.reply(r.rid, true, audio[r.id] ? { size: audio[r.id].length, fn: r.id + '.wav' } : null);
  else if (r.k === 'read') { const a = new Uint8Array(audio[r.id].subarray(r.s, r.e)); host.reply(r.rid, true, a.buffer.slice(a.byteOffset, a.byteOffset + a.byteLength)); }
  else if (r.k === 'cover') { const c = covers[(r.id.replace(/\D/g, '') | 0) % 3]; host.reply(r.rid, true, c ? new Uint8Array(c) : null); }
  else host.reply(r.rid, false, 'x');
}) } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fp-mock-'));
fs.writeFileSync(path.join(dir, 'host.json'), JSON.stringify({ token: 'TESTTOKEN_0123456789abcdef', port, enabled: true }));
host = new Host({ userData: dir, webRoot: path.join(__dirname, '..', 'mobile'), version: 'mock', getWin: () => win, power: null });
host.start().then((s) => console.log('MOCK HOST na porcie', port, s.err || 'OK', 'token', host.cfg.token));
