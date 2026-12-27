// Some browsers draw 3D on the processor (graphics acceleration is off, or the graphics card is blocked). There the full picture runs at a few frames a second,
// and voice and camera starve with it. Such machines get a light version of the room; every machine lowers its resolution by itself when frames get slow.
export const software = (() => {
  try {
    const t = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); // null when drawing is done in software
    t?.getExtension('WEBGL_lose_context')?.loseContext(); return !t;
  } catch { return true; }
})();
if (software) document.documentElement.classList.add('soft');

/** 3D pixels per screen pixel, finest first. Weak devices use the coarse ones only while the camera moves, see scene/Painter.tsx. */
export function levels(max: number): number[] { return [max, 1.25, 1, 0.8, 0.65, 0.5, 0.4].filter((v, i) => !i || v < max); }

/** Decides when to change resolution. Fed with the time between drawn frames; answers how many steps finer (+), coarser (-1) or 0. It goes by the middle frame of each stretch,
 *  so one hitch (somebody walks in, the tab was behind another window) never costs quality, and only after two slow stretches in a row, or one that is hopeless. After a failed try upwards it waits longer. */
export function governor(slow: number, fast: number, roomy = 0) {
  let sum = 0, t: number[] = [], good = 0, bad = 0, need = 2, skip = 1, up = false;
  const step = (ms: number): number => {
    sum += ms; t.push(ms); if (sum < 1200 || t.length < 5) return 0;
    const mid = t.sort((a, b) => a - b)[t.length >> 1]; sum = 0; t = [];
    if (skip > 0) { skip--; return 0; } // loading and resizing make a slow moment
    if (mid > slow) { good = 0; if (++bad < 2 && mid < 120) return 0; bad = 0; if (up) need = Math.min(120, need * 4); up = false; skip = 1; return -1; }
    bad = 0;
    if (mid < fast && ++good >= need) { good = 0; up = true; skip = 1; return mid < roomy ? 9 : 1; } // plenty to spare: straight back to full
    if (mid >= fast) good = 0;
    return 0;
  };
  /** the page was hidden: what was measured so far says nothing */
  const reset = () => { sum = 0; t = []; good = bad = 0; skip = 1; };
  return { step, reset };
}
