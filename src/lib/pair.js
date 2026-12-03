/**
 * Pair awards name a duo in one string: "Alice Smith & Bob Jones".
 * Returns the two display lines, the second keeping its ampersand.
 */
export function splitPair(name) {
  const raw = String(name || "");
  const at = raw.indexOf("&");
  if (at <= 0) return null;
  const first = raw.slice(0, at).trim();
  const second = raw.slice(at).trim();
  if (!first || !second || second === "&") return null;
  return { first, second };
}