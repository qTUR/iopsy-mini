// Same origin by default. If the client is hosted separately, build with VITE_SERVER=https://your-server
const S = (import.meta.env.VITE_SERVER as string | undefined)?.replace(/\/$/, '') || '';
const wsBase = S ? S.replace(/^http/, 'ws') : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
export const WS_URL = `${wsBase}/ws`;
export const LK_URL = `${wsBase}/lk`;
export const touch = { x: 0, z: 0 };
export const isTouchDevice = () => matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
/** Phone browsers do not offer getDisplayMedia; desktop ones do. */
export const canShareScreen = () => !!navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function';
