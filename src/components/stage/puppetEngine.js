// Puppet theater engine — port of puppet/preview/template.html (Scene, easing, evalTrack, curtain/idle/celebrate
// state machine). Pure pose math (makeNodes / computePoses / PuppetState) is DOM-free so node tests can run it;
// Scene + createPuppet add the DOM and the window.puppet-compatible API.
import { rewriteLayerFile } from './rigPaths.js';

export var BLEND_SEC = 0.35;      // idle <-> celebrate crossfade
export var OPEN_SCALE_X = 0.15;   // curtain panels' static open pose

// ---------- easing / tracks ----------
export var E = {
  linear: function (u) { return u; },
  cos: function (u) { return (1 - Math.cos(Math.PI * u)) / 2; },
  outCubic: function (u) { return 1 - Math.pow(1 - u, 3); },
  inOutCubic: function (u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; },
  outBack: function (u) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); },
  inCubic: function (u) { return u * u * u; },
};
export function cr(p0, p1, p2, p3, t) { return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t); }
export function evalTrack(tr, u, loop) {
  var k = tr.keys, n = k.length; if (u <= k[0][0]) return k[0][1]; if (u >= k[n - 1][0]) return k[n - 1][1];
  var i = 0; while (i < n - 2 && u > k[i + 1][0]) i++;
  var t0 = k[i][0], t1 = k[i + 1][0], s = (u - t0) / (t1 - t0), v1 = k[i][1], v2 = k[i + 1][1];
  var ease = tr.ease || 'cos';
  if (ease === 'cr') {
    var cyc = loop && Math.abs(k[0][1] - k[n - 1][1]) < 1e-6, m = cyc ? n - 1 : n;
    var g = function (j) { return cyc ? k[((j % m) + m) % m][1] : k[Math.max(0, Math.min(n - 1, j))][1]; };
    return cr(g(i - 1), v1, v2, g(i + 2), s);
  }
  var seg = (k[i][2]) || ease; var f = E[seg] || E.cos; return v1 + (v2 - v1) * (seg === 'cr' ? s : f(s));
}

// ---------- pure pose math ----------
// Node record per layer, keyed 'a:<id>' (award) or 'c:<id>' (curtain) exactly like the template.
export function makeNode(L, award) {
  return { key: (award ? 'a:' : 'c:') + L.id, L: L, award: award, flip: L.flipX ? -1 : 1, rot0: L.rot || 0, sc0: L.scale || 1, op0: L.opacity == null ? 1 : L.opacity };
}
export function makeNodes(layers, award) { var o = {}; layers.forEach(function (L) { var n = makeNode(L, award); o[n.key] = n; }); return o; }

// anims: [{def, time, weight, curtain}] -> accumulated offsets per node key
export function accumulate(anims) {
  var acc = {};
  anims.forEach(function (a) {
    var key = a.curtain ? 'c:' : 'a:';
    var D = a.def; var u = D.loop ? ((a.time / D.duration) % 1) : Math.min(1, a.time / D.duration);
    for (var id in D.tracks) {
      var T = D.tracks[id]; var o = acc[key + id] || (acc[key + id] = { rot: 0, tx: 0, ty: 0, sx: 1, sy: 1, op: 1 }); var w = a.weight;
      for (var p in T) {
        var v = evalTrack(T[p], u, D.loop);
        if (p === 'rot') o.rot += v * w; else if (p === 'tx') o.tx += v * w; else if (p === 'ty') o.ty += v * w;
        else if (p === 'sx') o.sx *= 1 + (v - 1) * w; else if (p === 'sy') o.sy *= 1 + (v - 1) * w; else if (p === 'op') o.op *= 1 + (v - 1) * w;
      }
    }
  });
  return acc;
}
// Final pose of every node: { key: {tx, ty, rot, sx, sy, op} }
export function computePoses(nodes, anims, curtainPose, curtainAnimating) {
  var acc = accumulate(anims), out = {};
  for (var k in nodes) {
    var n = nodes[k]; var o = acc[k] || { rot: 0, tx: 0, ty: 0, sx: 1, sy: 1, op: 1 };
    var sx = n.sc0 * n.flip * o.sx, sy = n.sc0 * o.sy;
    if (n.L.role === 'curtain' && !curtainAnimating) sx *= (curtainPose == null ? 1 : curtainPose);
    out[k] = { tx: o.tx, ty: o.ty, rot: n.rot0 + o.rot, sx: sx, sy: sy, op: n.op0 * o.op };
  }
  return out;
}

// ---------- state machine (clock, curtain, idle/celebrate blend) ----------
export function PuppetState(curtainRig, awardRigs) {
  this.CURT = curtainRig; this.RIGS = awardRigs;
  this.cur = 1; this.mode = 'idle'; this.celeBlend = 0;
  this.curtainState = 'closed'; this.curtainPose = 1; this.curtainAnimating = false;
  this.tAnim = { idle: 0, celebrate: 0, sway: 0 }; this.curtainAnim = null; this.resolveCurtain = null;
  this.nodes = makeNodes(curtainRig.layers, false);
}
PuppetState.prototype.load = function (n) {
  var self = this;
  Object.keys(this.nodes).forEach(function (k) { if (self.nodes[k].award) delete self.nodes[k]; });
  Object.assign(this.nodes, makeNodes(this.RIGS[n].layers, true));
  this.cur = n; this.mode = 'idle'; this.celeBlend = 0; this.tAnim.idle = 0;
};
PuppetState.prototype.setStatic = function (state) {
  // 'closed' | 'open' | 'celebrate' (query ?state=)
  this.curtainPose = state === 'open' || state === 'celebrate' ? OPEN_SCALE_X : 1;
  this.curtainState = state === 'open' || state === 'celebrate' ? 'open' : 'closed';
  if (state === 'celebrate') this.mode = 'celebrate';
};
PuppetState.prototype.anims = function () {
  var rig = this.RIGS[this.cur], list = [];
  var wi = 1 - this.celeBlend, wc = this.celeBlend;
  if (wi > 0.001) list.push({ def: rig.animations.idle, time: this.tAnim.idle, weight: wi, curtain: false });
  if (wc > 0.001) list.push({ def: rig.animations.celebrate, time: this.tAnim.celebrate, weight: wc, curtain: false });
  // curtain: open/close transition, otherwise sway (full when closed, 0.4 when open)
  if (this.curtainAnim) { list.push({ def: this.CURT.animations[this.curtainAnim.name], time: this.curtainAnim.t, weight: 1, curtain: true }); this.curtainAnimating = true; }
  else { this.curtainAnimating = false; list.push({ def: this.CURT.animations.sway, time: this.tAnim.sway || 0, weight: this.curtainState === 'closed' ? 1 : 0.4, curtain: true }); }
  return list;
};
PuppetState.prototype.frame = function (dt) {
  var t = this.tAnim;
  t.idle += dt; t.sway = (t.sway || 0) + dt;
  if (this.mode === 'celebrate') { t.celebrate += dt; this.celeBlend = Math.min(1, this.celeBlend + dt / BLEND_SEC); }
  else { this.celeBlend = Math.max(0, this.celeBlend - dt / BLEND_SEC); if (this.celeBlend > 0) t.celebrate += dt; else t.celebrate = 0; }
  if (this.curtainAnim) {
    this.curtainAnim.t += dt; var D = this.CURT.animations[this.curtainAnim.name];
    if (this.curtainAnim.t >= D.duration) {
      var nm = this.curtainAnim.name; this.curtainAnim = null;
      this.curtainPose = nm === 'open' ? OPEN_SCALE_X : 1; this.curtainState = nm === 'open' ? 'open' : 'closed';
      var r = this.resolveCurtain; this.resolveCurtain = null; if (r) r();
    }
  }
};
PuppetState.prototype.playCurtain = function (name) {
  var self = this;
  return new Promise(function (res) { self.curtainAnim = { name: name, t: 0 }; self.resolveCurtain = res; });
};
PuppetState.prototype.poses = function () { var a = this.anims(); return computePoses(this.nodes, a, this.curtainPose, this.curtainAnimating); };

// ---------- DOM scene ----------
export function Scene(stageEl) { this.stage = stageEl; this.els = {}; }
Scene.prototype.addLayers = function (list, award, assetBase) {
  var doc = this.stage.ownerDocument, byId = {}, self = this;
  list.forEach(function (L) {
    var el = doc.createElement('div'); el.className = 'node'; el.style.width = L.size[0] + 'px'; el.style.height = L.size[1] + 'px';
    var img = doc.createElement('img'); img.src = String(assetBase || '') + rewriteLayerFile(L.file); img.alt = ''; img.draggable = false; el.appendChild(img);
    if (L.blend) img.style.mixBlendMode = L.blend;
    el.style.transformOrigin = L.pivot[0] + 'px ' + L.pivot[1] + 'px';
    el.style.left = (L.pos[0] - L.pivot[0]) + 'px'; el.style.top = (L.pos[1] - L.pivot[1]) + 'px';
    el.style.zIndex = L.parent ? (L.behind ? (L.z < 0 ? L.z : -1) : (L.z || 1)) : L.z;
    var key = (award ? 'a:' : 'c:') + L.id;
    self.els[key] = { el: el, op: undefined }; byId[L.id] = el;
  });
  list.forEach(function (L) { (L.parent && byId[L.parent] ? byId[L.parent] : self.stage).appendChild(byId[L.id]); });
};
Scene.prototype.clearAward = function () {
  var self = this;
  Object.keys(this.els).forEach(function (k) { if (k.indexOf('a:') === 0) { self.els[k].el.remove(); delete self.els[k]; } });
};
Scene.prototype.clearAll = function () {
  var self = this;
  Object.keys(this.els).forEach(function (k) { self.els[k].el.remove(); delete self.els[k]; });
};
Scene.prototype.apply = function (poses) {
  for (var k in poses) {
    var e = this.els[k]; if (!e) continue; var p = poses[k];
    e.el.style.transform = 'translate(' + p.tx + 'px,' + p.ty + 'px) rotate(' + p.rot + 'deg) scale(' + p.sx + ',' + p.sy + ')';
    if (p.op !== e.op) { e.el.style.opacity = Math.max(0, Math.min(1, p.op)); e.op = p.op; }
  }
};

// ---------- controller: same API as the template's window.puppet ----------
// opts: { stageEl, titleEl, curtainRig, awardRigs, assetBase, manual, start: n, state: 'closed'|'open'|'celebrate' }
export function createPuppet(opts) {
  var S = new PuppetState(opts.curtainRig, opts.awardRigs), RIGS = opts.awardRigs, MANUAL = !!opts.manual;
  var sc = new Scene(opts.stageEl), titleEl = opts.titleEl;
  var autoplay = false, busy = false, raf = null, last = null, dead = false, timers = [];
  var keys = Object.keys(RIGS).map(Number).sort(function (a, b) { return a - b; });
  function title(text, vis) { if (!titleEl) return; if (text != null) titleEl.textContent = text; if (vis != null) titleEl.style.opacity = vis ? 1 : 0; }
  function render() { sc.apply(S.poses()); }
  function frame(dt) { S.frame(dt); render(); }
  var sleep = function (ms) { return new Promise(function (r) { timers.push(setTimeout(r, MANUAL ? 0 : ms)); }); };

  var api = {
    get award() { return S.cur; }, get curtain() { return S.curtainState; }, get mode() { return S.mode; },
    get celebrateBlend() { return S.celeBlend; }, get busy() { return busy; }, get autoplaying() { return autoplay; },
    slugs: Object.fromEntries(keys.map(function (k) { return [k, RIGS[k].slug]; })),
    load: function (n) { S.load(n); sc.clearAward(); sc.addLayers(RIGS[n].layers, true, opts.assetBase); title(RIGS[n].title); render(); },
    open: async function () { if (S.curtainState === 'open' && !S.curtainAnim) return; title(null, false); await S.playCurtain('open'); title(null, true); },
    close: async function () { if (S.curtainState === 'closed' && !S.curtainAnim) return; S.mode = 'idle'; title(null, false); await S.playCurtain('close'); },
    celebrate: function (on) { S.mode = (on === undefined || on) ? 'celebrate' : 'idle'; },
    show: async function (n) { if (busy || !RIGS[n]) return; busy = true; await api.close(); api.load(n); await sleep(MANUAL ? 0 : 350); await api.open(); busy = false; },
    next: async function (d) { d = d == null ? 1 : d; var i = (keys.indexOf(S.cur) + d + keys.length) % keys.length; return api.show(keys[i]); },
    advance: function (sec, step) { step = step || 1 / 30; var t = 0; while (t < sec - 1e-9) { var d = Math.min(step, sec - t); frame(d); t += d; } },
    autoplay: async function () {
      autoplay = true;
      while (autoplay && !dead) {
        await api.show(S.cur); await sleep(2500); api.celebrate(true); await sleep(3500); api.celebrate(false); await sleep(800); await api.close(); await sleep(500);
        S.cur = keys[(keys.indexOf(S.cur) + 1) % keys.length];
      }
    },
    stop: function () { autoplay = false; },
    errors: [],
  };

  sc.addLayers(opts.curtainRig.layers, false, opts.assetBase);
  api.load(RIGS[opts.start] ? opts.start : keys[0]);
  S.setStatic(opts.state || 'closed');
  if (S.curtainState === 'open') title(null, true); else title(null, false);
  render();
  function loop(now) { if (dead) return; if (last === null) last = now; var dt = Math.min(0.1, (now - last) / 1000); last = now; frame(dt); raf = requestAnimationFrame(loop); }
  if (!MANUAL) raf = requestAnimationFrame(loop); else frame(0);

  return {
    api: api, state: S,
    destroy: function () { dead = true; autoplay = false; if (raf) cancelAnimationFrame(raf); timers.forEach(clearTimeout); sc.clearAll(); },
  };
}
