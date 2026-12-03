// Apps Script reveal API client (port of app.js apiUrl / jsonp / api). GET fetch first; JSONP fallback when
// fetch is blocked (CORS / redirects). The PIN lives only in this closure — never in browser storage, never in source.
// PIN-gated actions: auth, awards, reveal, openRound, closeRound, results. Public: votePage (QR target only).
// Responses carry `share` (0..1) and tie-break `pct` only; this client never asks for or stores counts.
export var PIN_ACTIONS = ['auth', 'awards', 'reveal', 'openRound', 'closeRound', 'results'];

export function isApiConfigured(base) { return /^https?:\/\//.test(String(base || '').trim()); }

export function createRevealApi(base) {
  var API = String(base || '').trim();
  var PIN = null, jsonpN = 0;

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

  return {
    ok: isApiConfigured(API),
    api: api,
    apiUrl: apiUrl,
    // Public vote page (Apps Script HtmlService) for the tie-break QR — no pin in this URL.
    votePageUrl: function () { return apiUrl({ action: 'votePage' }).toString(); },
    setPin: function (p) { PIN = p; },
    clearPin: function () { PIN = null; },
  };
}
