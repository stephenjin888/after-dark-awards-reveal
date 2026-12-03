import { secrets } from "base44:runtime";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const CACHE_MS = 20_000;
const FAILURE_WINDOW_MS = 60_000;
const MAX_FAILURES = 10;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export function getConfig() {
  return {
    feedUrl: String(secrets.get("REVEAL_FEED_URL") || "").trim(),
    feedToken: String(secrets.get("REVEAL_FEED_TOKEN") || "").trim(),
    hostPin: String(secrets.get("HOST_PIN") || "").trim(),
  };
}

export function secretStatus() {
  const { feedUrl, feedToken, hostPin } = getConfig();
  return { feedUrl: Boolean(feedUrl), feedToken: Boolean(feedToken), hostPin: Boolean(hostPin) };
}

/* ---------------- constant-time compare ---------------- */

export function safeEqual(a, b) {
  const left = encoder.encode(String(a ?? ""));
  const right = encoder.encode(String(b ?? ""));
  let diff = left.length ^ right.length;
  const len = Math.max(left.length, right.length);
  for (let i = 0; i < len; i += 1) {
    diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return diff === 0;
}

/* ---------------- signed host session ---------------- */

function toB64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64Url(value) {
  const base = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base + "=".repeat((4 - (base.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function signingKey(hostPin) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(`after-dark-reveal-session:${hostPin}`),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
}

export async function issueSession(hostPin) {
  const payload = toB64Url(encoder.encode(JSON.stringify({ exp: Date.now() + SESSION_TTL_MS })));
  const signature = new Uint8Array(
    await crypto.subtle.sign("HMAC", await signingKey(hostPin), encoder.encode(payload))
  );
  return `${payload}.${toB64Url(signature)}`;
}

export async function verifySession(token, hostPin) {
  if (!token || typeof token !== "string" || !hostPin) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;
  try {
    const expected = toB64Url(
      new Uint8Array(await crypto.subtle.sign("HMAC", await signingKey(hostPin), encoder.encode(payload)))
    );
    if (!safeEqual(signature, expected)) return false;
    const { exp } = JSON.parse(decoder.decode(fromB64Url(payload)));
    return typeof exp === "number" && exp > Date.now();
  } catch {
    return false;
  }
}

/* ---------------- wrong-PIN throttle ---------------- */

let failures = [];

export function isRateLimited() {
  const now = Date.now();
  failures = failures.filter((at) => now - at < FAILURE_WINDOW_MS);
  return failures.length >= MAX_FAILURES;
}

export function noteFailure() {
  failures.push(Date.now());
}

/* ---------------- sheet feed ---------------- */

let cache = { at: 0, awards: null };

function clean(value, max) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

export async function loadAwards({ force = false } = {}) {
  if (!force && cache.awards && Date.now() - cache.at < CACHE_MS) return cache.awards;

  const { feedUrl, feedToken } = getConfig();
  if (!feedUrl || !feedToken) throw new Error("feed_not_configured");

  const joiner = feedUrl.includes("?") ? "&" : "?";
  const target = `${feedUrl}${joiner}token=${encodeURIComponent(feedToken)}`;

  const response = await fetch(target, {
    redirect: "follow",
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(12_000),
  });

  if (!response.ok) throw new Error(`feed_http_${response.status}`);

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("feed_bad_payload");
  }

  if (!payload || payload.ok !== true || !Array.isArray(payload.awards)) {
    throw new Error("feed_bad_payload");
  }

  const awards = payload.awards
    .slice(0, 24)
    .map((entry) => {
      const nominees = (Array.isArray(entry?.nominees) ? entry.nominees : [])
        .map((name) => clean(name, 120))
        .filter(Boolean);
      const topTied = (Array.isArray(entry?.topTied) ? entry.topTied : [])
        .map((name) => clean(name, 120))
        .filter(Boolean);
      return {
        award: clean(entry?.award, 160),
        nominees,
        topTied,
        pair: Boolean(entry?.pair),
        leader: clean(entry?.leader, 120),
      };
    })
    .filter((entry) => entry.award);

  cache = { at: Date.now(), awards };
  return awards;
}

/**
 * What the browser is allowed to see. The leader (and the sheet's winner) never
 * leave the server until the host clicks stop, so they are stripped here.
 */
export function publicAward(entry) {
  return {
    award: entry.award,
    nominees: entry.nominees,
    topTied: entry.topTied,
    pair: entry.pair,
  };
}