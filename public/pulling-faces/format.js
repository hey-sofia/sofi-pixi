// How a drawing is written down for the model, one step per point:
//   kind: 0 carries on with the same stroke, 1 to 6 start a new one, 7 is the end
//   x, y: 0 to 255, covering RANGE either side of the middle of the body
// It must match model.py in tiny-fella, which uses this file too.
export const RANGE = 2.4;
export const END = 7;
export const MAX_STEPS = 224;
/** Faces stay inside the body, so they can be drawn larger to use more of the grid */
export const FACE_SCALE = 2;
const PAINTS = [null, "body", "ink"];

const squash = (n) => Math.min(Math.max(Math.round(((n + RANGE) / (2 * RANGE)) * 255), 0), 255);
const stretch = (n) => (n / 255) * 2 * RANGE - RANGE;

/** Drops the points that a line could do without (Ramer–Douglas–Peucker) */
function simplified(points, least) {
  if (points.length < 3) return points;
  const [ax, ay] = points[0], [bx, by] = points.at(-1);
  const length = Math.hypot(bx - ax, by - ay);
  let most = 0, at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const off =
      length < 1e-6
        ? Math.hypot(x - ax, y - ay)
        : Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length;
    if (off > most) [most, at] = [off, i];
  }
  if (most <= least) return [points[0], points.at(-1)];
  return [...simplified(points.slice(0, at + 1), least).slice(0, -1), ...simplified(points.slice(at), least)];
}

/** Strokes that are already smooth, into steps of [kind, x, y] */
export function encode(strokes, scale = 1) {
  const steps = strokes.flatMap((stroke) => {
    const start = 1 + PAINTS.indexOf(stroke.paint ?? null) + (stroke.behind ? 0 : 3);
    return simplified([...stroke], 0.016).map(([x, y], i) => [i === 0 ? start : 0, squash(x * scale), squash(y * scale)]);
  });
  return [...steps, [END, 0, 0]];
}

export function decode(steps, scale = 1) {
  const strokes = [];
  for (const [kind, x, y] of steps) {
    if (kind === END) break;
    if (kind > 0) {
      strokes.push(Object.assign([], { worn: true, paint: PAINTS[(kind - 1) % 3], behind: kind < 4 }));
    }
    strokes.at(-1)?.push([stretch(x) / scale, stretch(y) / scale]);
  }
  return strokes;
}
