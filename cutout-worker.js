'use strict';
// Proces roboczy wycinania: liczy model ONNX poza procesem głównym i kończy się po bezczynności,
// więc cała pamięć modelu wraca do systemu (w procesie głównym zostawało ok. 400 MB).
const port = process.parentPort;
let ort = null, sess = null;

async function infer(modelPath, data, size) {
  if (!ort) ort = require('onnxruntime-node');
  if (!sess) sess = await ort.InferenceSession.create(modelPath, { executionProviders: ['cpu'], intraOpNumThreads: 2, interOpNumThreads: 1, graphOptimizationLevel: 'all', enableCpuMemArena: false });
  const t = new ort.Tensor('float32', data, [1, 3, size, size]);
  const out = await sess.run({ [sess.inputNames[0]]: t });
  const o = out[sess.outputNames[0]].data;
  let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < o.length; i++) { const v = o[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
  const k = 255 / Math.max(mx - mn, 1e-6), r = new Uint8Array(o.length);
  for (let i = 0; i < o.length; i++) r[i] = Math.round((o[i] - mn) * k);
  return r;
}

port.on('message', async (e) => {
  const { id, modelPath, data, size } = e.data || {};
  try { port.postMessage({ id, ok: true, m: await infer(modelPath, data, size) }); }
  catch (err) { port.postMessage({ id, ok: false, reason: String((err && err.message) || err).slice(0, 200) }); }
});
