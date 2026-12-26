// Voice / camera / screen share through LiveKit (SFU). Nothing here can turn on someone else's devices.
import type { Room, Track, RemoteTrack, RemoteParticipant, LocalTrackPublication } from 'livekit-client';
import { LK_URL, canShareScreen } from './config';
import { useGame } from './store';
import { trackRefs } from './tracks';
import { disconnectMesh, meshToggle } from './mesh';

type LKMod = typeof import('livekit-client');
let LK: LKMod | null = null;
/** 'mesh' on Cloudflare (mesh.ts); LiveKit where the server hands out a LiveKit token */
let via: 'livekit' | 'mesh' = 'livekit';
export const useMesh = () => { via = 'mesh'; };
let room: Room | null = null, gen = 0;
const audioEls = new Map<string, HTMLMediaElement[]>();
const setMedia = (p: Partial<ReturnType<typeof useGame.getState>['media']>) => useGame.setState((s) => ({ media: { ...s.media, ...p, v: s.media.v + 1 } }));

function refresh(id: string, pubs: Iterable<{ source: Track.Source; track?: Track; isMuted?: boolean }>) {
  if (!LK) return; const { Track } = LK;
  const ent: { cam?: Track; screen?: Track } = {}; let micOn = false;
  for (const p of pubs) {
    if (p.source === Track.Source.Camera && p.track && !p.isMuted) ent.cam = p.track;
    else if (p.source === Track.Source.ScreenShare && p.track) ent.screen = p.track;
    else if (p.source === Track.Source.Microphone) micOn = !!p.track && !p.isMuted;
  }
  trackRefs.set(id, ent);
  useGame.setState((s) => ({ media: { ...s.media, micOn: { ...s.media.micOn, [id]: micOn }, v: s.media.v + 1 } }));
}
const refreshRemote = (p: RemoteParticipant) => refresh(p.identity, p.trackPublications.values());

export async function connectMedia(token: string, url?: string | null) {
  if (room) return; const g = ++gen;
  setMedia({ state: 'connecting', error: undefined });
  try { LK ??= await import('livekit-client'); } catch (e) { setMedia({ state: 'off', error: (e as Error).message }); return; }
  if (g !== gen) return;
  const { Room, RoomEvent, Track, VideoPresets, ConnectionState } = LK;
  const r = new Room({
    adaptiveStream: true, dynacast: true,
    videoCaptureDefaults: { resolution: VideoPresets.h360.resolution },
    publishDefaults: { simulcast: true, videoSimulcastLayers: [VideoPresets.h180], videoEncoding: { maxBitrate: 450_000, maxFramerate: 24 }, screenShareEncoding: { maxBitrate: 1_800_000, maxFramerate: 15 }, dtx: true, red: true },
    audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  room = r;
  r.on(RoomEvent.TrackSubscribed, (track: RemoteTrack, _pub, p) => {
    if (track.kind === Track.Kind.Audio) { const el = track.attach() as HTMLMediaElement; el.style.display = 'none'; document.body.appendChild(el); audioEls.set(p.identity, [...(audioEls.get(p.identity) || []), el]); }
    refreshRemote(p);
  });
  r.on(RoomEvent.TrackUnsubscribed, (track, _pub, p) => { track.detach().forEach((e) => e.remove()); refreshRemote(p); });
  for (const ev of [RoomEvent.TrackMuted, RoomEvent.TrackUnmuted] as const) r.on(ev, (_pub: unknown, p: { identity: string }) => { if (p.identity === r.localParticipant.identity) syncLocal(); else refreshRemote(p as RemoteParticipant); });
  r.on(RoomEvent.TrackPublished, (_pub, p) => refreshRemote(p));
  r.on(RoomEvent.TrackUnpublished, (_pub, p) => refreshRemote(p));
  r.on(RoomEvent.ParticipantDisconnected, (p) => { trackRefs.delete(p.identity); (audioEls.get(p.identity) || []).forEach((e) => e.remove()); audioEls.delete(p.identity); setMedia({}); });
  r.on(RoomEvent.ActiveSpeakersChanged, (sp) => { const m: Record<string, boolean> = {}; for (const s of sp) m[s.identity] = true; setMedia({ speaking: m }); });
  r.on(RoomEvent.LocalTrackPublished, syncLocal); r.on(RoomEvent.LocalTrackUnpublished, syncLocal);
  r.on(RoomEvent.AudioPlaybackStatusChanged, () => { if (!r.canPlaybackAudio) useGame.getState().notify('Tap anywhere to enable sound.'); });
  r.on(RoomEvent.Disconnected, () => { if (room === r) { room = null; setMedia({ state: 'off', mic: false, cam: false, screen: false }); } });
  r.on(RoomEvent.ConnectionStateChanged, (st) => { if (st === ConnectionState.Connected) setMedia({ state: 'on' }); });
  r.on(RoomEvent.MediaDevicesError, (e) => useGame.getState().notify(String(e?.message || e)));
  try { await r.connect(url || LK_URL, token); setMedia({ state: 'on' }); r.remoteParticipants.forEach(refreshRemote); void r.startAudio().catch(() => {}); }
  catch (e) { room = null; setMedia({ state: 'off', error: (e as Error).message }); useGame.getState().notify('Could not connect voice/video: ' + (e as Error).message); }
}
function syncLocal() {
  if (!room) return; const lp = room.localParticipant;
  refresh(lp.identity, lp.trackPublications.values() as Iterable<LocalTrackPublication>);
  setMedia({ mic: lp.isMicrophoneEnabled, cam: lp.isCameraEnabled, screen: lp.isScreenShareEnabled });
}
export function disconnectMedia() {
  disconnectMesh(); const r = room; room = null; gen++; trackRefs.clear();
  audioEls.forEach((l) => l.forEach((e) => e.remove())); audioEls.clear();
  try { void r?.disconnect(); } catch { /* */ }
  setMedia({ state: 'off', mic: false, cam: false, screen: false, micOn: {}, speaking: {} });
}
const why = (e: Error) => { const m = e.name + ' ' + e.message; return /denied|NotAllowed|Permission/i.test(m) ? 'Permission denied — allow it in your browser settings.' : /NotFound|Requested device/i.test(m) ? 'No microphone/camera found.' : e.message; };
async function toggle(what: 'mic' | 'cam' | 'screen') {
  const S = useGame.getState();
  if (via === 'livekit' && !room) return S.notify('Voice and video are not connected yet.');
  if (what === 'screen' && !canShareScreen()) return S.notify('Screen sharing is not available in phone browsers. Share from a computer.');
  if (via === 'mesh') { try { await meshToggle(what); } catch (e) { S.notify(why(e as Error)); } return; }
  const lp = room!.localParticipant;
  const want = !(what === 'mic' ? lp.isMicrophoneEnabled : what === 'cam' ? lp.isCameraEnabled : lp.isScreenShareEnabled);
  try {
    if (what === 'mic') await lp.setMicrophoneEnabled(want);
    else if (what === 'cam') await lp.setCameraEnabled(want);
    else await lp.setScreenShareEnabled(want, want ? { audio: true, resolution: { width: 1920, height: 1080, frameRate: 15 }, contentHint: 'detail', selfBrowserSurface: 'exclude' } : undefined);
  } catch (e) { S.notify(why(e as Error)); }
  syncLocal();
}
export const toggleMic = () => toggle('mic');
export const toggleCam = () => toggle('cam');
export const toggleScreen = () => toggle('screen');
(window as unknown as { __room: unknown }).__room = () => room;
