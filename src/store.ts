import { create } from 'zustand';

export interface Person { id: string; name: string; g: 'f' | 'm' }
export interface Live { x: number; z: number; ry: number; mv: number; s: number }
/** latest network position of everybody (kept outside React state; read every frame) */
export const live = new Map<string, Live>();

interface Media { state: 'off' | 'connecting' | 'on'; mic: boolean; cam: boolean; screen: boolean; speaking: Record<string, boolean>; micOn: Record<string, boolean>; v: number; error?: string }
interface Game {
  phase: 'join' | 'in'; myId: string; max: number; admin: boolean; invite: string;
  players: Record<string, Person>;
  media: Media;
  notice: string; noticeKey: number;
  notify: (s: string) => void;
}
export const useGame = create<Game>((set) => ({
  phase: 'join', myId: '', max: 8, admin: false, invite: '', players: {},
  media: { state: 'off', mic: false, cam: false, screen: false, speaking: {}, micOn: {}, v: 0 },
  notice: '', noticeKey: 0,
  notify: (s) => set((st) => ({ notice: s, noticeKey: st.noticeKey + 1 })),
}));
(window as unknown as { __store: unknown }).__store = useGame;
