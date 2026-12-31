// Draws lines that get bolder and fainter, as if they'd been done with a brush
// pen. The doodles don't say how hard anyone pressed, so it's worked out from
// the shape of each line and the part of the face it's for.
import { resample } from "./match.js";

/** How bold each part is, next to a plain line */
const WEIGHTS = { eye: 1.15, pupil: 1.1, brow: 1.25, mouth: 1.25, nose: 0.85 };
/** How much of that is left at the very ends */
const TIP = 0.4;
/** The longest that a line takes to get up to its full width */
const TAPER = 0.4;
const DOT = 0.13;
/** Close enough together to look like a curve */
const STEP = 0.04;

const lengthOf = (points) =>
  points.reduce((sum, [x, y], i) => (i ? sum + Math.hypot(x - points[i - 1][0], y - points[i - 1][1]) : 0), 0);

/**
 * Rounds off a line. A quick one only has a few points, which would look like a
 * row of flat edges, even once its corners are smooth.
 */
export function soften(stroke) {
  const total = lengthOf(stroke);
  if (stroke.length < 3 || total < DOT) return stroke;
  const gap = 0.02;
  let points = resample(stroke, Math.ceil(total / gap) + 1);
  const xs = stroke.map(([x]) => x), ys = stroke.map(([, y]) => y);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  // small ones would shrink away
  const reach = Math.min(0.05, size * 0.08);
  const passes = Math.round(2 * (reach / gap) ** 2);
  for (let pass = 0; pass < passes; pass++) {
    points = points.map(([x, y], i) => {
      const before = points[i - 1], after = points[i + 1];
      if (!before || !after) return [x, y];
      return [(before[0] + 2 * x + after[0]) / 4, (before[1] + 2 * y + after[1]) / 4];
    });
  }
  return points;
}

/** The same line, with extra points along anything straight */
function filledIn(points) {
  const all = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i];
    const count = Math.ceil(Math.hypot(bx - ax, by - ay) / STEP);
    for (let n = 1; n <= count; n++) all.push([ax + ((bx - ax) * n) / count, ay + ((by - ay) * n) / count]);
  }
  return all;
}

/**
 * Adds a line to a path that's ready to be filled.
 * `whole` is the finished line, if this is only the start of it, or null if
 * nobody knows yet. `isLips` is for a mouth that goes out along the top and
 * back along the bottom. Things they wear only get a touch of it.
 */
export function brush(path, points, width, { part = null, whole = points, isLips = false, isWorn = false } = {}) {
  const line = filledIn(points);
  const known = whole ?? points;
  const xs = known.map(([x]) => x), ys = known.map(([, y]) => y);
  const top = Math.min(...ys), tall = Math.max(...ys) - top;
  const size = Math.max(Math.max(...xs) - Math.min(...xs), tall);
  const total = lengthOf(known);
  const [first, last] = [known[0], known.at(-1)];
  const isLoop = !isLips && Math.hypot(first[0] - last[0], first[1] - last[1]) < size * 0.35;
  const isDot = size < DOT && whole !== null;
  const full = (width / 2) * (isWorn ? 1 : isDot ? 1.3 : (WEIGHTS[part] ?? 1));
  const span = isLips ? total / 2 : total;
  const taper = Math.min(TAPER, span * 0.45);

  let along = 0, before = null;
  for (const [i, [x, y]] of line.entries()) {
    if (i > 0) along += Math.hypot(x - line[i - 1][0], y - line[i - 1][1]);
    let radius = full;
    if (isDot || part === "pupil") {
      // these are blobs, so there's nothing to taper
    } else if (isWorn && isLoop) {
      // heavier underneath, like a bit of shadow
      radius *= 0.85 + (0.35 * (y - top)) / (tall || 1);
    } else if (isLoop) {
      // heavier along the top, like an eyelid
      radius *= 1.25 - (0.55 * (y - top)) / (tall || 1);
    } else {
      const at = isLips ? along % span : along;
      const near = whole ? Math.min(at, Math.max(span - at, 0)) : at;
      const tip = isWorn ? 0.6 : TIP;
      radius *= tip + (1 - tip) * Math.sin((Math.min(near / (taper || 1), 1) * Math.PI) / 2);
    }
    path.moveTo(x + radius, y);
    path.arc(x, y, radius, 0, Math.PI * 2);
    if (before) {
      const [px, py, pr] = before;
      const length = Math.hypot(x - px, y - py) || 1;
      const nx = -(y - py) / length, ny = (x - px) / length;
      // the same way round as the circles, so that they don't cancel out
      path.moveTo(px - nx * pr, py - ny * pr);
      path.lineTo(x - nx * radius, y - ny * radius);
      path.lineTo(x + nx * radius, y + ny * radius);
      path.lineTo(px + nx * pr, py + ny * pr);
      path.closePath();
    }
    before = [x, y, radius];
  }
}
