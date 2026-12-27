// Some browsers draw 3D on the processor (graphics acceleration is off, or the graphics card is blocked). There the full picture runs at a few frames a second,
// and voice and camera starve with it. Such machines get a light version of the room; every machine lowers its resolution by itself when frames get slow.
export const software = (() => {
  try {
    const t = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); // null when drawing is done in software
    t?.getExtension('WEBGL_lose_context')?.loseContext(); return !t;
  } catch { return true; }
})();
if (software) document.documentElement.classList.add('soft');

/** 3D pixels per screen pixel, finest first. Below half the room turns to mush, so it stops there. */
export function levels(max: number): number[] { return [max, 1.25, 1, 0.8, 0.65, 0.5].filter((v) => v <= max); }

/** Decides when to change resolution. Fed with the time between drawn frames; answers -1 (coarser), 1 (finer) or 0. Timing alone can't tell why a frame is slow, so it goes up rarely and backs off if that didn't hold. */
export function governor(slow: number, fast: number) {
  let sum = 0, n = 0, good = 0, need = 5, skip = 1, up = false;
  return (ms: number): -1 | 0 | 1 => {
    if (ms > 1500) { sum = n = 0; skip = 1; return 0; } // the tab was hidden
    sum += ms; n++; if (sum < 1200 || n < 4) return 0;
    const avg = sum / n; sum = n = 0;
    if (skip > 0) { skip--; return 0; } // loading and resizing make a slow moment
    if (avg > slow) { good = 0; if (up) need = Math.min(120, need * 4); up = false; skip = 1; return -1; }
    if (avg < fast) { if (++good >= need) { good = 0; up = true; skip = 1; return 1; } } else good = 0;
    return 0;
  };
}
