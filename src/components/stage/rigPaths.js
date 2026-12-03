// Rig layer path rewrite shared by PuppetTheater (runtime) and tools/compress_assets.py (same rules, mirrored in Python).
//   '../curtain/foo.png'          -> 'curtain/foo.webp'
//   'award1_passport_head.png'    -> 'awards/award1_passport_head.webp'
//   'award1_passport_backdrop.webp' -> 'awards/award1_passport_backdrop.webp'
// Already-rewritten paths ('curtain/…', 'awards/…') pass through unchanged, so it is safe to apply twice.
export function rewriteLayerFile(file) {
  var f = String(file || '').replace(/\\/g, '/');
  var base = f.split('/').pop().replace(/\.(png|jpe?g|webp)$/i, '') + '.webp';
  if (/(^|\/)curtain\//.test(f)) return 'curtain/' + base;
  return 'awards/' + base;
}

// Returns a deep-ish copy of a rig with every layer.file rewritten (animations untouched).
export function rewriteRig(rig) {
  var out = Object.assign({}, rig);
  out.layers = (rig.layers || []).map(function (L) { return Object.assign({}, L, { file: rewriteLayerFile(L.file) }); });
  return out;
}

// Full image URL for a layer: STAGE_ASSET_BASE + rewritten path.
export function layerUrl(assetBase, file) { return String(assetBase || '') + rewriteLayerFile(file); }
