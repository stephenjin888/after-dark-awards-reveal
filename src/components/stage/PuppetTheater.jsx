// /stage — puppet theater (curtain + per-award figures idle/celebrate). Port of puppet/preview/template.html.
// Standalone preview AND a backdrop for a second window. No PIN, no API, no nominees, no counts.
// Keys: ←/→ award, Enter open/close, Space celebrate, A autoplay, H hide HUD, 1–9/0 jump.
// Query: ?award=N&state=closed|open|celebrate&hud=0, ?manual=1 (no rAF; drive with window.puppet.advance(sec)).
// window.puppet is set on purpose (same API as the template) for tests and for driving from another window.
// Client-only: src/routes/stage.jsx sets ssr:false. New file; does not replace Stage.jsx / StageLayers.jsx / Ornaments.jsx.
import React, { useEffect, useRef, useState } from 'react';
import './PuppetTheater.css';
import { STAGE_ASSET_BASE } from '../race/config.js';
import { fitStage } from '../race/stageFit.js';
import { createPuppet } from './puppetEngine.js';
import { CURTAIN_RIG, AWARD_RIGS } from './rigs/index.js';

export default function PuppetTheater() {
  const wrapRef = useRef(null), stageRef = useRef(null), titleRef = useRef(null);
  const [hudHidden, setHudHidden] = useState(() => new URLSearchParams(window.location.search).get('hud') === '0');

  useEffect(() => {
    const Q = new URLSearchParams(window.location.search);
    const fit = () => fitStage(wrapRef.current);
    window.addEventListener('resize', fit); fit();

    const ctl = createPuppet({
      stageEl: stageRef.current, titleEl: titleRef.current,
      curtainRig: CURTAIN_RIG, awardRigs: AWARD_RIGS, assetBase: STAGE_ASSET_BASE,
      manual: Q.get('manual') === '1',
      start: parseInt(Q.get('award') || '1', 10),
      state: Q.get('state') || 'closed',
    });
    const api = ctl.api;
    const onErr = (e) => api.errors.push(String(e.message));
    window.addEventListener('error', onErr);
    window.puppet = api;

    // window.__ready once the first images settle (same signal the template's screenshot tool waited on)
    const imgs = [...stageRef.current.querySelectorAll('img')];
    Promise.all(imgs.map((i) => (i.complete ? 1 : new Promise((r) => { i.onload = i.onerror = r; })))).then(() => { window.__ready = true; });

    const onKey = (e) => {
      if (e.key === 'ArrowRight') api.next(1);
      else if (e.key === 'ArrowLeft') api.next(-1);
      else if (e.key === 'Enter') { if (api.curtain === 'open') api.close(); else api.open(); }
      else if (e.key === ' ') { e.preventDefault(); api.celebrate(api.mode !== 'celebrate'); }
      else if (e.key === 'h' || e.key === 'H') setHudHidden((h) => !h);
      else if (e.key === 'a' || e.key === 'A') { if (api.autoplaying) api.stop(); else api.autoplay(); }
      else if (/^[0-9]$/.test(e.key)) api.show(e.key === '0' ? 10 : parseInt(e.key, 10));
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', fit);
      window.removeEventListener('error', onErr);
      ctl.destroy();
      if (window.puppet === api) delete window.puppet;
      delete window.__ready;
    };
  }, []);

  return (
    <div className="rv-puppet">
      <div id="wrap" ref={wrapRef}>
        <div id="pstage" ref={stageRef}></div>
        <div id="ptitle" ref={titleRef}></div>
        <div id="phud" className={hudHidden ? 'hide' : ''}>
          <b>Puppet Theater</b><br />← → award &nbsp; Enter open/close<br />Space celebrate &nbsp; A autoplay &nbsp; H hide
        </div>
      </div>
    </div>
  );
}
