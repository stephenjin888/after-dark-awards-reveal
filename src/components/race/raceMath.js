import { randInt, randUnit, shuffleInPlace } from './random.js';

// Pure race / wheel math. No DOM, no counts — only `share` (0..1) for finish gaps.
// Pace is drawn fresh each race with crypto.getRandomValues (via random.js). Finish
// positions stay deterministic: the feed winner ends at WIN_X, everyone else short of FINISH_X.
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


// Winner pacing archetypes. A session should not draw the same one twice in a row.
export var ARCHETYPES = ['wire', 'closer', 'surge', 'duel'];

function pickArchetype(last, fill, n) {
  if (n < 2) return 'wire';
  var opts = last ? ARCHETYPES.filter(function (a) { return a !== last; }) : ARCHETYPES.slice();
  return opts[randInt(opts.length, fill)];
}

function makeTimes(fill) {
  // Jittered bands so checkpoint timings differ every race. Total span is still u=0..1 (RACE_T).
  var bands = [[0.14, 0.22], [0.30, 0.40], [0.46, 0.56], [0.62, 0.72], [0.78, 0.86], [0.90, 0.94]];
  var us = [0];
  bands.forEach(function (b) { us.push(b[0] + (b[1] - b[0]) * randUnit(fill)); });
  us.push(1);
  return us;
}

function decoyLeaderSeq(decoys, len, fill) {
  var seq = [], cur, i;
  if (!decoys.length || len <= 0) return seq;
  cur = decoys[randInt(decoys.length, fill)];
  seq.push(cur);
  var changes = 0, want = Math.min(Math.max(1, len - 1), 1 + randInt(3, fill));
  for (i = 1; i < len; i++) {
    var remain = len - i;
    var should = changes < want && (remain <= want - changes || randUnit(fill) < 0.5);
    if (should && decoys.length > 1) {
      var nxt = cur;
      var guard = 0;
      while (nxt === cur && guard++ < 8) nxt = decoys[randInt(decoys.length, fill)];
      cur = nxt; changes++;
    }
    seq.push(cur);
  }
  return seq;
}

function swapNeighbors(arr, fill) {
  if (arr.length < 2) return arr;
  var i = randInt(arr.length - 1, fill), t = arr[i];
  arr[i] = arr[i + 1]; arr[i + 1] = t;
  return arr;
}

// Build front-to-back name orders at each checkpoint for the chosen archetype.
function makeOrders(names, winner, arch, nCp, fill) {
  var n = names.length, i;
  var decoys = names.filter(function (nm) { return nm !== winner; });
  var rival = decoys.length ? decoys[randInt(decoys.length, fill)] : winner;
  var orders = new Array(nCp);
  orders[0] = names.slice();
  shuffleInPlace(orders[0], fill);
  if (n < 2) {
    for (i = 0; i < nCp; i++) orders[i] = names.slice();
    return orders;
  }

  var leaders = new Array(nCp);
  leaders[nCp - 1] = winner;

  if (arch === 'wire') {
    var takeAt = 1 + randInt(2, fill); // cp 1 or 2
    var stealAt = (nCp > 6 && randUnit(fill) < 0.55) ? (3 + randInt(2, fill)) : -1;
    var early = decoyLeaderSeq(decoys, takeAt, fill);
    for (i = 1; i < nCp - 1; i++) {
      if (i < takeAt) leaders[i] = early[i] || early[0] || decoys[0];
      else if (i === stealAt) leaders[i] = decoys[randInt(decoys.length, fill)];
      else leaders[i] = winner;
    }
  } else if (arch === 'closer') {
    var takeAtC = Math.min(nCp - 2, Math.max(4, 4 + randInt(2, fill))); // cp 4 or 5, u≈0.62–0.86
    var earlyC = decoyLeaderSeq(decoys, takeAtC, fill);
    for (i = 1; i < nCp - 1; i++) leaders[i] = i < takeAtC ? (earlyC[i] || decoys[0]) : winner;
  } else if (arch === 'surge') {
    var takeAtS = nCp - 2; // last interior, u≈0.90–0.94
    var earlyS = decoyLeaderSeq(decoys, takeAtS, fill);
    for (i = 1; i < nCp - 1; i++) leaders[i] = i < takeAtS ? (earlyS[i] || decoys[0]) : winner;
  } else {
    // duel: trade the lead with one rival, always finish on the winner
    var cur = randUnit(fill) < 0.5 ? winner : rival;
    var flips = 0, want = 2 + randInt(3, fill);
    for (i = 1; i < nCp - 1; i++) {
      var remain = (nCp - 1) - i;
      if (cur !== winner && remain <= 1) cur = winner;
      else if (flips < want && remain > (cur === winner ? 0 : 1) && randUnit(fill) < (want - flips) / Math.max(remain, 1)) {
        cur = cur === winner ? rival : winner;
        flips++;
      }
      leaders[i] = cur;
    }
  }

  function winnerRank(i) {
    if (leaders[i] === winner) return 0;
    if (arch === 'surge') {
      if (i <= nCp - 4) return n - 1 - ((n > 2 && randUnit(fill) < 0.3) ? 1 : 0);
      if (i === nCp - 3) return Math.min(n - 1, 2 + randInt(Math.max(1, n - 2), fill));
      return 1;
    }
    if (arch === 'closer') {
      if (i <= 2) return Math.min(n - 1, 2 + randInt(Math.max(1, Math.min(3, Math.max(1, n - 2))), fill));
      return 1;
    }
    return 1; // wire steal or duel: just behind the current leader
  }

  function build(prev, i) {
    var lead = leaders[i], wr, rest;
    if (i === nCp - 1 || lead === winner) {
      rest = prev.filter(function (nm) { return nm !== winner; });
      if (randUnit(fill) < 0.45) swapNeighbors(rest, fill);
      return [winner].concat(rest);
    }
    rest = prev.filter(function (nm) { return nm !== winner && nm !== lead; });
    if (randUnit(fill) < 0.5 && rest.length >= 2) swapNeighbors(rest, fill);
    wr = clamp(winnerRank(i), 1, rest.length + 1);
    rest.splice(wr - 1, 0, winner);
    return [lead].concat(rest);
  }

  for (i = 1; i < nCp; i++) orders[i] = build(orders[i - 1], i);
  return orders;
}

function capX(name, winner, FX, u) {
  var F = FX[name] !== undefined ? FX[name] : FINISH_X - GAP_CAP;
  if (name === winner) {
    if (u < 0.88) return FINISH_X - 22;
    if (u < 1) return lerp(FINISH_X - 22, WIN_X - 30, (u - 0.88) / 0.12);
    return WIN_X;
  }
  if (u < 0.9) return Math.min(F, FINISH_X - 40);
  return Math.min(F, FINISH_X - 8);
}

function packFront(u) {
  var X0 = START_X - 6, aimU = 0.92, aimX = FINISH_X - 48;
  if (u <= 0) return X0;
  if (u >= 1) return aimX;
  if (u >= aimU) return lerp(aimX, FINISH_X - 28, (u - aimU) / (1 - aimU));
  var t = u / aimU;
  return X0 + (aimX - X0) * (0.6 * t + 0.4 * t * t);
}

function placeCheckpoints(names, winner, FX, us, orders, fill) {
  var X0 = START_X - 6, prev = {}, out = {}, i, r;
  names.forEach(function (nm) { prev[nm] = X0; out[nm] = new Array(us.length); out[nm][0] = X0; });

  for (i = 1; i < us.length; i++) {
    var u = us[i], order = orders[i], xs = {}, isLast = i === us.length - 1;
    if (isLast) {
      names.forEach(function (nm) {
        xs[nm] = FX[nm] !== undefined ? FX[nm] : FINISH_X - GAP_CAP;
        if (xs[nm] < prev[nm]) xs[nm] = prev[nm];
      });
    } else {
      var spacing = Math.max(MIN_SEP + 4, (22 + 48 * (1 - u)) * (0.75 + 0.5 * randUnit(fill)));
      var front = packFront(u);
      // Place from the back so lead changes only move the new leader forward (no one runs backward).
      for (r = order.length - 1; r >= 0; r--) {
        var nm = order[r], cap = capX(nm, winner, FX, u);
        var want;
        if (r === order.length - 1) want = front - spacing * r;
        else want = Math.max(front - spacing * r, xs[order[r + 1]] + spacing);
        want = Math.max(prev[nm], want);
        xs[nm] = Math.min(cap, want);
      }
      // If a cap blocked a pass, leave the packing as-is (monotone still holds).
    }
    names.forEach(function (nm) { out[nm][i] = xs[nm]; prev[nm] = xs[nm]; });
  }
  return out;
}

function interpolate(us, xs, K, F) {
  var tab = new Float32Array(K + 1), j = 0, k;
  for (k = 0; k <= K; k++) {
    var u = k / K;
    while (j + 1 < us.length - 1 && us[j + 1] < u) j++;
    var u0 = us[j], u1 = us[j + 1];
    var t = u1 === u0 ? 1 : (u - u0) / (u1 - u0);
    t = clamp(t, 0, 1);
    // Mix linear and smoothstep so checkpoints don't stall but motion stays smooth.
    var s = t * t * (3 - 2 * t);
    var x = xs[j] + (xs[j + 1] - xs[j]) * (0.4 * t + 0.6 * s);
    if (k > 0 && x < tab[k - 1]) x = tab[k - 1];
    tab[k] = x;
  }
  tab[K] = F;
  if (K > 0 && tab[K] < tab[K - 1]) {
    // Rare cap clash: ease the last 8% up to F without going backward earlier.
    var cut = Math.floor(K * 0.92), base = tab[cut];
    for (k = cut; k <= K; k++) {
      var tt = (k - cut) / (K - cut);
      var ss = tt * tt * (3 - 2 * tt);
      tab[k] = base + (F - base) * ss;
    }
    tab[K] = F;
  }
  return tab;
}

// Fresh random pace each call. opts: { fill, lastArchetype }. The array also has .archetype.
export function planRace(rv, laneNames, opts) {
  opts = opts || {};
  var fill = opts.fill;
  var byName = {}; rv.runners.forEach(function (r) { byName[r.name] = r.share; });
  var FX = finalX(rv.runners, rv.leader);
  var K = 1200, X0 = START_X - 6;
  var arch = pickArchetype(opts.lastArchetype, fill, laneNames.length);
  var us = makeTimes(fill);
  var orders = makeOrders(laneNames, rv.leader, arch, us.length, fill);
  var series = placeCheckpoints(laneNames, rv.leader, FX, us, orders, fill);
  var plans = laneNames.map(function (name) {
    var isW = name === rv.leader;
    var F = FX[name] !== undefined ? FX[name] : FINISH_X - GAP_CAP;
    var tab = interpolate(us, series[name] || [X0, F], K, F);
    // Hard invariants: others never reach the line; winner is first at the tape and ends at WIN_X.
    if (!isW) {
      var k;
      for (k = 0; k < tab.length; k++) if (tab[k] >= FINISH_X) tab[k] = Math.min(tab[k], F, FINISH_X - 8);
      if (tab[0] > X0) tab[0] = X0;
      tab[K] = F;
    } else {
      tab[K] = F;
    }
    return { tab: tab, F: F, isW: isW, share: byName[name], archetype: arch };
  });
  plans.archetype = arch;
  return plans;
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
