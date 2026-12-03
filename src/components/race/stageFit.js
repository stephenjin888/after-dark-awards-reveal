// Shared 1920x1080 letterbox helper for RaceShow and PuppetTheater (same math as app.js fit()).
// Fonts come from the route head() links (Cinzel) and __root.jsx (Cinzel Decorative, Cormorant Garamond).
export function fitStage(stageEl) {
  var W = window.innerWidth, H = window.innerHeight, s = Math.min(W / 1920, H / 1080);
  stageEl.style.transform = 'translate(' + ((W - 1920 * s) / 2) + 'px,' + ((H - 1080 * s) / 2) + 'px) scale(' + s + ')';
  return s;
}
