'use strict';
var FPM_VERSION = '0.13.0';
/* FluidPlayer mobile: klient telefonu. Biblioteka i utwory przychodzą z hosta (komputer z programem FluidPlayer).
   Z hosta idą tylko odtwarzane utwory (stream), opcjonalnie dociągane do pamięci telefonu (limit, najstarsze znikają). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  var MEDIA = NATIVE && window.Capacitor.Plugins ? window.Capacitor.Plugins.FpMedia : null;
  var au = $('au');

  /* ---------- ustawienia i dane lokalne ---------- */
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* brak miejsca: pomijamy */ } }
  var CFG = Object.assign({ base: '', token: '', name: '', wifi: false, ahead: 2, capMB: 2048, paused: false }, lsGet('fpm.cfg', {}));
  function saveCfg() { lsSet('fpm.cfg', CFG); }
  var LIB = lsGet('fpm.lib', null) || { tracks: [], playlists: [], rev: '' };
  var TM = {}; // id -> utwór
  function indexLib() { TM = {}; LIB.tracks.forEach(function (t) { TM[t.id] = t; }); }
  indexLib();
  var Q = Object.assign({ ids: [], base: [], i: 0, pos: 0, shuf: false, rep: 0, src: { k: 'all', id: '', name: 'Biblioteka' } }, lsGet('fpm.q', {}));
  Q.ids = (Q.ids || []).filter(function (x) { return TM[x]; }); Q.base = (Q.base || []).filter(function (x) { return TM[x]; });
  if (Q.i >= Q.ids.length) { Q.i = 0; Q.pos = 0; }
  var saveT = 0;
  function saveQ(now) { if (now) { clearTimeout(saveT); saveT = 0; lsSet('fpm.q', Q); return; } if (!saveT) saveT = setTimeout(function () { saveT = 0; lsSet('fpm.q', Q); }, 1500); }

  /* ---------- pomocnicze ---------- */
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function plu(n, a, b, c) { var m = n % 100, k = n % 10; return n + ' ' + (n === 1 ? a : (k >= 2 && k <= 4 && !(m >= 12 && m <= 14)) ? b : c); }
  function dur(sec) { var m = Math.round(sec / 60), h = Math.floor(m / 60); return h ? h + ' h ' + (m % 60) + ' min' : m + ' min'; }
  function norm(s) { return String(s || '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function gb(b) { var G = 1073741824; return b >= G ? (b / G).toFixed(b % G === 0 ? 0 : 1).replace('.', ',') + ' GB' : Math.max(0, Math.round(b / 1048576)) + ' MB'; }
  function grad(c) { c = c && c.length >= 3 ? c : ['#3a3d46', '#2b2d31', '#43454c']; return 'conic-gradient(from 200deg,' + c[0] + ',' + c[1] + ',' + c[2] + ',' + c[0] + ')'; }
  var tt = 0;
  function toast(t) { var e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(function () { e.classList.remove('on'); }, 2600); }
  var I = {
    play: '<svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4.2" height="14" rx="1.2"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2"/></svg>',
    rep: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11V9.5A2.5 2.5 0 0 1 6.5 7H20M17 4l3 3-3 3M20 13v1.5a2.5 2.5 0 0 1-2.5 2.5H4M7 20l-3-3 3-3"/></svg>',
    rep1: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11V9.5A2.5 2.5 0 0 1 6.5 7H20M17 4l3 3-3 3M20 13v1.5a2.5 2.5 0 0 1-2.5 2.5H4M7 20l-3-3 3-3"/><path d="M11 10.5l1.4-1v6" stroke-width="1.8"/></svg>',
    check: '<svg role="img" aria-label="W pamięci telefonu" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8c95ff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.3l2.8 2.8L16 9.5"/></svg>',
    grip: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 9h14M5 15h14"/></svg>',
    chev: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#a0a4ad" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 5.5L16 12l-6.5 6.5"/></svg>',
    pc: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="11.5" rx="2.5"/><path d="M9 20h6M12 16.5V20"/></svg>',
    pcx: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#d6d8dd" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="11.5" rx="2.5"/><path d="M9 20h6M12 16.5V20M4 4l16 16"/></svg>',
    phone: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/></svg>'
  };

  /* ---------- host: adres, token, stan ---------- */
  var H = { st: CFG.token ? 'wait' : 'none', ms: 0, name: CFG.name, last: 0, err: '' };
  function online() { return H.st === 'on' && !CFG.paused; }
  function au_url(id) { return CFG.base + '/api/audio/' + encodeURIComponent(id) + '?t=' + encodeURIComponent(CFG.token); }
  function cv_url(t, s) { return CFG.base + '/api/cover/' + encodeURIComponent(t.id) + '?s=' + s + '&v=' + encodeURIComponent(t.cv) + '&t=' + encodeURIComponent(CFG.token); }
  function plcv_url(p, s) { return CFG.base + '/api/plcover/' + encodeURIComponent(p.id) + '?s=' + s + '&v=' + encodeURIComponent(p.cv) + '&t=' + encodeURIComponent(CFG.token); }
  function parseLink(s) {
    s = String(s || '').trim(); if (!/^https?:\/\//i.test(s)) s = 'http://' + s;
    var u; try { u = new URL(s); } catch (e) { return null; }
    var m = /(?:^|[#&?])t=([A-Za-z0-9_\-]{16,})/.exec(u.hash.replace(/^#/, '&') + u.search.replace(/^\?/, '&'));
    if (!m || !u.hostname) return null;
    return { base: u.protocol + '//' + u.host, token: m[1] };
  }
  async function api(path, opt) {
    var ctl = new AbortController(), to = setTimeout(function () { ctl.abort(); }, (opt && opt.ms) || 8000);
    try {
      var r = await fetch(CFG.base + path, { headers: { Authorization: 'Bearer ' + CFG.token }, signal: ctl.signal, cache: 'no-store' });
      return r;
    } finally { clearTimeout(to); }
  }
  var pinging = false;
  async function ping() {
    if (!CFG.token || !CFG.base || pinging) return; pinging = true;
    if (CFG.paused) { H.st = 'off'; pinging = false; ui(); return; }
    var t0 = performance.now(), was = H.st;
    try {
      var r = await api('/api/ping', { ms: 5000 });
      if (r.status === 401) { H.st = 'off'; H.err = 'Token odrzucony. Sparuj ponownie.'; }
      else if (r.ok) { var j = await r.json(); H.st = 'on'; H.ms = Math.round(performance.now() - t0); H.name = j.name || H.name; H.err = ''; if (j.name && CFG.name !== j.name) { CFG.name = j.name; saveCfg(); } }
      else { H.st = 'off'; H.err = 'Host odpowiada błędem ' + r.status; }
    } catch (e) { H.st = 'off'; H.err = 'Brak połączenia z hostem'; }
    pinging = false; H.last = Date.now();
    if (H.st === 'on' && was !== 'on') { syncLib(); onBack(); }
    if (H.st !== 'on' && was === 'on') cancelDl();
    ui();
  }
  async function syncLib() {
    if (!online()) return;
    try {
      var r = await api('/api/library?rev=' + encodeURIComponent(LIB.rev || ''), { ms: 20000 });
      if (!r.ok) return; var j = await r.json();
      if (j.same) return;
      LIB = { tracks: j.tracks || [], playlists: j.playlists || [], rev: j.rev || '' }; lsSet('fpm.lib', LIB); indexLib();
      Q.ids = Q.ids.filter(function (x) { return TM[x]; }); Q.base = Q.base.filter(function (x) { return TM[x]; }); if (Q.i >= Q.ids.length) Q.i = Math.max(0, Q.ids.length - 1);
      ui();
    } catch (e) { /* zostaje poprzednia kopia biblioteki */ }
  }

  /* ---------- pamięć podręczna utworów (IndexedDB) ---------- */
  var DB = null, CACHE = {}; // CACHE: id -> {size, at}
  function idb() {
    return new Promise(function (res) {
      if (DB) { res(DB); return; }
      var rq; try { rq = indexedDB.open('fpm', 1); } catch (e) { res(null); return; }
      rq.onupgradeneeded = function () { var d = rq.result; d.createObjectStore('blob'); d.createObjectStore('meta', { keyPath: 'id' }); };
      rq.onsuccess = function () { DB = rq.result; res(DB); }; rq.onerror = function () { res(null); };
    });
  }
  function tx(store, mode, fn) {
    return idb().then(function (d) { return new Promise(function (res) { if (!d) { res(null); return; } var t = d.transaction(store, mode), s = t.objectStore(store), out = fn(s); t.oncomplete = function () { res(out && out.result !== undefined ? out.result : true); }; t.onerror = t.onabort = function () { res(null); }; }); });
  }
  function loadMeta() { return tx('meta', 'readonly', function (s) { return s.getAll(); }).then(function (all) { CACHE = {}; (Array.isArray(all) ? all : []).forEach(function (m) { CACHE[m.id] = { size: m.size, at: m.at }; }); }); }
  function cacheGet(id) {
    if (!CACHE[id]) return Promise.resolve(null);
    return tx('blob', 'readonly', function (s) { return s.get(id); }).then(function (b) { if (b && b.size) { CACHE[id].at = Date.now(); tx('meta', 'readwrite', function (s) { return s.put({ id: id, size: CACHE[id].size, at: CACHE[id].at }); }); return b; } return null; });
  }
  function cachePut(id, blob) {
    return tx('blob', 'readwrite', function (s) { return s.put(blob, id); }).then(function (ok) {
      if (!ok) return false; CACHE[id] = { size: blob.size, at: Date.now() };
      return tx('meta', 'readwrite', function (s) { return s.put({ id: id, size: blob.size, at: CACHE[id].at }); }).then(function () { return evict(); }).then(function () { refreshMarks(); return true; });
    });
  }
  function cacheDel(id) { delete CACHE[id]; return tx('blob', 'readwrite', function (s) { return s.delete(id); }).then(function () { return tx('meta', 'readwrite', function (s) { return s.delete(id); }); }); }
  function cacheSize() { var n = 0; for (var k in CACHE) n += CACHE[k].size; return n; }
  function keepSet() { var k = {}, i; for (i = Q.i; i < Math.min(Q.ids.length, Q.i + 4); i++) k[Q.ids[i]] = 1; return k; }
  async function evict() {
    var cap = CFG.capMB * 1048576, keep = keepSet(), ids;
    while (cacheSize() > cap) {
      ids = Object.keys(CACHE).filter(function (x) { return !keep[x]; }).sort(function (a, b) { return CACHE[a].at - CACHE[b].at; });
      if (!ids.length) break; await cacheDel(ids[0]);
    }
  }
  /* dociąganie całych utworów w tle: jedno naraz, priorytet ma bieżący */
  var DLQ = [], dlBusy = false, dlCtl = null, dlId = '';
  function netOk() { if (!CFG.wifi) return true; var c = navigator.connection; if (c && c.type) return c.type === 'wifi' || c.type === 'ethernet'; return true; }
  function wantDl(id, front) {
    var t = TM[id]; if (!t || CACHE[id] || !online() || !netOk() || t.sz > CFG.capMB * 1048576 * 0.9) return;
    if (DLQ.indexOf(id) >= 0) { if (front) { DLQ.splice(DLQ.indexOf(id), 1); DLQ.unshift(id); } return; }
    if (front) DLQ.unshift(id); else DLQ.push(id);
    pumpDl();
  }
  function cancelDl() { DLQ = []; if (dlCtl) { try { dlCtl.abort(); } catch (e) {} } }
  async function pumpDl() {
    if (dlBusy) return; dlBusy = true;
    while (DLQ.length && online() && netOk()) {
      var id = DLQ.shift(), t = TM[id]; if (!t || CACHE[id]) continue;
      dlId = id; dlCtl = new AbortController();
      try {
        var r = await fetch(au_url(id), { signal: dlCtl.signal });
        if (r.ok) { var b = await r.blob(); if (b.size === t.sz) await cachePut(id, b); }
      } catch (e) { /* przerwane: spróbujemy przy następnym graniu */ }
      dlId = ''; dlCtl = null;
    }
    dlBusy = false;
  }
  function prefetchAhead() { if (!online()) return; for (var k = 1; k <= CFG.ahead; k++) { var id = Q.ids[Q.i + k]; if (id) wantDl(id, false); } }

  /* ---------- odtwarzanie ---------- */
  var curUrl = '', seekTo = 0, wantPlay = false, listenedAt = 0, playId = '', curCached = false;
  function cur() { return TM[Q.ids[Q.i]] || null; }
  function setSrc(u, isBlob) { if (curUrl && curUrl.indexOf('blob:') === 0) URL.revokeObjectURL(curUrl); curUrl = u; au.src = u; }
  async function load(i, pos, autoplay) {
    if (i < 0 || i >= Q.ids.length) return false;
    var id = Q.ids[i], t = TM[id]; if (!t) return false;
    var blob = await cacheGet(id);
    if (!blob && !online()) { toast(CFG.paused ? 'Połączenie z hostem jest wstrzymane' : 'Ten utwór wymaga hosta'); return false; }
    Q.i = i; Q.pos = pos || 0; seekTo = pos || 0; playId = id; listenedAt = 0; curCached = !!blob; saveQ();
    setSrc(blob ? URL.createObjectURL(blob) : au_url(id));
    wantPlay = !!autoplay; if (autoplay) { try { await au.play(); } catch (e) { /* zgoda przeglądarki: użytkownik kliknie */ } }
    metaUpdate(); ui(); if (curCached) prefetchAhead();
    return true;
  }
  function playableAt(i) { var id = Q.ids[i]; return !!(TM[id] && (CACHE[id] || online())); }
  async function startFrom(ids, idx, src) {
    Q.base = ids.slice(); Q.ids = ids.slice(); Q.i = idx; Q.src = src || Q.src;
    if (Q.shuf) shuffleKeep(); await load(Q.i, 0, true);
  }
  function shuffleKeep() {
    var id = Q.ids[Q.i], rest = Q.base.filter(function (x) { return x !== id; }), k, j, tmp;
    for (k = rest.length - 1; k > 0; k--) { j = Math.floor(Math.random() * (k + 1)); tmp = rest[k]; rest[k] = rest[j]; rest[j] = tmp; }
    Q.ids = [id].concat(rest); Q.i = 0;
  }
  async function step(dir, auto) {
    if (!Q.ids.length) return;
    var n = Q.ids.length, i = Q.i, k;
    if (auto && Q.rep === 1) { au.currentTime = 0; try { await au.play(); } catch (e) {} return; }
    for (k = 0; k < n; k++) {
      i += dir;
      if (i >= n) { if (Q.rep === 2 || !auto) i = 0; else { wantPlay = false; au.pause(); ui(); return; } }
      if (i < 0) i = n - 1;
      if (playableAt(i)) { if (await load(i, 0, true)) return; }
    }
    wantPlay = false; au.pause(); toast(online() ? 'Nie ma co zagrać' : 'Pozostałe utwory wymagają hosta'); ui();
  }
  function toggle() {
    if (!Q.ids.length) return;
    if (!au.src || !curUrl) { load(Q.i, Q.pos, true); return; }
    if (au.paused) { wantPlay = true; au.play().catch(function () { /* odrzucone */ }); } else { wantPlay = false; au.pause(); }
  }
  function seek(sec) { if (!isFinite(sec)) return; au.currentTime = Math.max(0, sec); Q.pos = au.currentTime; saveQ(); }
  au.addEventListener('loadedmetadata', function () { if (seekTo > 0 && isFinite(au.duration)) { try { au.currentTime = Math.min(seekTo, au.duration - 0.5); } catch (e) {} } seekTo = 0; });
  au.addEventListener('play', function () { wantPlay = true; ui(); metaUpdate(); });
  au.addEventListener('pause', function () { if (!au.ended) ui(); metaUpdate(); saveQ(true); });
  au.addEventListener('ended', function () { step(1, true); });
  au.addEventListener('timeupdate', function () {
    Q.pos = au.currentTime; saveQ(); progress();
    if (!au.paused) { listenedAt += 0.25; if (!curCached && listenedAt >= 20 && playId) wantDl(playId, true); if (listenedAt >= 5 && listenedAt < 5.3) prefetchAhead(); }
  });
  au.addEventListener('waiting', function () { $('p-k').textContent = 'Buforowanie…'; });
  au.addEventListener('playing', function () { $('p-k').textContent = kText(); });
  au.addEventListener('error', function () {
    if (!curUrl) return;
    var wasPlaying = wantPlay, pos = au.currentTime || Q.pos;
    if (curUrl.indexOf('blob:') === 0) { toast('Nie można odtworzyć pliku z pamięci'); var id = playId; cacheDel(id).then(refreshMarks); return; }
    H.st = 'off'; ui(); toast('Host niedostępny. Wznowię, gdy wróci'); Q.pos = pos; resumeOnline = wasPlaying;
  });
  var resumeOnline = false;
  function onBack() { if (resumeOnline && online() && Q.ids.length) { resumeOnline = false; load(Q.i, Q.pos, true); } }
  function kText() { return Q.src.k === 'pl' ? 'Gra z playlisty' : Q.src.k === 'ar' ? 'Gra z wykonawcy' : 'Gra z biblioteki'; }

  /* ---------- systemowe sterowanie (ekran blokady, powiadomienie) ---------- */
  var artFor = '', artData = '';
  async function artFetch(t) {
    if (!online() || !t.cv) return '';
    try { var r = await fetch(cv_url(t, 480)); if (!r.ok) return ''; var b = await r.blob(); return await new Promise(function (res) { var f = new FileReader(); f.onload = function () { res(String(f.result).split(',')[1] || ''); }; f.onerror = function () { res(''); }; f.readAsDataURL(b); }); } catch (e) { return ''; }
  }
  async function metaUpdate() {
    var t = cur(); if (!t) return;
    if ('mediaSession' in navigator && window.MediaMetadata) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: t.t, artist: t.a, album: Q.src.name || 'FluidPlayer', artwork: t.cv && CFG.base ? [{ src: cv_url(t, 480), sizes: '480x480', type: 'image/jpeg' }] : [] });
        navigator.mediaSession.playbackState = au.paused ? 'paused' : 'playing';
      } catch (e) {}
    }
    if (MEDIA) {
      if (artFor !== t.id) { artFor = t.id; artData = ''; artFetch(t).then(function (d) { if (artFor === t.id) { artData = d; nativePush(); } }); }
      nativePush();
    }
  }
  function nativePush() { var t = cur(); if (!MEDIA || !t) return; try { MEDIA.update({ title: t.t || '', artist: t.a || '', art: artFor === t.id ? artData : '', playing: !au.paused, pos: au.currentTime || 0, dur: isFinite(au.duration) ? au.duration : (t.d || 0) }); } catch (e) {} }
  if ('mediaSession' in navigator) {
    var ms = navigator.mediaSession, set = function (a, f) { try { ms.setActionHandler(a, f); } catch (e) {} };
    set('play', function () { toggleTo(true); }); set('pause', function () { toggleTo(false); });
    set('previoustrack', function () { prev(); }); set('nexttrack', function () { step(1, false); });
    set('seekto', function (d) { if (d && isFinite(d.seekTime)) seek(d.seekTime); });
    set('seekbackward', function () { seek(au.currentTime - 10); }); set('seekforward', function () { seek(au.currentTime + 10); });
  }
  function toggleTo(on) { if (on === au.paused) toggle(); }
  function prev() { if (au.currentTime > 3 || Q.i === 0) { seek(0); return; } step(-1, false); }
  if (MEDIA) {
    try { MEDIA.addListener('action', function (e) { var a = e && e.action; if (a === 'play') toggleTo(true); else if (a === 'pause') toggleTo(false); else if (a === 'next') step(1, false); else if (a === 'prev') prev(); else if (a === 'seek') seek(+e.pos || 0); }); } catch (e) {}
    setInterval(function () { if (!au.paused) nativePush(); }, 4000);
  }

  /* ---------- widoki ---------- */
  var VIEW = 'lib', VP = {}, STACK = [], TAB = 'pl', LQ = '', PQ = '';
  var VIEWS = ['lib', 'pl', 'player', 'queue', 'host', 'pair'];
  function go(v, p, replace) {
    VIEW = v; VP = p || {};
    try { if (replace) history.replaceState({ v: v, p: VP }, ''); else history.pushState({ v: v, p: VP }, ''); } catch (e) {}
    ui();
  }
  window.addEventListener('popstate', function (e) { var s = e.state; if (s && s.v) { VIEW = s.v; VP = s.p || {}; } else { VIEW = CFG.token ? 'lib' : 'pair'; VP = {}; } ui(); });
  function back() { if (history.length > 1 && history.state && history.state.v !== 'lib') history.back(); else { VIEW = 'lib'; VP = {}; ui(); } }
  function hostChip(el) {
    var cls = H.st === 'on' && !CFG.paused ? '' : H.st === 'wait' ? 'wait' : 'off', txt = H.st === 'on' && !CFG.paused ? 'Host online' : H.st === 'wait' ? 'Łączenie…' : 'Host wyłączony';
    el.innerHTML = '<span class="chip"><span class="dot ' + cls + '"></span>' + txt + '</span>'; el.setAttribute('aria-label', txt + ', otwórz ustawienia hosta');
  }
  function coverEl(t, size, cls) {
    return '<div class="' + cls + '" style="background:' + grad(t && t.c) + '">' + (t && t.cv && CFG.base ? '<img loading="lazy" decoding="async" alt="" src="' + esc(cv_url(t, size)) + '" onerror="this.remove()">' : '') + '</div>';
  }
  var LIST = []; // bieżąca lista wierszy: [{id}]
  function rowHTML(t, i, extra) {
    var cached = !!CACHE[t.id], need = !cached && !online(), isCur = Q.ids[Q.i] === t.id && Q.ids.length;
    return '<div class="row' + (isCur ? ' cur' : '') + (need ? ' dim' : '') + '" role="button" tabindex="0" data-i="' + i + '" data-id="' + esc(t.id) + '">' + coverEl(t, 160, 'cv') +
      '<div class="rt"><div class="t">' + esc(t.t) + '</div><div class="a">' + esc(t.a) + '</div></div><div class="rm"><span>' + fmt(t.d) + '</span>' + (cached ? I.check : need ? '<small>Wymaga hosta</small>' : '') + '</div></div>';
  }
  function trackList(ids, el, src) {
    LIST = ids; el.innerHTML = ids.length ? '<div class="list">' + ids.map(function (id, i) { return rowHTML(TM[id], i); }).join('') + '</div>' : '<div class="empty">Brak wyników.</div>';
    el.onclick = function (e) { var r = e.target.closest('.row'); if (!r) return; var i = +r.dataset.i; if (!CACHE[LIST[i]] && !online()) { toast(CFG.paused ? 'Połączenie z hostem jest wstrzymane' : 'Ten utwór wymaga hosta'); return; } startFrom(LIST.slice(), i, src()); };
  }
  function sortTracks(ids) { return ids.slice().sort(function (a, b) { return String(TM[a].t).localeCompare(String(TM[b].t), 'pl'); }); }
  function matches(t, q) { return !q || norm(t.t + ' ' + t.a).indexOf(q) >= 0; }
  function artists() { var m = {}; LIB.tracks.forEach(function (t) { var k = (t.a || '').trim() || 'Nieznany wykonawca'; (m[k] = m[k] || []).push(t.id); }); return Object.keys(m).sort(function (a, b) { return a.localeCompare(b, 'pl'); }).map(function (k) { return { name: k, ids: m[k] }; }); }
  function plById(id) { return LIB.playlists.filter(function (p) { return p.id === id; })[0]; }
  function mosaic(p) {
    if (p.cv && CFG.base) return '<div class="mo one"><img loading="lazy" alt="" src="' + esc(plcv_url(p, 160)) + '" onerror="this.remove()"></div>';
    var h = '', ts = p.ids.slice(0, 4).map(function (x) { return TM[x]; }).filter(Boolean), k;
    for (k = 0; k < 4; k++) { var t = ts[k]; h += '<i class="q" style="background:' + (t ? grad(t.c) : 'var(--chip)') + '">' + (t && t.cv && CFG.base ? '<img loading="lazy" alt="" src="' + esc(cv_url(t, 160)) + '" onerror="this.remove()">' : '') + '</i>'; }
    return '<div class="mo">' + h + '</div>';
  }
  function renderLib() {
    hostChip($('hc-lib')); var q = norm(LQ.trim());
    $('lib-sub').textContent = plu(LIB.tracks.length, 'utwór', 'utwory', 'utworów') + ' · ' + plu(LIB.playlists.length, 'playlista', 'playlisty', 'playlist');
    Array.prototype.forEach.call($('tabs').children, function (b) { b.classList.toggle('on', b.dataset.t === TAB && !q); b.setAttribute('aria-pressed', String(b.dataset.t === TAB)); });
    var body = $('lib-body'), h;
    if (!LIB.tracks.length) { body.innerHTML = '<div class="empty">' + (online() ? 'Biblioteka na komputerze jest pusta.' : 'Biblioteka jeszcze się nie wczytała. Włącz hosta na komputerze.') + '</div>'; body.onclick = null; return; }
    if (q) { trackList(sortTracks(LIB.tracks.filter(function (t) { return matches(t, q); }).map(function (t) { return t.id; })), body, function () { return { k: 'all', id: '', name: 'Wyniki szukania' }; }); return; }
    if (TAB === 'tr') { trackList(sortTracks(LIB.tracks.map(function (t) { return t.id; })), body, function () { return { k: 'all', id: '', name: 'Biblioteka' }; }); return; }
    if (TAB === 'ar') {
      h = '<div class="list">' + artists().map(function (a, i) { var t = TM[a.ids[0]]; return '<div class="row" role="button" tabindex="0" data-ar="' + i + '">' + coverEl(t, 160, 'cv') + '<div class="rt"><div class="t">' + esc(a.name) + '</div><div class="a">' + plu(a.ids.length, 'utwór', 'utwory', 'utworów') + '</div></div>' + I.chev + '</div>'; }).join('') + '</div>';
      body.innerHTML = h; body.onclick = function (e) { var r = e.target.closest('[data-ar]'); if (r) { var a = artists()[+r.dataset.ar]; PQ = ''; $('q-pl').value = ''; go('pl', { ar: a.name }); } }; return;
    }
    h = '<div class="pls">' + LIB.playlists.map(function (p) { return '<button class="pc" data-p="' + esc(p.id) + '">' + mosaic(p) + '<div class="n">' + esc(p.name) + '</div><div class="c">' + plu(p.ids.length, 'utwór', 'utwory', 'utworów') + '</div></button>'; }).join('') + '</div>';
    if (!LIB.playlists.length) h = '<div class="empty">Na komputerze nie ma jeszcze playlist. Zakładka Utwory pokazuje całą bibliotekę.</div>';
    body.innerHTML = h; body.onclick = function (e) { var r = e.target.closest('[data-p]'); if (r) { PQ = ''; $('q-pl').value = ''; go('pl', { p: r.dataset.p }); } };
  }
  function plSource() {
    if (VP.p) { var p = plById(VP.p); return p ? { name: p.name, ids: p.ids.filter(function (x) { return TM[x]; }), src: { k: 'pl', id: p.id, name: p.name } } : null; }
    if (VP.ar) { var ids = LIB.tracks.filter(function (t) { return ((t.a || '').trim() || 'Nieznany wykonawca') === VP.ar; }).map(function (t) { return t.id; }); return { name: VP.ar, ids: ids, src: { k: 'ar', id: VP.ar, name: VP.ar } }; }
    return null;
  }
  function renderPl() {
    hostChip($('hc-pl')); var s = plSource(); if (!s) { back(); return; }
    var all = s.ids, cached = all.filter(function (x) { return CACHE[x]; }).length, total = all.reduce(function (n, x) { return n + (TM[x].d || 0); }, 0), q = norm(PQ.trim());
    $('pl-n').textContent = s.name; $('pl-s').textContent = plu(all.length, 'utwór', 'utwory', 'utworów') + ' · ' + dur(total) + (online() ? '' : ' · ' + cached + ' w pamięci telefonu');
    $('pl-note').innerHTML = online() ? '' : '<div class="note">' + I.pcx + '<span>' + (CFG.paused ? 'Połączenie z hostem jest wstrzymane.' : 'Włącz hosta na komputerze, żeby zagrać resztę. Teraz działają tylko utwory z pamięci.') + '</span><button class="pill w" id="n-con" style="height:44px;padding:0 14px;font-size:13px">Połącz</button></div>';
    var f = all.filter(function (x) { return matches(TM[x], q); });
    trackList(f, $('pl-body'), function () { return s.src; });
  }
  function renderPlayer() {
    var t = cur(); if (!t) { back(); return; }
    $('p-k').textContent = kText(); $('p-s').textContent = Q.src.name || '';
    $('p-t').textContent = t.t; $('p-a').textContent = t.a;
    var cv = $('p-cv'); if (cv.dataset.id !== t.id) { cv.dataset.id = t.id; cv.style.background = grad(t.c); cv.innerHTML = t.cv && CFG.base ? '<img alt="" src="' + esc(cv_url(t, 480)) + '" onerror="this.remove()">' : ''; }
    $('b-sh').classList.toggle('on', Q.shuf); $('b-sh').setAttribute('aria-pressed', String(Q.shuf));
    $('b-rp').classList.toggle('on', Q.rep > 0); $('b-rp').setAttribute('aria-pressed', String(Q.rep > 0)); $('b-rp').innerHTML = Q.rep === 1 ? I.rep1 : I.rep; $('b-rp').setAttribute('aria-label', 'Powtarzaj: ' + ['wyłączone', 'ten utwór', 'wszystko'][Q.rep]);
    $('b-pp').innerHTML = au.paused ? I.play : I.pause; $('b-pp').setAttribute('aria-label', au.paused ? 'Odtwarzaj' : 'Pauza');
    $('p-src').innerHTML = (curCached && !online() ? I.phone : I.pc) + '<span>' + (curCached ? '<b>Z pamięci telefonu</b>' : '<b>Streamuje z ' + esc(H.name || 'hosta') + '</b>' + (H.st === 'on' ? ' · ' + H.ms + ' ms' : ' · host niedostępny')) + '</span>' + I.chev;
    progress();
  }
  function progress() {
    var t = cur(), d = isFinite(au.duration) && au.duration > 0 ? au.duration : (t ? t.d : 0), c = au.currentTime || Q.pos || 0, f = d ? Math.min(1, c / d) * 100 : 0, b = 0;
    try { if (au.buffered.length) b = au.buffered.end(au.buffered.length - 1) / d * 100; } catch (e) {}
    $('m-bar').style.width = f + '%';
    if (VIEW === 'player' && !skDrag) { $('p-fl').style.width = f + '%'; $('p-kn').style.left = f + '%'; $('p-bf').style.width = Math.min(100, b) + '%'; $('p-c').textContent = fmt(c); $('p-d').textContent = fmt(d); $('p-sk').setAttribute('aria-valuemax', String(Math.round(d))); $('p-sk').setAttribute('aria-valuenow', String(Math.round(c))); }
  }
  function renderQueue() {
    var n = Q.ids.length, nx = Q.ids.slice(Q.i + 1), tot = nx.reduce(function (a, x) { return a + (TM[x] ? TM[x].d : 0); }, 0);
    $('q-sub').textContent = (Q.src.name || '') + ' · ' + plu(nx.length, 'następny', 'następne', 'następnych') + (nx.length ? ' · ' + dur(tot) : '');
    var t = cur(), h = '';
    if (t) h += '<div class="lbl">Teraz gra</div><div class="row cur" data-now="1" style="padding-right:14px">' + coverEl(t, 160, 'cv') + '<div class="rt"><div class="t">' + esc(t.t) + '</div><div class="a">' + esc(t.a) + '</div></div><span class="rm"><span>' + fmt(au.currentTime || 0) + ' / ' + fmt(isFinite(au.duration) ? au.duration : t.d) + '</span></span></div>';
    h += '<div class="lbl" style="padding-top:20px">Następne</div><div class="list" id="q-list" style="padding:0">';
    nx.forEach(function (id, k) { var x = TM[id]; if (!x) return; var c = !!CACHE[id], need = !c && !online(); h += '<div class="row' + (need ? ' dim' : '') + '" data-q="' + (Q.i + 1 + k) + '" role="button" tabindex="0">' + coverEl(x, 160, 'cv') + '<div class="rt"><div class="t">' + esc(x.t) + '</div><div class="a">' + esc(x.a) + '</div></div>' + (c ? I.check : '') + '<button class="handle" aria-label="Przesuń: ' + esc(x.t) + '">' + I.grip + '</button></div>'; });
    h += '</div>' + (n && !nx.length ? '<div class="empty">To ostatni utwór w kolejce.</div>' : '');
    $('q-body').innerHTML = n ? h : '<div class="empty">Kolejka jest pusta. Wybierz utwór z biblioteki.</div>';
  }
  function renderHost() {
    var on = online(), stTxt = CFG.paused ? 'Połączenie wstrzymane' : H.st === 'on' ? 'Połączono · ' + H.ms + ' ms' : H.st === 'wait' ? 'Łączenie…' : (H.err || 'Host wyłączony');
    var used = cacheSize(), cap = CFG.capMB * 1048576, pct = Math.min(100, used / cap * 100);
    var h = '<div class="cd"><div style="display:flex;align-items:center;gap:14px"><span style="width:48px;height:48px;border-radius:50%;background:var(--chip);display:grid;place-items:center;flex:none;color:var(--ic)">' + (on ? I.pc : I.pcx) + '</span><div style="flex:1;min-width:0"><div style="font-size:17px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(H.name || 'Komputer') + '</div><div class="mt" style="margin-top:2px;display:flex;align-items:center;gap:6px"><span class="dot ' + (on ? '' : H.st === 'wait' ? 'wait' : 'off') + '"></span>' + esc(stTxt) + '</div></div><button class="pill" id="h-toggle">' + (CFG.paused ? 'Połącz' : H.st === 'on' ? 'Rozłącz' : 'Spróbuj') + '</button></div><div class="mt" style="margin-top:12px">Połączenie szyfruje Tailscale (prywatna sieć), router nie ma otwartych portów. Dostęp tylko z tokenem zapisanym w telefonie.</div></div>';
    h += '<div class="set"><div><span>Adres hosta</span><span class="v">' + esc(CFG.base.replace(/^https?:\/\//, '')) + '</span></div><div><span>Bufor wyprzedzający</span><button class="v" id="h-ahead" style="color:var(--acc)">' + (CFG.ahead ? plu(CFG.ahead, 'utwór', 'utwory', 'utworów') : 'wyłączony') + '</button></div><div><span>Dociągaj tylko przez Wi‑Fi</span><button class="sw" id="h-wifi" role="switch" aria-checked="' + CFG.wifi + '" aria-label="Dociągaj tylko przez Wi‑Fi"><i></i></button></div></div>';
    h += '<div class="cd"><div style="display:flex;align-items:baseline;justify-content:space-between"><span style="font-size:15px;font-weight:600">Pamięć podręczna</span><span class="mt" style="font-variant-numeric:tabular-nums">' + gb(used) + ' z ' + gb(cap) + '</span></div><div class="bar8"><i style="width:' + pct + '%"></i></div><div class="mt" style="margin-top:10px">Ostatnio grane utwory. Najstarsze znikają same, gdy limit się zapełni. To nie jest pobieranie biblioteki: ' + plu(Object.keys(CACHE).length, 'utwór', 'utwory', 'utworów') + ' w pamięci.</div><div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="pill" id="h-clear">Wyczyść pamięć</button><button class="pill g" id="h-cap">Limit: ' + gb(cap) + '</button></div></div>';
    h += '<div class="cd" style="display:flex;align-items:center;gap:12px"><div style="flex:1;min-width:0"><div style="font-size:15px;font-weight:600">Parowanie</div><div class="mt" style="margin-top:2px">Token zapisany w telefonie. Sparuj ponownie po wygenerowaniu nowego tokenu na komputerze.</div></div><button class="pill" id="h-pair">Sparuj ponownie</button></div>';
    h += '<div class="mt" style="text-align:center;padding:4px 0 8px">FluidPlayer mobile ' + FPM_VERSION + '</div>';
    $('h-body').innerHTML = h;
  }
  var CAPS = [512, 1024, 2048, 5120, 10240, 20480];
  $('h-body').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.id === 'h-toggle') { if (CFG.paused) { CFG.paused = false; saveCfg(); H.st = 'wait'; ui(); ping(); } else if (H.st === 'on') { CFG.paused = true; saveCfg(); cancelDl(); H.st = 'off'; au.pause(); ui(); } else { H.st = 'wait'; ui(); ping(); } }
    else if (b.id === 'h-ahead') { CFG.ahead = (CFG.ahead + 1) % 4; saveCfg(); ui(); if (CFG.ahead) prefetchAhead(); }
    else if (b.id === 'h-wifi') { CFG.wifi = !CFG.wifi; saveCfg(); ui(); }
    else if (b.id === 'h-cap') { var k = CAPS.indexOf(CFG.capMB); CFG.capMB = CAPS[(k + 1) % CAPS.length]; saveCfg(); evict().then(function () { ui(); }); ui(); }
    else if (b.id === 'h-clear') ask({ title: 'Wyczyścić pamięć?', text: 'Utwory zapisane w telefonie zostaną usunięte. Biblioteka na komputerze zostaje.', ok: 'Wyczyść' }, function () { Promise.all(Object.keys(CACHE).map(cacheDel)).then(function () { toast('Pamięć wyczyszczona'); ui(); }); });
    else if (b.id === 'h-pair') ask({ title: 'Sparuj ponownie', text: 'Wklej nowy link do sparowania z programu na komputerze (Ustawienia, Host dla telefonu).', input: true, ok: 'Połącz' }, function (v) { var p = parseLink(v); if (!p) { toast('To nie wygląda na link do sparowania'); return; } applyPair(p); });
  });
  function ui() {
    if (!CFG.token && VIEW !== 'pair') VIEW = 'pair';
    VIEWS.forEach(function (v) { $('v-' + v).hidden = v !== VIEW; });
    $('mini').hidden = !(Q.ids.length && cur() && (VIEW === 'lib' || VIEW === 'pl' || VIEW === 'host'));
    if (VIEW === 'lib') renderLib(); else if (VIEW === 'pl') renderPl(); else if (VIEW === 'player') renderPlayer(); else if (VIEW === 'queue') renderQueue(); else if (VIEW === 'host') renderHost();
    var t = cur(); if (t) { $('m-t').textContent = t.t; $('m-a').textContent = t.a; var m = $('m-cv'); if (m.dataset.id !== t.id) { m.dataset.id = t.id; m.style.background = grad(t.c); m.innerHTML = t.cv && CFG.base ? '<img alt="" src="' + esc(cv_url(t, 160)) + '" onerror="this.remove()">' : ''; } }
    $('m-pp').innerHTML = au.paused ? I.play.replace(/32/g, '22') : I.pause.replace(/32/g, '22'); $('m-pp').setAttribute('aria-label', au.paused ? 'Odtwarzaj' : 'Pauza');
    progress();
  }
  var markT = 0; function refreshMarks() { clearTimeout(markT); markT = setTimeout(function () { if (VIEW === 'pl' || VIEW === 'queue' || VIEW === 'host' || (VIEW === 'lib' && (TAB === 'tr' || LQ))) ui(); }, 400); }

  /* ---------- zdarzenia ---------- */
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-back]')) { back(); return; }
    if (e.target.closest('#hc-lib, #hc-pl')) { go('host'); return; }
    if (e.target.closest('#n-con')) { CFG.paused = false; saveCfg(); H.st = 'wait'; ui(); ping(); return; }
  });
  $('tabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { TAB = b.dataset.t; LQ = ''; $('q-lib').value = ''; renderLib(); } });
  $('q-lib').addEventListener('input', function () { LQ = this.value; renderLib(); });
  $('q-pl').addEventListener('input', function () { PQ = this.value; renderPl(); });
  $('m-op').addEventListener('click', function () { go('player'); });
  $('m-pp').addEventListener('click', toggle); $('m-nx').addEventListener('click', function () { step(1, false); });
  $('b-pp').addEventListener('click', toggle); $('b-nx').addEventListener('click', function () { step(1, false); }); $('b-pv').addEventListener('click', prev);
  $('b-sh').addEventListener('click', function () {
    Q.shuf = !Q.shuf;
    if (Q.shuf) shuffleKeep(); else { var id = Q.ids[Q.i]; Q.ids = Q.base.slice(); Q.i = Math.max(0, Q.ids.indexOf(id)); }
    saveQ(true); ui(); toast(Q.shuf ? 'Losowo: włączone' : 'Losowo: wyłączone');
  });
  $('b-rp').addEventListener('click', function () { Q.rep = (Q.rep + 1) % 3; saveQ(true); ui(); });
  $('p-q').addEventListener('click', function () { go('queue'); });
  $('p-src').addEventListener('click', function () { go('host'); });
  $('q-clr').addEventListener('click', function () { if (!Q.ids.length) return; Q.ids = Q.ids.slice(0, Q.i + 1); Q.base = Q.ids.slice(); saveQ(true); ui(); });
  $('q-body').addEventListener('click', function (e) { if (e.target.closest('.handle')) return; var r = e.target.closest('[data-q]'); if (!r) return; var i = +r.dataset.q; if (!playableAt(i)) { toast('Ten utwór wymaga hosta'); return; } load(i, 0, true); });
  /* przeciąganie w kolejce */
  var drag = null;
  $('q-body').addEventListener('pointerdown', function (e) {
    var h = e.target.closest('.handle'); if (!h) return; var row = h.closest('.row'); drag = { row: row, from: +row.dataset.q, y0: e.clientY, h: row.offsetHeight + 8, to: +row.dataset.q }; row.classList.add('drag'); h.setPointerCapture(e.pointerId); e.preventDefault();
  });
  $('q-body').addEventListener('pointermove', function (e) {
    if (!drag) return; var dy = e.clientY - drag.y0, n = Q.ids.length - 1 - Q.i; drag.to = Math.max(Q.i + 1, Math.min(Q.ids.length - 1, drag.from + Math.round(dy / drag.h))); drag.row.style.transform = 'translateY(' + dy + 'px)';
    var sc = $('q-body'), r = sc.getBoundingClientRect(); if (e.clientY < r.top + 50) sc.scrollTop -= 8; else if (e.clientY > r.bottom - 50) sc.scrollTop += 8; void n;
  });
  function dragEnd() { if (!drag) return; var d = drag; drag = null; d.row.classList.remove('drag'); d.row.style.transform = ''; if (d.to !== d.from) { var id = Q.ids.splice(d.from, 1)[0]; Q.ids.splice(d.to, 0, id); if (!Q.shuf) Q.base = Q.ids.slice(); saveQ(true); } ui(); }
  $('q-body').addEventListener('pointerup', dragEnd); $('q-body').addEventListener('pointercancel', dragEnd);
  /* pasek postępu */
  var skDrag = false;
  function skPos(e) { var r = $('p-sk').getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); }
  function skDur() { var t = cur(); return isFinite(au.duration) && au.duration > 0 ? au.duration : (t ? t.d : 0); }
  $('p-sk').addEventListener('pointerdown', function (e) { skDrag = true; this.setPointerCapture(e.pointerId); skMove(e); });
  $('p-sk').addEventListener('pointermove', function (e) { if (skDrag) skMove(e); });
  function skMove(e) { var p = skPos(e); $('p-fl').style.width = p * 100 + '%'; $('p-kn').style.left = p * 100 + '%'; $('p-c').textContent = fmt(p * skDur()); }
  function skEnd(e) { if (!skDrag) return; skDrag = false; seek(skPos(e) * skDur()); progress(); }
  $('p-sk').addEventListener('pointerup', skEnd); $('p-sk').addEventListener('pointercancel', function () { skDrag = false; progress(); });
  $('p-sk').addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') seek(au.currentTime + 5); else if (e.key === 'ArrowLeft') seek(au.currentTime - 5); });
  /* okno dialogowe */
  var dlgCb = null;
  function ask(o, cb) { $('d-t').textContent = o.title; $('d-p').textContent = o.text || ''; $('d-in').hidden = !o.input; $('d-in').value = ''; $('d-ok').textContent = o.ok || 'OK'; dlgCb = cb; $('dlg').hidden = false; if (o.input) setTimeout(function () { $('d-in').focus(); }, 50); }
  $('d-no').addEventListener('click', function () { $('dlg').hidden = true; dlgCb = null; });
  $('d-ok').addEventListener('click', function () { var cb = dlgCb, v = $('d-in').value; $('dlg').hidden = true; dlgCb = null; if (cb) cb(v); });
  /* parowanie */
  function applyPair(p) {
    CFG.base = p.base; CFG.token = p.token; CFG.paused = false; saveCfg(); H = { st: 'wait', ms: 0, name: CFG.name, last: 0, err: '' };
    LIB = { tracks: [], playlists: [], rev: '' }; lsSet('fpm.lib', LIB); indexLib(); cancelDl();
    go('lib', {}, true); ping();
  }
  $('pr-ok').addEventListener('click', async function () {
    var p = parseLink($('pr-in').value); if (!p) { $('pr-err').textContent = 'To nie wygląda na link do sparowania. Skopiuj go w programie na komputerze.'; return; }
    $('pr-err').textContent = 'Łączenie…'; var old = { b: CFG.base, t: CFG.token }; CFG.base = p.base; CFG.token = p.token;
    try { var r = await api('/api/ping', { ms: 6000 }); if (r.status === 401) { $('pr-err').textContent = 'Host odrzucił token. Skopiuj świeży link.'; CFG.base = old.b; CFG.token = old.t; return; } if (!r.ok) throw new Error(); }
    catch (e) { $('pr-err').textContent = 'Nie widzę hosta. Sprawdź: host włączony, Tailscale działa na obu urządzeniach, zapora Windows zezwala.'; CFG.base = old.b; CFG.token = old.t; return; }
    $('pr-err').textContent = ''; applyPair(p);
  });
  $('pr-in').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('pr-ok').click(); });

  /* ---------- cykl życia ---------- */
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { ping(); syncLib(); } else saveQ(true); });
  window.addEventListener('online', function () { ping(); }); window.addEventListener('pagehide', function () { saveQ(true); });
  setInterval(function () { if (!document.hidden || !au.paused) ping(); }, 15000);
  setInterval(function () { if (!document.hidden) syncLib(); }, 60000);
  if (NATIVE) { try { var A = window.Capacitor.Plugins.App; if (A && A.addListener) A.addListener('backButton', function () { if (VIEW === 'lib' || VIEW === 'pair') A.exitApp(); else back(); }); } catch (e) {} }

  async function boot() {
    /* z hosta (Chrome na telefonie) adres bierzemy z strony, token z #t= */
    var h = location.hash && /[#&]t=([A-Za-z0-9_\-]{16,})/.exec(location.hash);
    if (h) { CFG.token = h[1]; if (!NATIVE && /^https?:$/.test(location.protocol) && location.host) CFG.base = location.protocol + '//' + location.host; saveCfg(); try { history.replaceState(null, '', location.pathname); } catch (e) {} }
    else if (!CFG.base && !NATIVE && /^https?:$/.test(location.protocol) && location.port) { CFG.base = location.protocol + '//' + location.host; saveCfg(); }
    await loadMeta();
    var s = history.state; VIEW = CFG.token ? (s && s.v && s.v !== 'player' && s.v !== 'queue' ? s.v : 'lib') : 'pair'; VP = s && s.p || {};
    try { history.replaceState({ v: VIEW, p: VP }, ''); } catch (e) {}
    if (VIEW === 'pl' && !plSource()) { VIEW = 'lib'; VP = {}; }
    ui();
    if (Q.ids.length) { /* przywrócone odtwarzanie: bez autostartu */ metaUpdate(); }
    ping(); if (online()) syncLib();
    if (navigator.storage && navigator.storage.persist) { try { navigator.storage.persist(); } catch (e) {} }
  }
  /* pierwsze odtworzenie: poproś o zgodę na powiadomienia (Android 13+) */
  var asked = false; au.addEventListener('play', function () { if (MEDIA && !asked) { asked = true; try { MEDIA.requestPermission(); } catch (e) {} } });
  window.FPM = { Q: Q, CFG: CFG, CACHE: function () { return CACHE; }, H: function () { return H; }, ping: ping, evict: evict };
  boot();
})();
