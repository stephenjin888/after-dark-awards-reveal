// Crypto-only randomness for lane / colour assignment (port of app.js randInt + shuffleInPlace).
// DO NOT replace with Math.random or `x % n` on a raw value: rejection sampling below removes modulo bias,
// and the audience must not be able to infer the winner from lane or pony colour.

// Default source: crypto.getRandomValues. Tests may inject a fake `fill(Uint32Array)`; production never does.
function cryptoFill(buf) { return globalThis.crypto.getRandomValues(buf); }

// Uniform int in [0, n) — rejection sampling, no modulo bias.
export function randInt(n, fill) {
  fill = fill || cryptoFill;
  if (n <= 1) return 0;
  var buf = new Uint32Array(1), lim = Math.floor(0x100000000 / n) * n;
  do { fill(buf); } while (buf[0] >= lim);
  return buf[0] % n;
}

// Uniform float in [0, 1).
export function randUnit(fill) {
  fill = fill || cryptoFill;
  var buf = new Uint32Array(1);
  fill(buf);
  return buf[0] / 4294967296;
}

// Fisher–Yates, in place, driven by randInt (never Math.random). Returns arr.
export function shuffleInPlace(arr, fill) {
  for (var i = arr.length - 1; i > 0; i--) { var j = randInt(i + 1, fill), t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
  return arr;
}
