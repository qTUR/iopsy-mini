import { lazy, Suspense, useEffect, useState } from 'react';
import { useGame } from './store';
import { join } from './net';
import Hud from './ui/Hud';
import { software } from './perf';
const Scene = lazy(() => import('./scene/Scene'));

function Join() {
  const [name, setName] = useState(() => localStorage.getItem('mini.name') || ''), [g, setG] = useState<'f' | 'm' | ''>((localStorage.getItem('mini.g') as 'f' | 'm') || '');
  const [host, setHost] = useState(false), [code, setCode] = useState(() => (new URLSearchParams(location.search).get('code') || '').toUpperCase()), [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false), n = useGame((s) => s.notice), nk = useGame((s) => s.noticeKey);
  useEffect(() => { setBusy(false); }, [nk]);
  const go = () => { if (!g || busy) return; localStorage.setItem('mini.name', name); localStorage.setItem('mini.g', g); if (host ? !pw : !code.trim()) return; setBusy(true); join(name.trim() || 'Guest', g, host ? { pw } : { code: code.trim() }); };
  const Card = ({ v, ar, en, icon }: { v: 'f' | 'm'; ar: string; en: string; icon: string }) => (
    <button className={'gcard' + (g === v ? ' on' : '')} onClick={() => setG(v)} aria-pressed={g === v}><span className="gi">{icon}</span><b>{ar}</b><small>{en}</small></button>
  );
  return (
    <div className="join">
      <div className="jcard">
        <h1>IOPsy <span>mini</span></h1>
        <p className="sub">A small room for voice, camera and screen sharing</p>
        <input maxLength={16} placeholder="Your name · اسمك" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} />
        <div className="gender"><Card v="f" ar="امرأة" en="Woman" icon="♀" /><Card v="m" ar="رجل" en="Man" icon="♂" /></div>
        <div className="mode"><button className={host ? '' : 'on'} onClick={() => setHost(false)}>ضيف · Guest</button><button className={host ? 'on' : ''} onClick={() => setHost(true)}>مضيف · Host</button></div>
        {host
          ? <input type="password" autoComplete="current-password" placeholder="Host password · كلمة سر المضيف" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} />
          : <input maxLength={12} autoCapitalize="characters" placeholder="Invite code · كود الدعوة" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === 'Enter' && go()} />}
        <button className="go" disabled={!g || busy || (host ? !pw : !code.trim())} onClick={go}>{busy ? '…' : 'Enter · دخول'}</button>
        {software && <p className="softnote"><b>الوضع الخفيف شغّال</b> لأن متصفحك يرسم بالمعالج. لو جهازك فيه كرت شاشة: إعدادات المتصفح ← System ← Graphics acceleration، وبعدها أعد تشغيله.<small>Light mode: this browser draws without the graphics card. Turn on graphics acceleration in its settings, under System, for the full picture.</small></p>}
        {n && <div className="err" key={nk}>{n}</div>}
      </div>
    </div>
  );
}
export default function App() {
  const phase = useGame((s) => s.phase);
  return phase === 'join' ? <Join /> : <><Suspense fallback={<div className="loading">Loading the room…</div>}><Scene /></Suspense><Hud /></>;
}
