/** Anything the HUD can show in a video tile. LiveKit's Track fits it, and so does mesh.ts's own wrapper. */
export interface ShownTrack { attach(el: HTMLMediaElement): unknown; detach(el: HTMLMediaElement): unknown }
export const trackRefs = new Map<string, { cam?: ShownTrack; screen?: ShownTrack }>();
