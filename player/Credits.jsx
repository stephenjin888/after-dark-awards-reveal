import React, { useEffect, useState } from 'react';

const CDN = 'https://cdn.jsdelivr.net/gh/stephenjin888/after-dark-awards-reveal@masquerade-media/';
const RAW = 'https://raw.githubusercontent.com/stephenjin888/after-dark-awards-reveal/masquerade-media/';

export default function Credits() {
  const [text, setText] = useState('Loading...');
  useEffect(() => {
    fetch(CDN + 'credits.txt')
      .then((r) => (r.ok ? r.text() : Promise.reject()))
      .catch(() => fetch(RAW + 'credits.txt').then((r) => r.text()))
      .then(setText)
      .catch(() => setText('Could not load credits.txt'));
  }, []);
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000', color: '#cfc6b8', overflow: 'auto', padding: '6vh 8vw', fontFamily: 'Georgia, serif' }}>
      <h1 style={{ fontWeight: 400, letterSpacing: '.25em', textTransform: 'uppercase', fontSize: 18, margin: '0 0 24px' }}>After Dark &middot; Credits</h1>
      <pre style={{ whiteSpace: 'pre-wrap', font: '13px/1.7 ui-monospace, Menlo, monospace', margin: 0 }}>{text}</pre>
      <p style={{ marginTop: 32 }}><a href="/" style={{ color: '#c9a24b' }}>&larr; back to player</a></p>
    </div>
  );
}
