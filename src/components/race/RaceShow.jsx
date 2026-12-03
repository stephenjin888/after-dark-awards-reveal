// /race — pony-race awards reveal (Race default, Wheel via M). Port of race/host/index.html + app.js.
// This component renders the static 1920x1080 skeleton once; ./raceController.js drives it imperatively
// (rAF loop, PIN keypad, race/wheel/tie logic) exactly like the original page. No state => React never re-renders it.
// window.__reveal (tick/state/shuffleInPlace/lastPlan/winnerShown/wheelTarget/wheelLanded) is set on purpose for tests.
// Client-only: src/routes/race.jsx sets ssr:false (window, canvas, rAF, crypto).
import React, { useEffect, useRef } from 'react';
import './RaceShow.css';
import { REVEAL_API_URL, RACE_ASSET_BASE } from './config.js';
import { createRaceController } from './raceController.js';

const A = (p) => RACE_ASSET_BASE + p;

export default function RaceShow() {
  const rootRef = useRef(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ctl = createRaceController({
      root: rootRef.current,
      apiBase: REVEAL_API_URL,
      assetBase: RACE_ASSET_BASE,
      manual: q.get('manual') === '1',
    });
    return () => ctl.destroy();
  }, []);

  return (
    <div className="rv-race" ref={rootRef} style={{ '--rv-tag-img': `url(${A('pony/tag.webp')})` }}>
      <div id="stage">
        <div id="world">
          <div id="trackbg" style={{ backgroundImage: `url(${A('stage/track_bg.webp')})` }} />
          <div id="track"></div>
          <div id="ponies"></div>
          <div id="tags"></div>
          <div id="wheelwrap" className="hidden">
            <canvas id="wheel" width="840" height="840"></canvas>
            <div id="pointer"></div>
            <div id="wheelhub"></div>
          </div>
        </div>
        <div id="titlebar">
          <img id="emblem" alt="" />
          <div>
            <div id="awardkicker">The</div>
            <div id="awardtitle">Awards</div>
            <div id="awardsub">Award</div>
          </div>
        </div>
        <div id="hint"></div>
        <div id="tiebanner" className="hidden">
          <div className="tb-ribbon"><span>✦</span> TIE <span>✦</span></div>
          <div id="tienames"></div>
          <div className="tb-lock">Resolve the tie with a live vote first</div>
        </div>
        <div id="tiepanel" className="hidden">
          <div className="tp-head">Live Tie-Break Vote</div>
          <div className="tp-body">
            <div className="tp-qr">
              <div id="qr"></div>
              <div className="tp-scan">Scan to vote<br /><small>Name + NetID · one vote per NetID</small></div>
            </div>
            <div className="tp-bars" id="bars"></div>
          </div>
          <div className="tp-status" id="tpstatus"></div>
          <div className="tp-actions" id="tpactions"></div>
        </div>
        <div id="photo"></div>
        <div id="winner" className="hidden">
          <div className="w-orn">❦ ✦ ❦</div>
          <div id="wkicker">Winner</div>
          <div id="wname"></div>
          <div id="waward"></div>
          <div className="w-orn bottom">❧ ✦ ☙</div>
        </div>
        <canvas id="confetti" width="1920" height="1080"></canvas>
        <div id="curtain" className="closed">
          <img id="frame" src={A('stage/proscenium_frame.webp')} alt="" />
          <img id="cleft" src={A('stage/curtain_left.webp')} alt="" />
          <img id="cright" src={A('stage/curtain_right.webp')} alt="" />
          <img id="valance" src={A('stage/valance.webp')} alt="" />
          <div id="curtaincard">
            <div className="cc-k">After Dark Masquerade Ball</div>
            <div id="cctitle"></div>
            <div className="cc-h" id="cchint">Click or press Space to open</div>
          </div>
        </div>
        <div id="hud">
          <button type="button" data-a="prev" title="Previous award (←)">◀</button>
          <select id="awardsel" title="Award"></select>
          <button type="button" data-a="next" title="Next award (→)">▶</button>
          <span className="sep"></span>
          <button type="button" data-a="mode-race" id="btnrace" className="on">Race</button>
          <button type="button" data-a="mode-wheel" id="btnwheel">Wheel</button>
          <span className="sep"></span>
          <button type="button" data-a="field" id="btnfield" className="hidden" title="Race only the tied nominees, or the whole top 6">Field: tied</button>
          <button type="button" data-a="tiebreak" id="btntie" className="hidden">Open live tie-break vote</button>
          <button type="button" data-a="refresh" title="Re-pull the nominees from the sheet">Refresh</button>
          <button type="button" data-a="full" title="Fullscreen (F)">⛶</button>
          <span id="hudmsg"></span>
        </div>
        <div id="pin">
          <div className="pin-card">
            <div className="pin-orn">❦</div>
            <div className="pin-t">Awards Reveal</div>
            <div className="pin-s">Enter the host PIN</div>
            <div id="pindots"><i></i><i></i><i></i><i></i><i></i><i></i></div>
            <div id="pinpad"></div>
            <div id="pinmsg"></div>
          </div>
        </div>
      </div>
    </div>
  );
}
