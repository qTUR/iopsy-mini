import { WS_URL } from './config';
import { live, useGame, type Person } from './store';
import { connectMedia, disconnectMedia, useMesh } from './media';
import { connectMesh, meshBits, meshLeave, meshSignal } from './mesh';

let ws: WebSocket | null = null;
/** s = seat index while sitting, -1 otherwise */
export const myPos = { x: 1.0, z: 3.8, ry: Math.PI, s: -1 };
/** set by People: the server says seat s already has somebody */
export const seatTaken = { f: (_s: number) => {} };

export function join(name: string, g: 'f' | 'm', auth: { code?: string; pw?: string }) {
  ws?.close();
  const s = new WebSocket(WS_URL); ws = s;
  s.onopen = () => s.send(JSON.stringify({ t: 'join', name, g, ...auth }));
  s.onmessage = (e) => {
    const m = JSON.parse(e.data as string);
    const set = useGame.setState;
    if (m.t === 'welcome') {
      const players: Record<string, Person> = {};
      for (const p of m.players) { players[p.id] = { id: p.id, name: p.name, g: p.g }; live.set(p.id, { x: p.x, z: p.z, ry: p.ry, mv: p.mv, s: p.s ?? -1 }); }
      myPos.x = live.get(m.id)!.x; myPos.z = live.get(m.id)!.z; myPos.ry = live.get(m.id)!.ry;
      set({ phase: 'in', myId: m.id, players, max: m.max, admin: !!m.admin });
      if (m.token) void connectMedia(m.token, m.lkUrl);
      else if (m.ice) { useMesh(); connectMesh(m.ice, m.id, m.players, (x) => { if (s.readyState === 1) s.send(JSON.stringify(x)); }); }
      else useGame.getState().notify('Voice and video are unavailable on this server.');
    } else if (m.t === 'join') {
      live.set(m.p.id, { x: m.p.x, z: m.p.z, ry: m.p.ry, mv: m.p.mv, s: m.p.s ?? -1 });
      set((st) => ({ players: { ...st.players, [m.p.id]: { id: m.p.id, name: m.p.name, g: m.p.g } } }));
    } else if (m.t === 'leave') {
      live.delete(m.id); meshLeave(m.id); set((st) => { const p = { ...st.players }; delete p[m.id]; return { players: p }; });
    } else if (m.t === 'move') {
      live.set(m.id, { x: m.x, z: m.z, ry: m.ry, mv: m.mv, s: m.s ?? -1 });
    } else if (m.t === 'media') {
      meshBits(m.id, m.v);
    } else if (m.t === 'sig') {
      meshSignal(m.from, m.d);
    } else if (m.t === 'stand') {
      seatTaken.f(m.s);
    } else if (m.t === 'invite') {
      set({ invite: m.code });
    } else if (m.t === 'error') {
      useGame.getState().notify(({ full: 'The room is full (max 8). Try again later. · الغرفة ممتلئة', code: 'Invalid or used invite code. · الكود غلط أو مستخدم', pw: 'Wrong admin password. · كلمة سر المضيف غلط' } as Record<string, string>)[m.code] || 'Too many attempts, wait a minute.');
      s.close();
    }
  };
  s.onclose = () => { if (ws === s) { ws = null; if (useGame.getState().phase === 'in') { disconnectMedia(); location.reload(); } } };
}
// A page reload is the cleanest way out of the 3D view (avoids a React/drei unmount race).
export function leave() { const s = ws; ws = null; s?.close(); disconnectMedia(); location.reload(); }
let last = 0, sent = '';
export function sendMove(mv: boolean) {
  const n = performance.now(); if (!ws || ws.readyState !== 1 || n - last < 80) return; last = n;
  const m = JSON.stringify({ t: 'move', x: +myPos.x.toFixed(3), z: +myPos.z.toFixed(3), ry: +myPos.ry.toFixed(3), mv: mv ? 1 : 0, s: myPos.s });
  if (m === sent) return; sent = m; ws.send(m); // standing still sends nothing
}
// Heartbeat: the Cloudflare room answers it without waking up and drops people whose device vanished. The exact text matters. The Node server ignores it.
// A hidden tab stops drawing, so say 'standing still' first; otherwise the others see endless walking on the spot.
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) { last = 0; sendMove(false); } });
setInterval(() => { if (ws?.readyState === 1) ws.send('{"t":"ping"}'); }, 20_000);
export function requestInvite() { if (ws?.readyState === 1) ws.send(JSON.stringify({ t: 'invite' })); }
