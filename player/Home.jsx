import React, { useEffect, useRef } from 'react';

/* ===== After Dark masquerade backdrop engine (paste-as-is) ===== */
/* After Dark masquerade backdrop engine (no dependencies). */
function createPlayer(root, userCfg) {
  var CDN = 'https://cdn.jsdelivr.net/gh/stephenjin888/after-dark-awards-reveal@masquerade-media/';
  var RAW = 'https://raw.githubusercontent.com/stephenjin888/after-dark-awards-reveal/masquerade-media/';
  var cfg = Object.assign({ playlistUrl: CDN + 'playlist.json', creditsUrl: CDN + 'credits.txt', fade: 800, stall: 6000, bEvery: 4 }, userCfg || {});
  var params = new URLSearchParams(location.search);
  var LS_CLIPS = 'adp_clips', LS_TITLE = 'adp_title';
  var alive = true, timers = [], listeners = [];
  function on(t, ev, fn, o) { t.addEventListener(ev, fn, o); listeners.push([t, ev, fn, o]); }
  function now() { return Date.now(); }

  // ---------- credits route ----------
  var hashR = (location.hash || '').toLowerCase();
  if (/\/credits\/?$/i.test(location.pathname) || hashR === '#/credits' || hashR === '#credits' || params.has('credits')) {
    root.style.cssText = 'position:fixed;inset:0;background:#000;color:#cfc6b8;overflow:auto;font:14px/1.6 Georgia,serif;padding:6vh 8vw;box-sizing:border-box';
    root.innerHTML = '<h1 style="font-weight:400;letter-spacing:.25em;text-transform:uppercase;font-size:18px;margin:0 0 24px">After Dark &middot; Credits</h1><pre style="white-space:pre-wrap;font:13px/1.7 ui-monospace,Menlo,monospace;margin:0">Loading&hellip;</pre><p style="margin-top:32px"><a href="' + location.pathname.replace(/\/credits\/?$/i, '/') + '" style="color:#c9a24b">&larr; back to player</a></p>';
    var pre = root.querySelector('pre');
    fetch(cfg.creditsUrl).then(function (r) { if (!r.ok) throw 0; return r.text(); })
      .catch(function () { return fetch(cfg.creditsUrl.replace(CDN, RAW)).then(function (r) { return r.text(); }); })
      .then(function (t) { pre.textContent = t; }).catch(function () { pre.textContent = 'Could not load credits.txt'; });
    return { destroy: function () { root.innerHTML = ''; }, getState: function () { return { credits: true }; } };
  }

  // ---------- DOM ----------
  var css = document.createElement('style');
  css.textContent =
    '.adp{position:fixed;inset:0;background:#000;overflow:hidden;font-family:Georgia,serif;color:#e8e0d0;user-select:none}' +
    '.adp video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000;opacity:0;pointer-events:none}' +
    '.adp .v{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 55%,rgba(0,0,0,.55) 100%)}' +
    '.adp .t{position:absolute;left:0;right:0;bottom:5vh;text-align:center;letter-spacing:.6em;text-transform:uppercase;font-size:clamp(12px,1.6vw,22px);opacity:.55;text-shadow:0 0 12px rgba(0,0,0,.9);display:none;pointer-events:none}' +
    '.adp.title .t{display:block}' +
    '.adp .h{position:absolute;left:14px;top:12px;font:11px/1.4 ui-monospace,Menlo,monospace;color:#cfc6b8;opacity:.0;transition:opacity 1.5s;pointer-events:none;text-shadow:0 0 6px #000}' +
    '.adp .h.show{opacity:.7}' +
    '.adp .m{position:absolute;left:0;right:0;top:45%;text-align:center;font:13px ui-monospace,Menlo,monospace;color:#cfc6b8;display:none}' +
    '.adp .p{position:absolute;right:14px;top:12px;width:min(440px,92vw);background:rgba(10,8,6,.92);border:1px solid #3a3226;border-radius:8px;padding:12px;font:12px/1.5 system-ui,sans-serif;display:none;z-index:5}' +
    '.adp .p textarea{width:100%;height:130px;background:#000;color:#e8e0d0;border:1px solid #3a3226;border-radius:4px;font:11px ui-monospace,Menlo,monospace;box-sizing:border-box}' +
    '.adp .p button{background:#2a2218;color:#e8e0d0;border:1px solid #4a3f2e;border-radius:4px;padding:4px 10px;margin:6px 6px 0 0;cursor:pointer}' +
    '.adp .p a{color:#c9a24b}' +
    '.adp .p .s{font:11px ui-monospace,Menlo,monospace;opacity:.7;margin-top:8px}' +
    '.adp.panel .p{display:block}' +
    '.adp.hide .p,.adp.hide .h{display:none!important}' +
    '.adp.hide,.adp.idle{cursor:none}';
  document.head.appendChild(css);
  root.innerHTML = '';
  var el = document.createElement('div'); el.className = 'adp'; root.appendChild(el);
  function mkVideo() { var v = document.createElement('video'); v.muted = true; v.defaultMuted = true; v.setAttribute('muted', ''); v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.disablePictureInPicture = true; v.controls = false; v.loop = false; el.appendChild(v); return v; }
  var vA = mkVideo(), vB = mkVideo();
  var vig = document.createElement('div'); vig.className = 'v'; el.appendChild(vig);
  var titleEl = document.createElement('div'); titleEl.className = 't'; titleEl.textContent = 'After Dark'; el.appendChild(titleEl);
  var hint = document.createElement('div'); hint.className = 'h'; hint.textContent = 'F fullscreen · Space pause · N next · S settings · H hide UI'; el.appendChild(hint);
  var msg = document.createElement('div'); msg.className = 'm'; el.appendChild(msg);
  var panel = document.createElement('div'); panel.className = 'p';
  panel.innerHTML = '<b>Settings</b> <span style="opacity:.6">(S to close)</span><div style="margin:8px 0 4px">Your own clip URLs (one per line, .mp4):</div><textarea spellcheck="false" placeholder="https://.../clip1.mp4"></textarea><div><label><input type="checkbox" class="tt"> Show small &ldquo;After Dark&rdquo; title</label></div><button class="sv">Save &amp; mix in</button><button class="cl">Clear clips</button> <a href="#/credits" target="_blank">Credits</a><div class="s"></div>';
  el.appendChild(panel);
  var ta = panel.querySelector('textarea'), tt = panel.querySelector('.tt'), stat = panel.querySelector('.s');

  // ---------- items / queue ----------
  var items = [], customItems = [];
  function stem(u) { var f = u.split('/').pop().split('?')[0]; return f.split('_')[0]; }
  function parseClips(text) { return (text || '').split(/[\s,|]+/).filter(function (s) { return /^https?:\/\//i.test(s); }); }
  function loadCustom() {
    var urls = parseClips(params.get('clips')).concat(parseClips(localStorage.getItem(LS_CLIPS)));
    var seen = {}; customItems = [];
    urls.forEach(function (u) { if (!seen[u]) { seen[u] = 1; customItems.push({ url: u, tier: 'A', variant: false, src: u, seconds: 0, custom: true }); } });
  }
  function norm(e) { return { url: e.url, tier: e.tier === 'B' ? 'B' : 'A', variant: !!e.variant_of, src: stem(e.url), seconds: e.seconds || 0 }; }
  function allItems() { return items.concat(customItems); }
  function fallbackFor(it) { return it.url.indexOf(CDN) === 0 ? RAW + it.url.slice(CDN.length) : null; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var q = { phase: 1, buf: [], carry: [], last: null, cycles: 0 };
  // Prefer the group with the most shots left (stops one group being stranded at the end of a pass and playing back to back); never the same group as `last` when avoidable.
  function pickIdx(pool, last) {
    var cnt = {}, i, best = -1, bc = -1, rnd = -1;
    for (i = 0; i < pool.length; i++) cnt[pool[i].src] = (cnt[pool[i].src] || 0) + 1;
    var cands = [];
    for (i = 0; i < pool.length; i++) if (pool[i].src !== last) cands.push(i);
    if (!cands.length) return 0;
    if (Math.random() < 0.3) return cands[Math.floor(Math.random() * cands.length)];
    for (i = 0; i < cands.length; i++) { var c = cnt[pool[cands[i]].src]; if (c > bc) { bc = c; best = cands[i]; } }
    return best;
  }
  function buildPhase() {
    var all = allItems();
    for (var tries = 0; tries < 2; tries++) {
      q.phase = 1 - q.phase; if (q.phase === 0) q.cycles++;
      var src = all.filter(function (i) { return q.phase === 0 ? !i.variant : i.variant; });
      var A = shuffle(src.filter(function (i) { return i.tier !== 'B'; }));
      var B = shuffle(src.filter(function (i) { return i.tier === 'B'; }).concat(q.carry)); q.carry = [];
      if (!A.length && !B.length) continue;
      var out = [], since = 0, last = q.last;
      while (A.length) {
        var useB = B.length && since >= cfg.bEvery && Math.random() < 0.65;
        var pool = useB ? B : A, it = pool.splice(pickIdx(pool, last), 1)[0];
        out.push(it); last = it.src; since = useB ? 0 : since + 1;
      }
      if (!out.length) { while (B.length) { var x = B.splice(pickIdx(B, last), 1)[0]; out.push(x); last = x.src; } }
      q.carry = B; q.last = last; q.buf = out; return;
    }
    q.buf = shuffle(all.slice());
  }
  function nextItem() { if (!q.buf.length) buildPhase(); return q.buf.shift(); }

  // ---------- playback ----------
  var cur = vA, nxt = vB, curItem = null, nxtItem = null;
  var paused = false, fading = false, want = false, waitSince = 0, lastT = -1, lastTAt = now();
  var stats = { played: 0, fades: 0, errors: 0, skipped: 0, retried: 0 };
  function note(t) { msg.textContent = t; msg.style.display = t ? 'block' : 'none'; }
  function loadInto(v, it, useFallback) {
    clearTimeout(v._wd);
    v._ready = false; v._fb = !!useFallback;
    v.style.transition = 'none'; v.style.opacity = 0; v.style.zIndex = 0;
    v.src = (useFallback && fallbackFor(it)) || it.url;
    v.load();
    v._wd = setTimeout(function () { if (alive && !v._ready && v === nxt) failNext(); }, cfg.stall);
    timers.push(v._wd);
  }
  function loadNext() { if (!allItems().length) return; nxtItem = nextItem(); loadInto(nxt, nxtItem, false); }
  function failNext() {
    stats.errors++;
    if (!nxt._fb) { stats.retried++; loadInto(nxt, nxtItem, true); }   // raw.githubusercontent for CDN clips, same URL once for custom clips
    else { stats.skipped++; loadNext(); }
  }
  function wire(v) {
    on(v, 'canplay', function () { v._ready = true; if (v === nxt) tryFade(); });
    on(v, 'loadeddata', function () { if (v.readyState >= 3) v._ready = true; });
    on(v, 'error', function () { if (!v.getAttribute('src')) return; if (v === nxt) failNext(); else if (v === cur && !fading) advance(); });
  }
  wire(vA); wire(vB);
  function advance() { if (want || fading) return; want = true; waitSince = now(); tryFade(); }
  function tryFade() {
    if (!want || fading || !nxtItem) return;
    if (nxt._ready) doFade();
    else if (now() - waitSince > cfg.stall) { waitSince = now(); failNext(); }
  }
  function doFade() {
    fading = true; want = false; note('');
    var inEl = nxt, outEl = cur, inItem = nxtItem;
    inEl.currentTime = 0;
    var pr = inEl.play(); if (pr && pr.catch) pr.catch(function () { if (!paused) note('Click anywhere to start playback'); });
    inEl.style.zIndex = 2; outEl.style.zIndex = 1;
    void inEl.offsetWidth;
    inEl.style.transition = 'opacity ' + cfg.fade + 'ms linear'; inEl.style.opacity = 1;
    stats.fades++;
    var t = setTimeout(function () {
      if (!alive) return;
      outEl.pause(); outEl.style.transition = 'none'; outEl.style.opacity = 0; outEl.style.zIndex = 0;
      cur = inEl; nxt = outEl; curItem = inItem; stats.played++;
      lastT = -1; lastTAt = now(); fading = false;
      if (paused) cur.pause();
      loadNext(); status();
    }, cfg.fade + 60);
    timers.push(t);
  }
  function tick() {
    if (!alive) return;
    if (!curItem && !fading && !want && nxtItem === null && allItems().length) { loadNext(); advance(); }
    if (want) tryFade();
    if (!curItem || paused || fading || want) return;
    var d = cur.duration, t = cur.currentTime;
    if (t !== lastT) { lastT = t; lastTAt = now(); }
    else if (!cur.paused && now() - lastTAt > cfg.stall) { stats.errors++; stats.skipped++; lastTAt = now(); advance(); return; }
    if (isFinite(d) && d - t <= cfg.fade / 1000 + 0.05) advance();
    else if (cur.ended) advance();
  }
  var iv = setInterval(tick, 100);
  function status() {
    stat.textContent = 'now: ' + (curItem ? curItem.url.split('/').pop() : '-') + ' | played ' + stats.played + ' | queued ' + q.buf.length + ' | ' + (q.phase === 0 ? 'unique' : 'variants') + ' pass | cycles ' + q.cycles + ' | errors ' + stats.errors + ' (retried ' + stats.retried + ', skipped ' + stats.skipped + ')' + ' | custom ' + customItems.length;
  }
  var siv = setInterval(function () { if (el.classList.contains('panel')) status(); }, 1000);

  // ---------- UI / keys ----------
  function applyTitle() { var on = localStorage.getItem(LS_TITLE) === '1' || params.get('title') === '1'; el.classList.toggle('title', on); tt.checked = on; }
  function toggleFs() {
    var d = document;
    if (d.fullscreenElement) d.exitFullscreen(); else (d.documentElement.requestFullscreen || d.documentElement.webkitRequestFullscreen || function () {}).call(d.documentElement);
  }
  function togglePause() {
    paused = !paused;
    if (paused) { cur.pause(); if (fading) nxt.pause(); } else { var p = cur.play(); if (p && p.catch) p.catch(function () {}); lastTAt = now(); }
  }
  on(document, 'keydown', function (e) {
    var tg = e.target && e.target.tagName; if (tg === 'TEXTAREA' || tg === 'INPUT') { if (e.key === 'Escape' || (e.key.toLowerCase() === 's' && e.ctrlKey)) { el.classList.remove('panel'); } return; }
    var k = e.key.toLowerCase();
    if (k === 'f') toggleFs();
    else if (k === ' ' || e.code === 'Space') { e.preventDefault(); togglePause(); }
    else if (k === 'n') advance();
    else if (k === 'h') el.classList.toggle('hide');
    else if (k === 's') { el.classList.toggle('panel'); status(); }
  });
  on(el, 'click', function () { note(''); if (!paused) { var p = cur.play(); if (p && p.catch) p.catch(function () {}); } });
  var idleT; function wake() { el.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(function () { el.classList.add('idle'); }, 3000); }
  on(document, 'mousemove', wake); wake();
  panel.querySelector('.sv').onclick = function () {
    localStorage.setItem(LS_CLIPS, ta.value); localStorage.setItem(LS_TITLE, tt.checked ? '1' : '0');
    loadCustom(); applyTitle(); q.phase = 1; q.buf = []; q.carry = []; status();
  };
  panel.querySelector('.cl').onclick = function () { ta.value = ''; localStorage.removeItem(LS_CLIPS); loadCustom(); q.phase = 1; q.buf = []; q.carry = []; status(); };
  tt.onchange = function () { localStorage.setItem(LS_TITLE, tt.checked ? '1' : '0'); applyTitle(); };
  ta.value = localStorage.getItem(LS_CLIPS) || ''; applyTitle(); loadCustom();
  setTimeout(function () { hint.classList.add('show'); setTimeout(function () { hint.classList.remove('show'); }, 7000); }, 500);

  // ---------- boot ----------
  function fetchPlaylist() {
    // raw.githubusercontent first (always the latest commit; jsDelivr branch URLs can serve a stale playlist for hours), then jsDelivr.
    function get(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
    var rawU = cfg.playlistUrl.replace(CDN, RAW) + '?t=' + Date.now();
    return get(rawU).catch(function () { return get(cfg.playlistUrl); });
  }
  function boot() {
    fetchPlaylist().then(function (pl) {
      items = pl.filter(function (e) { return e && e.url; }).map(norm);
      note(''); loadNext(); advance();
    }).catch(function () {
      if (customItems.length) { note(''); loadNext(); advance(); }
      else { note('Playlist unreachable - retrying in 10s'); timers.push(setTimeout(boot, 10000)); }
    });
  }
  boot();

  var api = {
    destroy: function () { alive = false; clearInterval(iv); clearInterval(siv); timers.forEach(clearTimeout); listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); }); try { vA.pause(); vB.pause(); } catch (e) {} root.innerHTML = ''; css.remove(); },
    getState: function () { return { cur: curItem && curItem.url, next: nxtItem && nxtItem.url, paused: paused, fading: fading, stats: stats, items: items.length, custom: customItems.length, phase: q.phase, cycles: q.cycles, queue: q.buf.length, curOpacity: cur.style.opacity, nxtOpacity: nxt.style.opacity }; },
    _q: q, _next: function () { return nextItem(); }, _advance: advance
  };
  try { root.__adp = api; window.__adp = api; } catch (e) {}
  return api;
}

export default function Home() {
  const ref = useRef(null);
  useEffect(() => {
    const p = createPlayer(ref.current);
    return () => p.destroy();
  }, []);
  return <div ref={ref} style={{ position: 'fixed', inset: 0, background: '#000' }} />;
}
