import { useEffect, useRef, useState } from 'react';
import { useGame } from '../store';
import { trackRefs, type ShownTrack as Track } from '../tracks';
import { toggleMic, toggleCam, toggleScreen } from '../media';
import { leave, requestInvite } from '../net';
import { canShareScreen, isTouchDevice, touch } from '../config';

function Video({ track, mirror, muted }: { track: Track; mirror?: boolean; muted?: boolean }) {
  const el = useRef<HTMLVideoElement>(null);
  useEffect(() => { const v = el.current!; track.attach(v); return () => { track.detach(v); }; }, [track]);
  return <video ref={el} autoPlay playsInline muted={muted ?? true} style={mirror ? { transform: 'scaleX(-1)' } : undefined} />;
}
function Tiles() {
  const players = useGame((s) => s.players), me = useGame((s) => s.myId); useGame((s) => s.media.v);
  const [big, setBig] = useState<string | null>(null);
  const items: { key: string; label: string; track: Track; screen: boolean; mine: boolean }[] = [];
  for (const p of Object.values(players)) {
    const e = trackRefs.get(p.id); if (!e) continue;
    if (e.screen) items.push({ key: p.id + 's', label: p.name + ' · screen', track: e.screen, screen: true, mine: p.id === me });
    if (e.cam) items.push({ key: p.id + 'c', label: p.name, track: e.cam, screen: false, mine: p.id === me });
  }
  items.sort((a, b) => +b.screen - +a.screen);
  const bigItem = items.find((i) => i.key === big);
  return (
    <>
      <div className="tiles">{items.map((i) => (
        <div key={i.key} className={'tile' + (i.screen ? ' screen' : '')} data-kind={i.screen ? 'screen' : 'cam'} onClick={() => setBig(i.key === big ? null : i.key)}>
          <Video track={i.track} mirror={i.mine && !i.screen} /><span>{i.label}</span>
        </div>))}</div>
      {bigItem && <div className="bigview" onClick={() => setBig(null)}><Video track={bigItem.track} /><span>{bigItem.label} — tap to close</span></div>}
    </>
  );
}
function Invite() {
  const code = useGame((s) => s.invite), [copied, setCopied] = useState(false);
  const link = code ? `${location.origin}/?code=${code}` : '';
  const copy = () => { void navigator.clipboard?.writeText(link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); };
  return (
    <div className="invite">
      <button onClick={requestInvite}>＋ Invite · دعوة</button>
      {code && <div className="icode"><b>{code}</b><small>one person, 12 h · لشخص واحد</small><button onClick={copy}>{copied ? '✓ copied' : 'Copy link · نسخ الرابط'}</button></div>}
    </div>
  );
}
function Joystick() {
  const base = useRef<HTMLDivElement>(null), knob = useRef<HTMLDivElement>(null), id = useRef(-1);
  const upd = (e: React.PointerEvent) => { const r = base.current!.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, z = (e.clientY - r.top - R) / R; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } touch.x = x; touch.z = z; knob.current!.style.transform = `translate(${x * R * 0.6}px,${z * R * 0.6}px)`; };
  const end = () => { id.current = -1; touch.x = touch.z = 0; knob.current!.style.transform = ''; };
  return <div className="joy" ref={base} onPointerDown={(e) => { id.current = e.pointerId; (e.target as HTMLElement).setPointerCapture(e.pointerId); upd(e); }} onPointerMove={(e) => e.pointerId === id.current && upd(e)} onPointerUp={end} onPointerCancel={end}><div ref={knob} className="knob" /></div>;
}
export default function Hud() {
  const m = useGame((s) => s.media), n = useGame((s) => s.notice), nk = useGame((s) => s.noticeKey), count = useGame((s) => Object.keys(s.players).length), max = useGame((s) => s.max), admin = useGame((s) => s.admin);
  const [toast, setToast] = useState('');
  useEffect(() => { if (!n) return; setToast(n); const t = setTimeout(() => setToast(''), 4500); return () => clearTimeout(t); }, [nk, n]);
  const share = canShareScreen();
  return (
    <>
      <div className="topbar"><b>IOPsy <span>mini</span></b><em>{count}/{max}</em>{m.state !== 'on' && <i>{m.state === 'connecting' ? 'connecting audio…' : 'no audio'}</i>}</div>
      {admin && <Invite />}
      <Tiles />
      {toast && <div className="toast" onClick={() => setToast('')}>{toast}</div>}
      {isTouchDevice() && <Joystick />}
      <div className="bar">
        <button data-t="mic" className={m.mic ? 'on' : ''} onClick={toggleMic} title="Microphone" aria-label="Microphone">{m.mic ? '🎙️' : '🔇'}<small>Mic</small></button>
        <button data-t="cam" className={m.cam ? 'on' : ''} onClick={toggleCam} title="Camera" aria-label="Camera">{m.cam ? '📷' : '🚫'}<small>Camera</small></button>
        <button data-t="screen" className={(m.screen ? 'on ' : '') + (share ? '' : 'dim')} onClick={toggleScreen} title={share ? 'Share screen' : 'Not available on phones'} aria-label="Share screen">🖥️<small>Screen</small></button>
        <button data-t="leave" className="leave" onClick={leave} aria-label="Leave">✕<small>Leave</small></button>
      </div>
    </>
  );
}
