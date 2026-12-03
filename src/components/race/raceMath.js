// Pure race / wheel math, ported 1:1 from host/app.js. No DOM, no randomness, no counts — only `share` (0..1).
export var VARIANTS = ['white', 'red', 'gold', 'black', 'red', 'white'];
export var START_X = 400, FINISH_X = 1600, WIN_X = 1785, MIN_SEP = 8, GAP_CAP = 120;
export var TRACK_TOP = 560, TRACK_BOT = 1012;
export var NOSE = 773, HOOF = 645, POLE_X = 270;
export var RACE_T = 11.0;
export var TAU = Math.PI * 2;

export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function uniq(arr) { var s = {}; return arr.filter(function (x) { if (s[x]) return false; s[x] = 1; return true; }); }
export function sameSet(a, b) { return a.length === b.length && a.slice().sort().join('\u0001') === b.slice().sort().join('\u0001'); }
export function isLocked(a) { return !!(a && ((a.tied && !a.tieResolved) || a.empty)); }

// Names on the gate before the result is known. Server lists are A–Z; never re-sorted by share here.
export function gateNames(a, fieldMode) {
  if (a.tied) return fieldMode === 'all' && a.tieResolved ? uniq(a.field.concat(a.tiedNames)).sort() : a.tiedNames.slice().sort();
  return a.field.slice();
}
export function wheelNames(a, fieldMode) {
  if (a.tied) return gateNames(a, fieldMode);
  var extra = a.nominees.filter(function (n) { return a.field.indexOf(n) < 0; });
  return a.field.concat(extra).slice(0, 12).sort();
}

export function laneGeom(n) {
  var lh = Math.min(112, (TRACK_BOT - TRACK_TOP) / Math.max(n, 1));
  var top = TRACK_BOT - lh * n;
  var s = clamp(0.30 + (6 - n) * 0.018, 0.28, 0.37);
  return { lh: lh, top: top, s: s };
}

// ---------------- FINISH FORMULA — do not "simplify" ----------------
// Final nose x for the whole field: { name: x }. The winner's nose ends at WIN_X (1785, past the line at 1600).
// Every other pony stops just short of the line. Non-winners are sorted (on a COPY) by share desc; equal shares
// go A–Z by name, which only decides position. Place i (0 = 2nd overall) gets a gap from the line:
//   2nd: 12 + (1-share)*13          -> 12–25 px
//   3rd: 30 + (1-share)*15          -> 30–45 px
//   4th+: min(120, 60 + (i-2)*15 + (1-share)*20)
// Each gap is at least MIN_SEP (8 px) larger than the previous one; x = 1600 - gap. No non-winner reaches the line.
export function finalX(runners, leader) {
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

// Deterministic per-lane motion table (wobble + winner surge in the last 10%). laneNames = names in lane order.
export function planRace(rv, laneNames) {
  var byName = {}; rv.runners.forEach(function (r) { byName[r.name] = r.share; });
  var FX = finalX(rv.runners, rv.leader);
  var K = 1200, x0 = START_X - 6;
  return laneNames.map(function (name, i) {
    var isW = name === rv.leader, F = FX[name] !== undefined ? FX[name] : FINISH_X - GAP_CAP;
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
    return { tab: tab, F: F, isW: isW, share: byName[name] };
  });
}
export function sample(tab, u) { var K = tab.length - 1, f = clamp(u, 0, 1) * K, i = Math.floor(f); return i >= K ? tab[K] : lerp(tab[i], tab[i + 1], f - i); }

// ---------------- wheel (same target-angle math as app.js stopSpin / stepWheel) ----------------
// Pointer at top sits over the leader's wedge centre after the decel.
export function wheelTarget(th, w, idx, n) {
  var seg = TAU / n;
  var want = -(idx + 0.5) * seg;
  var base = th + TAU * 2;
  var tgt = want + TAU * Math.ceil((base - want) / TAU);
  var d = tgt - th, Td = 3 * d / Math.max(w, 1);
  return { th0: th, d: d, T: clamp(Td, 2.5, 6), t: 0, idx: idx };
}
export function wheelLandedIndex(th, n) {
  var seg = TAU / n, ang = ((-th) % TAU + TAU) % TAU;
  return Math.floor(ang / seg) % n;
}
