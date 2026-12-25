'use strict';
// Wycinanie pierwszego planu okładki (model IS-Net "isnet-general-use", ONNX, CPU).
// Model liczy osobny proces roboczy (cutout-worker.js), który kończy się po bezczynności i oddaje całą pamięć.
// Wszystko jest opcjonalne: gdy brakuje modelu albo biblioteki, status()/run() zwracają powód,
// a program działa dalej bez funkcji "Ożywienie obrazu".
const path = require('path');
const fs = require('fs');

const SIZE = 1024;                       // wejście modelu
const IDLE_MS = 30000;                   // po tylu ms bez pracy kończymy proces roboczy
let child = null, idleTimer = null, seq = 0, fail = null;
const pending = new Map();
let chain = Promise.resolve();           // jedno wnioskowanie naraz

function modelPath() {
  const dirs = [process.env.FP_MODEL_DIR, process.resourcesPath && path.join(process.resourcesPath, 'models'), path.join(__dirname, 'models')];
  for (const d of dirs) { if (!d) continue; const p = path.join(d, 'isnet-general-use.onnx'); try { if (fs.statSync(p).size > 1e6) return p; } catch (e) { /* brak */ } }
  return null;
}

function status() {
  if (fail) return { ok: false, reason: fail };
  if (!modelPath()) return { ok: false, reason: 'Brak pliku modelu (isnet-general-use.onnx).' };
  return { ok: true, size: SIZE };
}

function stopChild() { clearTimeout(idleTimer); const c = child; child = null; if (c) { try { c.kill(); } catch (e) { /* już zakończony */ } } }
function arm() { clearTimeout(idleTimer); idleTimer = setTimeout(stopChild, IDLE_MS); if (idleTimer.unref) idleTimer.unref(); }

function worker() {
  if (child) return child;
  const { utilityProcess } = require('electron');
  const c = utilityProcess.fork(path.join(__dirname, 'cutout-worker.js'), [], { serviceName: 'FluidPlayer wycinanie' });
  c.on('message', (m) => { const p = pending.get(m && m.id); if (!p) return; pending.delete(m.id); if (m.ok) p.res(m.m); else p.rej(new Error(m.reason || 'Błąd modelu.')); });
  c.on('exit', () => { if (child === c) child = null; pending.forEach((p) => p.rej(new Error('Proces wycinania zakończył się.'))); pending.clear(); });
  child = c; return c;
}

// data: Float32Array 3*SIZE*SIZE (CHW, już znormalizowane). Zwraca Uint8Array SIZE*SIZE (0..255, min-max jak w rembg).
function run(data) {
  const job = chain.then(() => new Promise((res, rej) => {
    if (ArrayBuffer.isView(data) && !(data instanceof Float32Array)) data = new Float32Array(data.buffer, data.byteOffset, data.byteLength >> 2);
    if (!(data instanceof Float32Array) || data.length !== 3 * SIZE * SIZE) return rej(new Error('Zły rozmiar wejścia.'));
    const mp = modelPath(); if (!mp) return rej(new Error('Brak pliku modelu.'));
    const id = ++seq; clearTimeout(idleTimer);
    pending.set(id, { res, rej });
    try { worker().postMessage({ id, modelPath: mp, data, size: SIZE }); } catch (e) { pending.delete(id); rej(e); }
  }).then((m) => { arm(); return m instanceof Uint8Array ? m : new Uint8Array(m); }, (e) => { arm(); throw e; }));
  chain = job.catch(() => {});
  return job;
}

// Zwalnia pamięć od razu (tryb kompaktowy), ale nigdy w trakcie liczenia: przerwane wnioskowanie wyglądałoby jak awaria modelu.
function release() { if (!pending.size) stopChild(); }

module.exports = { status, run, stop: stopChild, release, SIZE };
