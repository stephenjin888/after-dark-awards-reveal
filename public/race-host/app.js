/* After Dark Masquerade Ball - projector reveal (Pony Race + Wheel). Static page: no secrets in this file. */
(function () {
  'use strict';
  var Q = new URLSearchParams(location.search);
  var API = String(Q.get('api') || window.REVEAL_API_URL || '').trim();
  var API_OK = /^https?:\/\//.test(API);
  var MANUAL = Q.get('manual') === '1';
  var $ = function (id) { return document.getElementById(id); };
  var RIG = window.PONY_RIG;
  var VARIANTS = ['white', 'red', 'gold', 'black', 'red', 'white'];
  var START_X = 400, FINISH_X = 1600, WIN_X = 1785, MIN_SEP = 8, GAP_CAP = 120;
  var TRACK_TOP = 560, TRACK_BOT = 1012;
  var NOSE = 773, HOOF = 645, POLE_X = 270;
  var RACE_T = 11.0;
  var TAU = Math.PI * 2;

  var PIN = null, awards = [], cur = 0, mode = 'race', fieldMode = 'tied';
  var phase = 'pin', lanes = [], race = null, wheel = null, tie = null, gTime = 0;
  var cam = { z: 1, x: 0, y: 0, tz: 1, tx: 0, ty: 0 };
  var flash = 0, confetti = [], hudTimer = null, lastWinner = null;

  // ---------------- utilities ----------------
  function el(tag, cls, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function hint(t) { $('hint').textContent = t || ''; }
  function hudMsg(t) { $('hudmsg').textContent = t || ''; if (t) showHud(); }
  // Uniform int in [0, n) from crypto.getRandomValues (rejection sampling, no modulo bias).
  function randInt(n) {
    var buf = new Uint32Array(1), lim = Math.floor(0x100000000 / n) * n;
    do { crypto.getRandomValues(buf); } while (buf[0] >= lim);
    return buf[0] % n;
  }
  // Fisher-Yates shuffle driven by crypto.getRandomValues (never Math.random).
  function shuffleInPlace(arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = randInt(i + 1), t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }
  function sameSet(a, b) { return a.length === b.length && a.slice().sort().join('\u0001') === b.slice().sort().join('\u0001'); }
  function award() { return awards[cur]; }
  function isLocked(a) { a = a || award(); return !!(a && ((a.tied && !a.tieResolved) || a.empty)); }

  // ---------------- API (GET fetch; JSONP fallback for hosts that block CORS) ----------------
  var jsonpN = 0;
  function apiUrl(params) {
    var u = new URL(API);
    Object.keys(params).forEach(function (k) { u.searchParams.set(k, params[k]); });
    return u;
  }
  function jsonp(u) {
    return new Promise(function (res, rej) {
      var cb = '__rv' + (++jsonpN) + '_' + Date.now();
      var s = document.createElement('script');
      u.searchParams.set('callback', cb);
      window[cb] = function (o) { delete window[cb]; s.remove(); res(o); };
      s.onerror = function () { delete window[cb]; s.remove(); rej(new Error('network')); };
      s.src = u.toString(); document.head.appendChild(s);
    });
  }
  function api(params, needPin) {
    if (needPin !== false) params.pin = PIN;
    params._ = Date.now();
    var u = apiUrl(params);
    return fetch(u.toString(), { method: 'GET', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .catch(function () { return jsonp(apiUrl(params)); });
  }

  // ---------------- stage scaling ----------------
  function fit() {
    var W = innerWidth, H = innerHeight, s = Math.min(W / 1920, H / 1080);
    $('stage').style.transform = 'translate(' + ((W - 1920 * s) / 2) + 'px,' + ((H - 1080 * s) / 2) + 'px) scale(' + s + ')';
  }
  addEventListener('resize', fit); fit();

  // ---------------- PIN keypad ----------------
  var pinBuf = '';
  function pinDots() { [].forEach.call($('pindots').children, function (d, i) { d.className = i < pinBuf.length ? 'f' : ''; }); }
  function pinKey(k) {
    if (phase !== 'pin') return;
    if (k === 'del') pinBuf = pinBuf.slice(0, -1);
    else if (/^\d$/.test(k) && pinBuf.length < 6) pinBuf += k;
    pinDots();
    if (pinBuf.length === 6) submitPin();
  }
  function submitPin() {
    var tryPin = pinBuf; $('pinmsg').textContent = 'Checking…';
    if (!API_OK) { $('pinmsg').textContent = 'Setup needed: paste the Apps Script web app URL into config.js.'; pinBuf = ''; pinDots(); return; }
    PIN = tryPin;
    api({ action: 'auth' }).then(function (r) {
      if (r && r.ok) { $('pinmsg').textContent = 'Loading nominees…'; return loadAwards().then(function () { $('pin').classList.add('hidden'); goto(0, true); }); }
      PIN = null; pinBuf = ''; pinDots();
      $('pinmsg').textContent = (r && r.error === 'unauthorized') ? 'Wrong PIN. Try again.' : ((r && r.error) || 'Could not check the PIN.');
      var c = document.querySelector('.pin-card'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
    }).catch(function () { PIN = null; pinBuf = ''; pinDots(); $('pinmsg').textContent = 'Cannot reach the sheet. Check the internet and REVEAL_API_URL.'; });
  }
  (function buildPad() {
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', ''].forEach(function (k) {
      var b = el('button', '', $('pinpad'));
      b.textContent = k === 'del' ? '⌫' : k; if (!k) b.style.visibility = 'hidden';
      b.addEventListener('click', function (ev) { ev.stopPropagation(); pinKey(k); });
    });
    if (!API_OK) $('pinmsg').textContent = 'Setup needed: paste the Apps Script web app URL into config.js.';
  })();

  // ---------------- data ----------------
  function loadAwards() {
    return api({ action: 'awards' }).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.error) || 'load failed');
      awards = r.awards;
      var sel = $('awardsel'); sel.innerHTML = '';
      awards.forEach(function (a, i) { var o = el('option', '', sel); o.value = i; o.textContent = (i + 1) + '. ' + a.award + (a.tied && !a.tieResolved ? '  (TIE)' : ''); });
      sel.value = cur;
    });
  }
  function gateNames(a) {
    if (a.tied) return fieldMode === 'all' && a.tieResolved ? uniq(a.field.concat(a.tiedNames)).sort() : a.tiedNames.slice().sort();
    return a.field.slice();
  }
  function uniq(arr) { var s = {}; return arr.filter(function (x) { if (s[x]) return false; s[x] = 1; return true; }); }

  // ---------------- track ----------------
  function laneGeom(n) {
    var lh = Math.min(112, (TRACK_BOT - TRACK_TOP) / Math.max(n, 1));
    var top = TRACK_BOT - lh * n;
    var s = clamp(0.30 + (6 - n) * 0.018, 0.28, 0.37);
    return { lh: lh, top: top, s: s };
  }
  function buildTrack(n) {
    var t = $('track'); t.innerHTML = '';
    var g = laneGeom(n);
    var rail = el('div', '', t); rail.id = 'buntline'; rail.style.top = (g.top - 8) + 'px';
    var cols = ['', 'g', 'w', 'k'];
    for (var i = 0; i < 38; i++) { var p = el('div', 'pennant ' + cols[i % 4], t); p.style.left = (120 + i * 44.2) + 'px'; p.style.top = (g.top - 6) + 'px'; }
    for (var j = 0; j < n; j++) {
      var L = el('div', 'lane', t); L.style.top = (g.top + g.lh * j) + 'px'; L.style.height = g.lh + 'px';
      var ln = el('div', 'ln', L); ln.textContent = String(j + 1);
      var fl = el('div', 'fl', L); fl.textContent = '❦';
    }
    var sl = el('div', '', t); sl.id = 'startline'; sl.style.left = (START_X - 3) + 'px'; sl.style.top = g.top + 'px'; sl.style.height = (TRACK_BOT - g.top) + 'px';
    var fl2 = el('div', '', t); fl2.id = 'finishline'; fl2.style.left = (FINISH_X - 11) + 'px'; fl2.style.top = (g.top - 4) + 'px'; fl2.style.height = (TRACK_BOT - g.top + 4) + 'px';
    var flag = el('img', '', t); flag.id = 'flag'; flag.src = 'assets/pony/finish_flag.webp'; flag.alt = '';
    flag.style.left = (FINISH_X - 6) + 'px'; flag.style.top = (g.top - 268) + 'px';
    var fll = el('div', '', t); fll.id = 'finishlabel'; fll.textContent = 'FINISH'; fll.style.left = (FINISH_X + 20) + 'px'; fll.style.top = (TRACK_BOT - 34) + 'px';
    var stl = el('div', '', t); stl.id = 'startlabel'; stl.textContent = 'START'; stl.style.left = (START_X + 12) + 'px'; stl.style.top = (TRACK_BOT - 34) + 'px';
  }

  // ---------------- ponies ----------------
  var ORDER = ['tail', 'leg_bf', 'leg_ff', 'leg_bn', 'leg_fn', 'body', 'head', 'saddle'];
  function partFile(id, p, v) {
    if (id === 'tail' || id === 'pole') return p.file;
    if (p.file === 'leg_front' || p.file === 'leg_back') return p.file + (p.far ? '_far_' : '_') + v;
    return p.file + '_' + v;
  }
  function mkPart(id, v, parent) {
    var p = RIG.parts[id]; var sc = Array.isArray(p.scale) ? p.scale : [p.scale, p.scale];
    var im = el('img', 'part', parent); im.alt = ''; im.draggable = false;
    im.src = 'assets/pony/' + partFile(id, p, v) + '.webp';
    im.style.width = (p.w * sc[0]) + 'px'; im.style.height = (p.h * sc[1]) + 'px';
    im.style.left = (p.pos[0] - p.pivot[0] * sc[0]) + 'px'; im.style.top = (p.pos[1] - p.pivot[1] * sc[1]) + 'px';
    im.style.transformOrigin = (p.pivot[0] * sc[0]) + 'px ' + (p.pivot[1] * sc[1]) + 'px';
    return im;
  }
  function setTagText(tag, name, pair) {
    tag.innerHTML = '';
    var parts = pair ? String(name).split(' & ') : [String(name)];
    tag.classList.toggle('pair', parts.length > 1);
    parts.forEach(function (n, i) {
      if (i) { var a = el('span', 'amp', tag); a.textContent = '&'; }
      var b = el('b', '', tag); b.textContent = n;
    });
  }
  // Lanes and colours are shuffled independently every time the field is built, so neither lane
  // position nor pony colour says anything about rank.
  function buildLanes(names, pair) {
    $('ponies').innerHTML = ''; $('tags').innerHTML = '';
    var n = names.length, g = laneGeom(n);
    var order = shuffleInPlace(names.slice()), pal = shuffleInPlace(VARIANTS.slice());
    buildTrack(n);
    lanes = order.map(function (name, i) {
      var v = pal[i % pal.length];
      var root = el('div', 'pony', $('ponies')); root.style.zIndex = 10 + i;
      var inner = el('div', 'inner', root); inner.style.transform = 'scale(' + g.s + ')';
      var sh = el('div', 'shadow', inner); sh.style.left = '-120px'; sh.style.top = (HOOF - 40) + 'px'; sh.style.width = '900px'; sh.style.height = '90px';
      mkPart('pole', v, inner);
      var horse = el('div', 'horse', inner);
      var parts = {};
      ORDER.forEach(function (id) { parts[id] = mkPart(id, v, horse); });
      var tag = el('div', 'tag', $('tags')); setTagText(tag, name, pair);
      var baseline = g.top + g.lh * (i + 1) - 10;
      var l = { name: name, root: root, horse: horse, parts: parts, shadow: sh, tag: tag, s: g.s, baseline: baseline, x: START_X - 6, ph: i * 1.37, amp: 0.3, speed: 0, variant: v };
      placePony(l);
      return l;
    });
  }
  function placePony(l) {
    var s = l.s;
    l.root.style.transform = 'translate(' + (l.x - NOSE * s).toFixed(1) + 'px,' + (l.baseline - HOOF * s).toFixed(1) + 'px)';
    var ty = l.baseline - (HOOF + 330) * s - 40;
    l.tag.style.transform = 'translate(' + (l.x - (NOSE - POLE_X) * s).toFixed(1) + 'px,' + ty.toFixed(1) + 'px) translate(-50%,-50%)';
  }
  function animPony(l, dt) {
    var target = (race && race.running) ? 1 : (phase === 'racewait' ? 0.6 : 0.28);
    l.amp = lerp(l.amp, target, Math.min(1, dt * 3));
    var freq = 0.55 + 0.9 * l.amp + Math.min(1.3, l.speed / 420);
    l.ph += dt * TAU * freq;
    var a = l.amp, ph = l.ph, s = Math.sin(ph), c = Math.cos(ph);
    var bob = -s * 24 * a, pitch = c * 7 * a;
    l.horse.style.transform = 'translateY(' + bob.toFixed(2) + 'px) rotate(' + pitch.toFixed(2) + 'deg)';
    var P = l.parts;
    P.leg_fn.style.transform = 'rotate(' + (-8 + Math.sin(ph) * 32 * a).toFixed(2) + 'deg)';
    P.leg_ff.style.transform = 'rotate(' + (-8 + Math.sin(ph + 0.8) * 28 * a).toFixed(2) + 'deg)';
    P.leg_bn.style.transform = 'rotate(' + (6 - Math.sin(ph + 0.35) * 28 * a).toFixed(2) + 'deg)';
    P.leg_bf.style.transform = 'rotate(' + (6 - Math.sin(ph + 1.1) * 24 * a).toFixed(2) + 'deg)';
    P.tail.style.transform = 'rotate(' + (4 + Math.sin(ph + 1.3) * 10 * a).toFixed(2) + 'deg) skewX(' + (Math.sin(ph * 2) * 4 * a).toFixed(2) + 'deg)';
    P.head.style.transform = 'rotate(' + (Math.sin(ph + 0.5) * 6 * a).toFixed(2) + 'deg)';
    P.saddle.style.transform = 'rotate(' + (Math.sin(ph + 0.2) * 1.2 * a).toFixed(2) + 'deg)';
    l.shadow.style.transform = 'scaleX(' + (1 + s * 0.08 * a).toFixed(3) + ')';
    l.shadow.style.opacity = (0.8 + s * 0.2 * a).toFixed(2);
  }

  // ---------------- race plan (deterministic) ----------------
  // Final nose x for the whole field: { name: x }. The winner crosses the line; every other pony stops
  // just short of it. Non-winners are placed by share (name A-Z breaks ties for position only):
  // 2nd 12-25 px short, 3rd 30-45 px, the rest 60-120 px, each at least MIN_SEP px behind the one ahead.
  function finalX(runners, leader) {
    var out = {}, prev = -Infinity;
    runners.filter(function (r) { return r.name !== leader; })
      .map(function (r) { return { name: r.name, share: clamp(Number(r.share) || 0, 0, 1) }; })
      .sort(function (a, b) { return (b.share - a.share) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0); })
      .forEach(function (r, i) {
        var miss = 1 - r.share, gap;
        if (i === 0) gap = 12 + miss * 13;
        else if (i === 1) gap = 30 + miss * 15;
        else gap = Math.min(GAP_CAP, 60 + (i - 2) * 15 + miss * 20);
        gap = Math.max(gap, prev + MIN_SEP);
        out[r.name] = FINISH_X - gap; prev = gap;
      });
    out[leader] = WIN_X;
    return out;
  }
  function planRace(rv) {
    var byName = {}; rv.runners.forEach(function (r) { byName[r.name] = r.share; });
    var FX = finalX(rv.runners, rv.leader);
    var K = 1200, x0 = START_X - 6;
    var plans = lanes.map(function (l, i) {
      var isW = l.name === rv.leader, F = FX[l.name] !== undefined ? FX[l.name] : FINISH_X - GAP_CAP;
      var tab = new Float32Array(K + 1), prev = x0;
      var amp = isW ? 34 : 62, f = 1.15 + 0.31 * ((i * 7) % 5), phi = 0.13 * ((i * 3) % 7);
      var p = 1.45 + 0.22 * ((i * 5) % 4);
      var cross = (FINISH_X - x0) / (F - x0);
      for (var k = 0; k <= K; k++) {
        var u = k / K, e;
        if (isW) e = u < 0.9 ? cross * Math.pow(u / 0.9, 1.45) : cross + (1 - cross) * (1 - Math.pow(1 - (u - 0.9) / 0.1, 2));
        else e = 1 - Math.pow(1 - u, p);
        var w = amp * Math.pow(Math.sin(Math.PI * u), 2) * Math.sin(TAU * (f * u + phi));
        var x = x0 + (F - x0) * e + w;
        if (!isW) x = Math.min(x, F);
        x = Math.max(prev, x); if (isW && u < 0.85) x = Math.min(x, FINISH_X - 30);
        tab[k] = prev = x;
      }
      tab[K] = F;
      return { tab: tab, F: F, isW: isW, share: byName[l.name] };
    });
    return plans;
  }
  function sample(tab, u) { var K = tab.length - 1, f = clamp(u, 0, 1) * K, i = Math.floor(f); return i >= K ? tab[K] : lerp(tab[i], tab[i + 1], f - i); }

  function startRace() {
    var a = award(); if (isLocked(a)) { lockShake(); return; }
    phase = 'racewait'; hint('And they\u2019re off\u2026');
    var params = { action: 'reveal', award: cur }; if (a.tied) params.mode = fieldMode;
    api(params).then(function (rv) {
      if (!rv || !rv.ok) { phase = 'ready'; if (rv && rv.locked) { a.tieResolved = false; applyLock(); } hudMsg((rv && rv.error) || 'Could not load the result.'); return; }
      lastWinner = { name: rv.leader, pair: !!rv.pair, award: rv.award };
      // Keep the lanes the audience already sees; only rebuild (and reshuffle) if the runner set changed.
      var names = rv.runners.map(function (r) { return r.name; });
      if (!sameSet(names, lanes.map(function (l) { return l.name; }))) buildLanes(names.sort(), rv.pair);
      var plans = planRace(rv);
      race = { plans: plans, t: 0, running: true, scale: 1, slowHold: 0, crossed: false, done: false, endT: 0, rv: rv };
      window.__reveal.lastPlan = plans.map(function (p, i) { return { name: lanes[i].name, share: p.share, finalX: p.F, winner: p.isW }; });
      phase = 'racing'; hint('');
    }).catch(function () { phase = 'ready'; hudMsg('Cannot reach the sheet.'); hint('Click or press Space to start the race'); });
  }
  function stepRace(dt) {
    if (!race || !race.running) return;
    var wi = -1; race.plans.forEach(function (p, i) { if (p.isW) wi = i; });
    var W = lanes[wi];
    // slow motion + zoom near the line
    var near = W && W.x > FINISH_X - 150 && !race.done;
    var targetScale = near && race.slowHold < 1.6 ? 0.22 : 1;
    race.scale = lerp(race.scale, targetScale, Math.min(1, dt * 6));
    if (near) { race.slowHold += dt; cam.tz = 1.5; focusOn(W); }
    var dtr = dt * race.scale;
    race.t = Math.min(RACE_T, race.t + dtr);
    var u = race.t / RACE_T;
    lanes.forEach(function (l, i) {
      var nx = sample(race.plans[i].tab, u);
      l.speed = dtr > 0 ? (nx - l.x) / Math.max(dt, 1e-3) / Math.max(race.scale, 0.2) : 0;
      l.x = nx; placePony(l);
    });
    if (W && !race.crossed && W.x >= FINISH_X) { race.crossed = true; flash = 1; W.tag.classList.add('win'); }
    if (u >= 1 && !race.done) { race.done = true; race.endT = 0; lanes.forEach(function (l) { l.speed = 0; }); }
    if (race.done) { race.endT += dt; if (race.endT > 0.9) { race.running = false; showWinner(W); } }
  }
  function focusOn(l) {
    var fx = l.x - 120, fy = l.baseline - 170;
    var z = cam.tz;
    cam.tx = clamp(960 - fx * z, 1920 - 1920 * z, 0); cam.ty = clamp(560 - fy * z, 1080 - 1080 * z, 0);
  }
  function resetCam() { cam.tz = 1; cam.tx = 0; cam.ty = 0; }
  function stepCam(dt) {
    var k = Math.min(1, dt * 2.2);
    cam.z = lerp(cam.z, cam.tz, k); cam.x = lerp(cam.x, cam.tx, k); cam.y = lerp(cam.y, cam.ty, k);
    $('world').style.transform = 'translate(' + cam.x.toFixed(1) + 'px,' + cam.y.toFixed(1) + 'px) scale(' + cam.z.toFixed(4) + ')';
  }

  // ---------------- winner ----------------
  function showWinner(fromLane) {
    phase = 'winner';
    var w = lastWinner, box = $('winner'), nm = $('wname');
    var parts = w.pair ? String(w.name).split(' & ') : [w.name];
    nm.innerHTML = '';
    parts.forEach(function (p, i) { if (i) { var a = el('span', 'amp', nm); a.textContent = '&'; } var s = el('span', '', nm); s.textContent = p; s.style.display = 'block'; });
    $('wkicker').textContent = parts.length > 1 ? 'Winners' : 'Winner';
    $('waward').textContent = 'The ' + w.award + ' Award';
    var fs = parts.length > 1 ? 120 : 150; nm.style.fontSize = fs + 'px';
    box.classList.remove('hidden', 'in');
    var guard = 0; while (nm.scrollWidth > 1760 && guard++ < 40) { fs -= 6; nm.style.fontSize = fs + 'px'; }
    if (fromLane) {
      var r = fromLane.tag.getBoundingClientRect(), sr = $('stage').getBoundingClientRect(), sc = sr.width / 1920;
      box.style.setProperty('--fx', (((r.left + r.width / 2) - sr.left) / sc - 960) + 'px');
      box.style.setProperty('--fy', (((r.top + r.height / 2) - sr.top) / sc - 540) + 'px');
    } else { box.style.setProperty('--fx', '0px'); box.style.setProperty('--fy', '0px'); }
    void box.offsetWidth; box.classList.add('in');
    burst(260);
    hint('Click or press Space to close the curtain  ·  → next award');
    window.__reveal.winnerShown = w.name;
  }
  function dismissWinner() {
    $('winner').classList.add('hidden'); $('winner').classList.remove('in');
    resetCam(); confetti.length = 0; drawConfetti();
    closeCurtain(function () { phase = 'closed'; resetField(); hint(''); });
  }

  // ---------------- confetti ----------------
  var CC = ['#B31B1B', '#C9A227', '#E8C766', '#111111', '#FFFFFF', '#7d1010'];
  var cseed = 1; function rnd() { cseed = (cseed * 16807) % 2147483647; return (cseed - 1) / 2147483646; } // deterministic visual-only PRNG
  function burst(n) {
    for (var i = 0; i < n; i++) {
      var side = i % 3, x = side === 0 ? -20 : side === 1 ? 1940 : rnd() * 1920, y = side === 2 ? -30 : 760 + rnd() * 120;
      var vx = side === 0 ? 500 + rnd() * 700 : side === 1 ? -500 - rnd() * 700 : (rnd() - 0.5) * 200;
      var vy = side === 2 ? 80 + rnd() * 200 : -900 - rnd() * 600;
      confetti.push({ x: x, y: y, vx: vx, vy: vy, r: rnd() * TAU, vr: (rnd() - 0.5) * 12, w: 10 + rnd() * 14, h: 6 + rnd() * 8, c: CC[i % CC.length], life: 0 });
    }
  }
  function stepConfetti(dt) {
    if (!confetti.length) return;
    for (var i = confetti.length - 1; i >= 0; i--) {
      var p = confetti[i]; p.life += dt; p.vy += 900 * dt; p.vx *= (1 - 1.2 * dt); p.vy = Math.min(p.vy, 380);
      p.x += p.vx * dt + Math.sin(p.life * 6 + i) * 30 * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      if (p.y > 1150 || p.life > 9) confetti.splice(i, 1);
    }
    drawConfetti();
  }
  function drawConfetti() {
    var cx = $('confetti').getContext('2d'); cx.clearRect(0, 0, 1920, 1080);
    confetti.forEach(function (p) { cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 1.7))); cx.restore(); });
  }

  // ---------------- wheel ----------------
  var WC = [['#B31B1B', '#fff'], ['#F4EAD2', '#111'], ['#111111', '#E8C766'], ['#C9A227', '#111']];
  function wheelNames(a) {
    if (a.tied) return gateNames(a);
    var extra = a.nominees.filter(function (n) { return a.field.indexOf(n) < 0; });
    return a.field.concat(extra).slice(0, 12).sort();
  }
  function setupWheel() {
    var a = award(); if (!a) return;
    wheel = { names: wheelNames(a), th: 0, w: 0, state: 'idle', target: null };
    drawWheel();
  }
  function drawWheel() {
    if (!wheel) return;
    var cv = $('wheel'), cx = cv.getContext('2d'), n = Math.max(1, wheel.names.length), R = 420, seg = TAU / n;
    cx.clearRect(0, 0, 840, 840); cx.save(); cx.translate(420, 420); cx.rotate(wheel.th);
    var pair = award() && award().pair;
    for (var i = 0; i < n; i++) {
      var c = WC[(n % 4 === 1 && i === n - 1) ? 1 : i % 4];
      cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, R, -Math.PI / 2 + i * seg, -Math.PI / 2 + (i + 1) * seg); cx.closePath();
      cx.fillStyle = c[0]; cx.fill(); cx.lineWidth = 3; cx.strokeStyle = '#C9A227'; cx.stroke();
      cx.save(); cx.rotate(-Math.PI / 2 + (i + 0.5) * seg); cx.fillStyle = c[1]; cx.textAlign = 'right'; cx.textBaseline = 'middle';
      var label = wheel.names[i] || '', fs = n > 8 ? 24 : 30;
      cx.font = '700 ' + fs + 'px Cinzel';
      while (cx.measureText(label).width > R - 90 && fs > 13) { fs--; cx.font = '700 ' + fs + 'px Cinzel'; }
      cx.fillText(label, R - 22, 0); cx.restore();
    }
    cx.restore();
  }
  function startSpin() {
    var a = award(); if (isLocked(a)) { lockShake(); return; }
    phase = 'spinning'; wheel.state = 'spin'; hint('Click or press Space to stop');
  }
  function stopSpin() {
    phase = 'stopping'; wheel.state = 'waiting'; hint('');
    var a = award(), params = { action: 'reveal', award: cur }; if (a.tied) params.mode = fieldMode;
    api(params).then(function (rv) {
      if (!rv || !rv.ok) { wheel.state = 'spin'; phase = 'spinning'; hudMsg((rv && rv.error) || 'Could not load the result.'); return; }
      lastWinner = { name: rv.leader, pair: !!rv.pair, award: rv.award };
      var idx = wheel.names.indexOf(rv.leader);
      if (idx < 0) { wheel.names.push(rv.leader); wheel.names.sort(); idx = wheel.names.indexOf(rv.leader); drawWheel(); }
      var seg = TAU / wheel.names.length;
      var want = -(idx + 0.5) * seg; // pointer at top sits over the leader's wedge centre
      var base = wheel.th + TAU * 2;
      var tgt = want + TAU * Math.ceil((base - want) / TAU);
      var d = tgt - wheel.th, Td = 3 * d / Math.max(wheel.w, 1);
      wheel.target = { th0: wheel.th, d: d, T: clamp(Td, 2.5, 6), t: 0, idx: idx };
      wheel.state = 'decel';
      window.__reveal.wheelTarget = { leader: rv.leader, idx: idx };
    }).catch(function () { wheel.state = 'spin'; phase = 'spinning'; hudMsg('Cannot reach the sheet.'); });
  }
  function stepWheel(dt) {
    if (!wheel || mode !== 'wheel') return;
    if (wheel.state === 'spin' || wheel.state === 'waiting') { wheel.w = Math.min(TAU * 2.2, wheel.w + TAU * 2.5 * dt); wheel.th += wheel.w * dt; drawWheel(); }
    else if (wheel.state === 'decel') {
      var g = wheel.target; g.t += dt; var u = Math.min(1, g.t / g.T);
      wheel.th = g.th0 + g.d * (1 - Math.pow(1 - u, 3)); drawWheel();
      if (u >= 1) {
        wheel.state = 'stopped'; wheel.w = 0;
        var seg = TAU / wheel.names.length, ang = ((-wheel.th) % TAU + TAU) % TAU, landed = Math.floor(ang / seg) % wheel.names.length;
        window.__reveal.wheelLanded = wheel.names[landed];
        setTimeout(function () { showWinner(null); }, 600);
        phase = 'wheeldone';
      }
    }
  }

  // ---------------- tie lock + live tie-break ----------------
  function applyLock() {
    var a = award(), locked = isLocked(a);
    $('tiebanner').classList.toggle('hidden', !(a && a.tied && !a.tieResolved));
    if (a && a.tied) $('tienames').textContent = a.tiedNames.join('  ·  ');
    $('btntie').classList.toggle('hidden', !(a && a.tied && !a.tieResolved));
    $('btnfield').classList.toggle('hidden', !(a && a.tied && a.tieResolved));
    $('btnfield').textContent = 'Field: ' + (fieldMode === 'all' ? 'top 6' : 'tied only');
    return locked;
  }
  function lockShake() {
    var b = $('tiebanner'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
    if (award() && award().empty) hint('No nominations for this award yet');
  }
  function tieOpen() {
    var a = award(); if (!a || !a.tied || a.tieResolved) return;
    hudMsg('Opening the vote…');
    api({ action: 'openRound', award: cur }).then(function (r) {
      if (!r || !r.ok) { hudMsg((r && r.error) || 'Could not open the vote.'); return; }
      hudMsg(''); showTiePanel(r.round, r.candidates);
    }).catch(function () { hudMsg('Cannot reach the sheet.'); });
  }
  function showTiePanel(round, cands) {
    tie = { round: round, cands: cands, timer: null, closed: false };
    $('tiepanel').classList.remove('hidden'); $('tiebanner').classList.add('hidden');
    var voteUrl = apiUrl({ action: 'votePage' }).toString();
    try { var q = qrcode(0, 'M'); q.addData(voteUrl); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true }); } catch (e) { $('qr').textContent = voteUrl; }
    var bars = $('bars'); bars.innerHTML = '';
    cands.forEach(function (c) {
      var b = el('div', 'bar', bars); b.dataset.name = c;
      var bn = el('div', 'bn', b); bn.textContent = c;
      var bt = el('div', 'bt', b); el('div', 'bf', bt); el('div', 'bp', bt).textContent = '0%';
    });
    $('tpstatus').textContent = 'Voting is open — scan the code and vote on your phone.';
    tieActions([['Close vote', tieClose]]);
    hint(''); pollTie(); tie.timer = setInterval(pollTie, 2000);
  }
  function tieActions(list) {
    var box = $('tpactions'); box.innerHTML = '';
    list.forEach(function (x, i) { var b = el('button', i ? 'alt' : '', box); b.textContent = x[0]; b.addEventListener('click', function (ev) { ev.stopPropagation(); x[1](); }); });
  }
  function renderBars(bars) {
    (bars || []).forEach(function (b) {
      var row = [].filter.call($('bars').children, function (r) { return r.dataset.name === b.name; })[0]; if (!row) return;
      row.querySelector('.bf').style.width = b.pct + '%'; row.querySelector('.bp').textContent = b.pct + '%';
    });
  }
  function pollTie() {
    if (!tie || tie.closed) return;
    var rid = tie.round;
    api({ action: 'results', round: rid }).then(function (r) { if (tie && tie.round === rid && r && r.ok) renderBars(r.bars); }).catch(function () {});
  }
  function tieClose() {
    if (!tie) return; clearInterval(tie.timer); tie.closed = true;
    $('tpstatus').textContent = 'Closing…';
    api({ action: 'closeRound', round: tie.round }).then(function (r) {
      if (!r || !r.ok) { $('tpstatus').textContent = (r && r.error) || 'Could not close.'; return; }
      renderBars(r.bars);
      if (r.resolved) {
        $('tpstatus').textContent = 'The tie is broken! The race is unlocked.';
        tieActions([['Go to the race', function () { hideTie(); refresh(); }]]);
      } else {
        $('tpstatus').textContent = 'Still tied: ' + r.stillTied.join(' & ') + '. Run another vote.';
        tieActions([['Re-vote', function () { hideTie(); loadAwards().then(function () { tieOpen(); }); }]]);
      }
    }).catch(function () { $('tpstatus').textContent = 'Cannot reach the sheet. Try again.'; tie.closed = false; tieActions([['Close vote', tieClose]]); });
  }
  function hideTie() { if (tie) clearInterval(tie.timer); tie = null; $('tiepanel').classList.add('hidden'); }

  // ---------------- award navigation + curtain ----------------
  function setTitle(a) {
    $('awardtitle').textContent = a.award; $('cctitle').textContent = 'The ' + a.award + ' Award';
    var fs = 58; $('awardtitle').style.fontSize = fs + 'px';
    var g = 0; while ($('awardtitle').scrollWidth > 1150 && g++ < 30) { fs -= 3; $('awardtitle').style.fontSize = fs + 'px'; }
    $('emblem').src = 'assets/emblems/award' + (cur + 1) + '.webp';
  }
  function resetField() {
    var a = award(); if (!a) return;
    race = null; resetCam();
    buildLanes(gateNames(a), a.pair);
    setupWheel();
    applyLock();
  }
  function goto(i, first) {
    if (!awards.length) return;
    if (phase === 'racing' || phase === 'racewait' || phase === 'stopping') return;
    i = (i + awards.length) % awards.length;
    var swap = function () {
      cur = i; $('awardsel').value = i; hideTie(); fieldMode = 'tied';
      $('winner').classList.add('hidden'); confetti.length = 0; drawConfetti();
      var a = award(); setTitle(a); resetField();
      if (a.tied && !a.tieResolved && a.openRound) showTiePanel(a.openRound, a.tiedNames);
      phase = 'closed'; hint('');
      if (!first) openCurtain();
    };
    if ($('curtain').classList.contains('open')) closeCurtain(swap); else swap();
  }
  function openCurtain() {
    phase = 'opening'; $('curtain').classList.add('open'); $('curtain').classList.remove('closed');
    setTimeout(function () {
      if (isLocked()) { phase = 'locked'; hint(award().empty ? 'No nominations for this award yet' : 'Tie! Host: press T or use “Open live tie-break vote”'); }
      else { phase = 'ready'; hint(mode === 'race' ? 'Click or press Space to start the race' : 'Click or press Space to spin'); }
    }, MANUAL ? 50 : 2300);
  }
  function closeCurtain(cb) {
    phase = 'closing'; $('curtain').classList.remove('open'); $('curtain').classList.add('closed');
    setTimeout(function () { cb && cb(); }, MANUAL ? 50 : 2200);
  }
  function refresh() {
    if (phase === 'racing' || phase === 'racewait' || phase === 'stopping') return;
    hudMsg('Refreshing…');
    loadAwards().then(function () {
      hudMsg('Updated from the sheet');
      var a = award(); setTitle(a); resetField();
      if ($('curtain').classList.contains('open')) {
        phase = isLocked() ? 'locked' : 'ready';
        hint(isLocked() ? 'Tie! Host: press T or use “Open live tie-break vote”' : (mode === 'race' ? 'Click or press Space to start the race' : 'Click or press Space to spin'));
      }
    }).catch(function () { hudMsg('Cannot reach the sheet.'); });
  }
  function setMode(m) {
    if (phase === 'racing' || phase === 'racewait' || phase === 'spinning' || phase === 'stopping') return;
    mode = m;
    $('btnrace').classList.toggle('on', m === 'race'); $('btnwheel').classList.toggle('on', m === 'wheel');
    $('wheelwrap').classList.toggle('hidden', m !== 'wheel');
    ['ponies', 'tags'].forEach(function (id) { $(id).style.visibility = m === 'race' ? 'visible' : 'hidden'; });
    $('track').style.visibility = m === 'race' ? 'visible' : 'hidden';
    if (phase === 'winner' || phase === 'wheeldone') { $('winner').classList.add('hidden'); confetti.length = 0; drawConfetti(); phase = 'ready'; }
    resetField();
    if (phase === 'ready') hint(m === 'race' ? 'Click or press Space to start the race' : 'Click or press Space to spin');
  }

  // ---------------- input ----------------
  function primary() {
    if (phase === 'pin') return;
    if (tie && !$('tiepanel').classList.contains('hidden')) return;
    switch (phase) {
      case 'closed': resetField(); openCurtain(); break;
      case 'ready': mode === 'race' ? startRace() : startSpin(); break;
      case 'locked': lockShake(); break;
      case 'spinning': stopSpin(); break;
      case 'winner': case 'wheeldone': if (phase === 'winner') dismissWinner(); break;
    }
  }
  $('stage').addEventListener('click', function (ev) {
    if (ev.target.closest('#hud,#pin,#tiepanel')) return;
    primary();
  });
  addEventListener('keydown', function (ev) {
    if (phase === 'pin') { if (/^\d$/.test(ev.key)) pinKey(ev.key); else if (ev.key === 'Backspace') pinKey('del'); return; }
    if (ev.target && ev.target.tagName === 'SELECT') return;
    var k = ev.key;
    if (k === ' ' || k === 'Enter') { ev.preventDefault(); primary(); }
    else if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown') { ev.preventDefault(); goto(cur + 1); }
    else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') { ev.preventDefault(); goto(cur - 1); }
    else if (k === 'm' || k === 'M') setMode(mode === 'race' ? 'wheel' : 'race');
    else if (k === 't' || k === 'T') tieOpen();
    else if (k === 'r' || k === 'R') refresh();
    else if (k === 'h' || k === 'H') $('hud').classList.toggle('show');
    else if (k === 'f' || k === 'F') toggleFull();
    else if (k === 'Escape') { if (tie && tie.closed) hideTie(); }
  });
  function toggleFull() { if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(function () {}); else document.exitFullscreen(); }
  $('hud').addEventListener('click', function (ev) {
    ev.stopPropagation();
    var b = ev.target.closest('button'); if (!b) return;
    var a = b.dataset.a;
    if (a === 'prev') goto(cur - 1); else if (a === 'next') goto(cur + 1);
    else if (a === 'mode-race') setMode('race'); else if (a === 'mode-wheel') setMode('wheel');
    else if (a === 'tiebreak') tieOpen(); else if (a === 'refresh') refresh(); else if (a === 'full') toggleFull();
    else if (a === 'field') { if (phase === 'racing' || phase === 'racewait') return; fieldMode = fieldMode === 'all' ? 'tied' : 'all'; resetField(); }
  });
  $('awardsel').addEventListener('change', function () { goto(Number(this.value)); this.blur(); });
  function showHud() { $('hud').classList.add('show'); clearTimeout(hudTimer); hudTimer = setTimeout(function () { $('hud').classList.remove('show'); }, 3500); }
  addEventListener('mousemove', function () { if (phase !== 'pin') showHud(); });

  // ---------------- main loop ----------------
  function step(dt) {
    gTime += dt;
    lanes.forEach(function (l) { animPony(l, dt); });
    stepRace(dt); stepWheel(dt); stepCam(dt); stepConfetti(dt);
    if (flash > 0) { flash = Math.max(0, flash - dt * 2.2); $('photo').style.opacity = (flash * 0.85).toFixed(3); }
  }
  var last = null;
  function frame(ts) { if (last === null) last = ts; var dt = Math.min(0.05, (ts - last) / 1000); last = ts; step(dt); requestAnimationFrame(frame); }
  if (!MANUAL) requestAnimationFrame(frame);

  // test/automation hooks (no secrets, no counts)
  window.__reveal = {
    tick: function (ms) { var n = Math.max(1, Math.round(ms / (1000 / 60))); for (var i = 0; i < n; i++) step(1 / 60); },
    state: function () {
      return { phase: phase, mode: mode, cur: cur, field: fieldMode, start: START_X, finish: FINISH_X,
        lanes: lanes.map(function (l) { return { name: l.name, x: l.x, variant: l.variant }; }), winnerShown: window.__reveal.winnerShown || null,
        winnerLane: race ? race.plans.map(function (p) { return p.isW; }).indexOf(true) : null };
    },
    shuffleInPlace: shuffleInPlace,
    lastPlan: null, winnerShown: null, wheelTarget: null, wheelLanded: null,
  };
})();
