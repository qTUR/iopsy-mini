// Voice / camera / screen share straight between the people in the room (WebRTC), used on Cloudflare. Cloudflare's TURN relays when a network blocks direct links.
// The room's WebSocket carries the set-up messages. Every pair opens one connection with four fixed lanes (mic, camera, screen, screen sound),
// so switching something on or off only swaps the track in its lane and never renegotiates. Nothing here can turn on someone else's devices.
import { useGame } from './store';
import { trackRefs, type ShownTrack } from './tracks';

export const MIC = 1, CAM = 2, SCREEN = 4;
const KINDS = ['audio', 'video', 'video', 'audio'] as const; // lane order, the same on both sides
type Sig = { sdp?: RTCSessionDescriptionInit; c?: RTCIceCandidateInit; again?: 1 };
interface Peer { id: string; pc: RTCPeerConnection; starter: boolean; early: RTCIceCandidateInit[]; work: Promise<void>; sound: HTMLAudioElement[]; retry?: number }

let ice: RTCIceServer[] = [], me = '', post: (m: object) => void = () => {}, on = false, gen = 0, timer = 0;
const peers = new Map<string, Peer>(), bits = new Map<string, number>();
const mine: (MediaStreamTrack | null)[] = [null, null, null, null];
let myBits = 0, meter: { ctx: AudioContext; an: AnalyserNode; buf: Uint8Array<ArrayBuffer> } | null = null;
const setMedia = (p: Partial<ReturnType<typeof useGame.getState>['media']>) => useGame.setState((s) => ({ media: { ...s.media, ...p, v: s.media.v + 1 } }));

const shown = new WeakMap<MediaStreamTrack, ShownTrack>();
function show(t: MediaStreamTrack): ShownTrack {
  let w = shown.get(t); if (w) return w;
  const ms = new MediaStream([t]);
  w = { attach: (el) => { el.srcObject = ms; void el.play?.().catch(() => {}); }, detach: (el) => { if (el.srcObject === ms) el.srcObject = null; } };
  shown.set(t, w); return w;
}
function refresh(id: string) {
  const b = id === me ? myBits : bits.get(id) ?? 0, lanes = id === me ? mine : peers.get(id)?.pc.getTransceivers().map((t) => t.receiver.track) ?? [];
  trackRefs.set(id, { cam: b & CAM && lanes[1] ? show(lanes[1]) : undefined, screen: b & SCREEN && lanes[2] ? show(lanes[2]) : undefined });
  useGame.setState((s) => ({ media: { ...s.media, micOn: { ...s.media.micOn, [id]: !!(b & MIC) }, v: s.media.v + 1 } }));
}

// ---- sound: phones may hold playback back until a tap ----
let asked = false;
const playAll = () => { for (const p of peers.values()) for (const el of p.sound) void el.play().catch(() => {}); };
function sound(p: Peer) {
  if (p.sound.length) return;
  for (const i of [0, 3]) {
    const t = p.pc.getTransceivers()[i]?.receiver.track; if (!t) continue;
    const el = new Audio(); el.autoplay = true; el.srcObject = new MediaStream([t]); el.style.display = 'none'; document.body.appendChild(el); p.sound.push(el);
    void el.play().catch((e: Error) => { if (e.name !== 'NotAllowedError' || asked) return; asked = true; useGame.getState().notify('Tap anywhere to enable sound. · المس الشاشة لتشغيل الصوت'); addEventListener('pointerdown', () => { asked = false; playAll(); }, { once: true }); });
  }
}

/** Each person sends their picture once per listener, so quality steps down as the room fills. */
function tune() {
  const n = peers.size, cam = n <= 2 ? [600_000, 1, 24] : n <= 4 ? [320_000, 1.5, 20] : [150_000, 2, 15], scr = n <= 2 ? 1_800_000 : n <= 4 ? 1_000_000 : 600_000;
  for (const p of peers.values()) p.pc.getTransceivers().forEach((t, i) => {
    if (i !== 1 && i !== 2) return;
    const q = t.sender.getParameters(), e = q.encodings?.[0]; if (!e) return;
    if (i === 1) { e.maxBitrate = cam[0]; e.scaleResolutionDownBy = cam[1]; e.maxFramerate = cam[2]; } else { e.maxBitrate = scr; e.maxFramerate = 15; }
    void t.sender.setParameters(q).catch(() => {});
  });
}
const lanesIn = (p: Peer) => Promise.all(p.pc.getTransceivers().map((t, i) => { if (t.direction !== 'sendrecv') t.direction = 'sendrecv'; return t.sender.track === mine[i] ? undefined : t.sender.replaceTrack(mine[i]); }));

const run = (p: Peer, f: () => Promise<void>) => { p.work = p.work.then(() => (peers.get(p.id) === p ? f() : undefined)).catch((e) => console.warn('mesh', p.id, e)); };
function offer(p: Peer, iceRestart = false) {
  run(p, async () => {
    if (p.pc.signalingState !== 'stable') return;
    await p.pc.setLocalDescription(await p.pc.createOffer({ iceRestart })); post({ t: 'sig', to: p.id, d: { sdp: p.pc.localDescription } });
  });
}
function add(id: string, starter: boolean): Peer {
  const pc = new RTCPeerConnection({ iceServers: ice, bundlePolicy: 'max-bundle' });
  const p: Peer = { id, pc, starter, early: [], work: Promise.resolve(), sound: [] }; peers.set(id, p);
  pc.onicecandidate = (e) => { if (e.candidate && peers.get(id) === p) post({ t: 'sig', to: id, d: { c: e.candidate.toJSON() } }); };
  const again = () => { if (peers.get(id) !== p || pc.connectionState === 'connected') return; if (starter) offer(p, true); else post({ t: 'sig', to: id, d: { again: 1 } }); };
  pc.onconnectionstatechange = () => {
    clearTimeout(p.retry);
    if (pc.connectionState === 'failed') p.retry = window.setTimeout(again, 500);
    else if (pc.connectionState === 'disconnected') p.retry = window.setTimeout(again, 5000); // a short network change often heals by itself
    else if (pc.connectionState === 'connected') tune();
  };
  if (starter) { for (const k of KINDS) pc.addTransceiver(k, { direction: 'sendrecv' }); run(p, async () => { await lanesIn(p); }); offer(p); sound(p); }
  return p;
}
function drop(id: string) {
  const p = peers.get(id); if (!p) return; peers.delete(id); clearTimeout(p.retry);
  p.sound.forEach((el) => { el.srcObject = null; el.remove(); }); p.pc.close();
}

/** The newcomer calls everybody who is already inside; they only answer. So two people never call each other at once. */
export function connectMesh(servers: RTCIceServer[], id: string, others: { id: string; md?: number }[], send: (m: object) => void) {
  disconnectMesh(); on = true; ice = servers; me = id; post = send;
  for (const o of others) if (o.id !== id) { bits.set(o.id, o.md ?? 0); add(o.id, true); refresh(o.id); }
  refresh(me); setMedia({ state: 'on', error: undefined }); timer = window.setInterval(levels, 250);
}
export function meshLeave(id: string) { if (!on) return; drop(id); bits.delete(id); trackRefs.delete(id); setMedia({}); tune(); }
export function meshBits(id: string, v: number) { if (!on || id === me) return; bits.set(id, v); refresh(id); }
export function meshSignal(from: string, d: Sig) {
  if (!on || (!peers.has(from) && !useGame.getState().players[from])) return; // a last word from someone who has just left
  const p = peers.get(from) ?? add(from, false);
  if (d.again) return void (p.starter && offer(p, true));
  run(p, async () => {
    const { pc } = p;
    if (d.sdp) {
      await pc.setRemoteDescription(d.sdp); for (const c of p.early.splice(0)) await pc.addIceCandidate(c).catch(() => {});
      if (d.sdp.type === 'offer') { await lanesIn(p); await pc.setLocalDescription(await pc.createAnswer()); post({ t: 'sig', to: from, d: { sdp: pc.localDescription } }); }
      sound(p); tune(); refresh(from);
    } else if (d.c) { if (pc.remoteDescription) await pc.addIceCandidate(d.c).catch(() => {}); else p.early.push(d.c); }
  });
}
export function disconnectMesh() {
  if (!on) return; on = false; gen++; clearInterval(timer);
  for (const id of [...peers.keys()]) drop(id);
  mine.forEach((t, i) => { t?.stop(); mine[i] = null; }); myBits = 0; bits.clear(); void meter?.ctx.close().catch(() => {}); meter = null;
}

// ---- my own devices ----
function put(lane: number, t: MediaStreamTrack | null) { mine[lane] = t; for (const p of peers.values()) run(p, async () => { await lanesIn(p); }); }
function flag(b: number, yes: boolean) {
  myBits = yes ? myBits | b : myBits & ~b; post({ t: 'media', v: myBits }); refresh(me); tune();
  setMedia({ mic: !!(myBits & MIC), cam: !!(myBits & CAM), screen: !!(myBits & SCREEN) });
}
const stop = (lane: number) => { const t = mine[lane]; if (t) { t.onended = null; t.stop(); } put(lane, null); };
function listen(t: MediaStreamTrack) {
  try { const ctx = new AudioContext(), an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(new MediaStream([t])).connect(an); void meter?.ctx.close().catch(() => {}); meter = { ctx, an, buf: new Uint8Array(new ArrayBuffer(512)) }; } catch { /* only the green ring is missing */ }
}
const busy = new Set<string>(); // a second tap while the browser is still asking for permission
export async function meshToggle(what: 'mic' | 'cam' | 'screen') {
  if (busy.has(what)) return; busy.add(what); const g = gen;
  /** the page may have left the room while the browser was asking for permission */
  const late = (s: MediaStream) => { if (g === gen) return false; s.getTracks().forEach((t) => t.stop()); return true; };
  try {
    if (what === 'mic') {
      const yes = !(myBits & MIC);
      if (yes && mine[0]?.readyState !== 'live') {
        const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); if (late(s)) return;
        const t = s.getAudioTracks()[0]; t.onended = () => { put(0, null); flag(MIC, false); }; put(0, t); listen(t);
      }
      if (mine[0]) mine[0].enabled = yes; flag(MIC, yes);
    } else if (what === 'cam') {
      if (myBits & CAM) { stop(1); flag(CAM, false); }
      else {
        const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24 }, facingMode: 'user' } }); if (late(s)) return;
        const t = s.getVideoTracks()[0]; t.onended = () => { put(1, null); flag(CAM, false); }; put(1, t); flag(CAM, true);
      }
    } else if (myBits & SCREEN) { stop(2); stop(3); flag(SCREEN, false); }
    else {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 15 } }, audio: true, selfBrowserSurface: 'exclude' } as DisplayMediaStreamOptions); if (late(s)) return;
      const t = s.getVideoTracks()[0]; t.contentHint = 'detail'; t.onended = () => { stop(3); put(2, null); flag(SCREEN, false); }; // the browser's own "Stop sharing"
      put(3, s.getAudioTracks()[0] ?? null); put(2, t); flag(SCREEN, true);
    }
  } finally { busy.delete(what); }
}

// ---- who is speaking ----
const loud = new Map<string, number>();
function levels() {
  const now = Date.now();
  for (const [id, p] of peers) { const l = p.pc.getTransceivers()[0]?.receiver.getSynchronizationSources?.()[0]?.audioLevel ?? 0; if (l > 0.02 && (bits.get(id) ?? 0) & MIC) loud.set(id, now); }
  if (meter && myBits & MIC) { meter.an.getByteTimeDomainData(meter.buf); let m = 0; for (const v of meter.buf) m = Math.max(m, Math.abs(v - 128)); if (m > 6) loud.set(me, now); }
  const s: Record<string, boolean> = {}; for (const [id, t] of loud) if (now - t < 500) s[id] = true; else loud.delete(id);
  const old = useGame.getState().media.speaking; if (Object.keys(old).sort().join() !== Object.keys(s).sort().join()) setMedia({ speaking: s });
}
(window as unknown as { __mesh: unknown }).__mesh = () => peers;
