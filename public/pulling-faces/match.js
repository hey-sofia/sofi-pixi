// Finds a doodled face that fits what's been drawn so far.
// A stroke is a list of [x, y] points, where the body is a circle of radius 1.

const SAMPLES = 10;
/** How many faces to compare properly */
const SHORTLIST = 600;
/** Leftover strokes this close to existing ink would just be drawing over it */
const OVERLAP = 0.12;

/** Evenly spaced points along a stroke */
export function resample(stroke, count = SAMPLES) {
  const lengths = [0];
  for (let i = 1; i < stroke.length; i++) {
    const [ax, ay] = stroke[i - 1], [bx, by] = stroke[i];
    lengths.push(lengths[i - 1] + Math.hypot(bx - ax, by - ay));
  }
  const total = lengths.at(-1);
  if (total === 0) return Array.from({ length: count }, () => stroke[0]);
  let i = 1;
  return Array.from({ length: count }, (_, n) => {
    const at = (total * n) / (count - 1);
    while (i < stroke.length - 1 && lengths[i] < at) i++;
    const t = (at - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    const [ax, ay] = stroke[i - 1], [bx, by] = stroke[i];
    return [ax + (bx - ax) * t, ay + (by - ay) * t];
  });
}

/** Average distance from each point of a to the nearest of b */
function oneWay(a, b) {
  let total = 0;
  for (const [ax, ay] of a) {
    let best = Infinity;
    for (const [bx, by] of b) {
      const d = (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
      if (d < best) best = d;
    }
    total += Math.sqrt(best);
  }
  return total / a.length;
}

export const distance = (a, b) => Math.max(oneWay(a, b), oneWay(b, a));

/** How much of a stroke touches existing ink, from 0 to 1 */
const crossing = (stroke, ink) =>
  stroke.filter(([x, y]) =>
    ink.some(([ix, iy]) => Math.hypot(x - ix, y - iy) < 0.09),
  ).length / stroke.length;

/** Left, top, right and bottom */
function edges(stroke) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of stroke) {
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], y);
  }
  return box;
}

/** Whether two strokes are level with each other, one on each side */
const paired = (a, b) =>
  a.cx < b.cx - 0.12 &&
  Math.abs(a.cx + b.cx) < 0.5 &&
  Math.abs(a.cy - b.cy) < 0.22;

export const describe = (stroke) => {
  const [l, t, r, b] = edges(stroke);
  return { l, t, r, b, w: r - l, h: b - t, cx: (l + r) / 2, cy: (t + b) / 2 };
};

const inside = ({ cx, cy }, { l, t, r, b, w, h }) =>
  w > 0.08 && h > 0.08 && cx > l && cx < r && cy > t && cy < b;

const isFlat = ({ w, h }) => w > 0.12 && w > h * 1.2;

/** Whether a pair is close together, with a taller and wider one above it */
const areNostrils = (a, b, boxes) =>
  b.cx - a.cx < 0.5 &&
  boxes.some(
    (c) =>
      c.cx < a.cx &&
      isTaller(c, a) &&
      boxes.some((d) => d.cx > b.cx && isTaller(d, b) && paired(c, d)),
  );

const isTaller = (above, box) =>
  above.cy < box.cy - 0.1 && above.h > 0.12 && above.h > box.h;

/** Which part of a whole face each stroke is, or null if it's hard to say */
export function partsOf(strokes) {
  const boxes = strokes.map(describe);
  let eyes = null;
  for (const a of boxes) {
    for (const b of boxes) {
      if (!paired(a, b) || a.cx > 0 || b.cx < 0) continue;
      if ([a, b].some(({ w, h, cy }) => w > 0.75 || h > 0.7 || cy > 0.2)) continue;
      // pupils go with the eye around them
      if ([a, b].some((e) => boxes.some((o) => o !== e && inside(e, o)))) continue;
      const odds =
        Math.abs(a.cy - b.cy) +
        Math.abs(a.cx + b.cx) +
        Math.abs(a.w - b.w) +
        Math.abs(a.h - b.h) -
        // a flat pair above the eyes is eyebrows
        (a.cy + b.cy) +
        (areNostrils(a, b, boxes) ? 3 : 0);
      if (!eyes || odds < eyes.odds) eyes = { odds, pair: [a, b] };
    }
  }
  const eyeLine = eyes ? (eyes.pair[0].cy + eyes.pair[1].cy) / 2 : -1;
  const isBrow = (box) => isFlat(box) && box.cy < eyeLine;
  const isLow = (box) => box.cy > 0.2 && box.w > 0.3;
  // a frown can be higher up, but it's much wider than a nose. If there's a
  // mouth as well, it's only part of that if they touch.
  const isFrown = (box, i) =>
    eyes &&
    box.cy > eyeLine + 0.25 &&
    box.w > 0.5 &&
    box.w > box.h * 1.8 &&
    boxes.every((o, j) => o === box || !isLow(o) || gapBetween(strokes[i], strokes[j]) < 0.12);
  return boxes.map((box, i) => {
    if (eyes?.pair.includes(box)) return "eye";
    if (eyes?.pair.some((eye) => inside(box, eye))) return "pupil";
    // one on its own is probably something else
    if (boxes.some((o) => isBrow(box) && isBrow(o) && (paired(box, o) || paired(o, box)))) {
      return "brow";
    }
    if (isLow(box) || isFrown(box, i)) return "mouth";
    // small ones count too, if they're too low to be a nose
    if (box.cy > 0.38 && Math.abs(box.cx) < 0.25) return "mouth";
    return Math.abs(box.cx) < 0.2 && box.cy > eyeLine + 0.08 ? "nose" : null;
  });
}

const DOT = 0.16;

/** Which of the player's strokes are dots that are meant to be eyes */
export function dottedEyes(ink) {
  const boxes = ink.map(describe);
  const dots = boxes.filter(
    (box) =>
      Math.max(box.w, box.h) < DOT &&
      box.cy < 0.35 &&
      !boxes.some((other) => other !== box && inside(box, other)),
  );
  // two level dots are eyes wherever they are, and one is if it's off to a side
  const pair = dots.flatMap((a) =>
    dots.filter((b) => paired(a, b)).map((b) => [a, b]),
  )[0];
  const eyes = pair ?? dots.filter(({ cx, cy }) => Math.abs(cx) > 0.1 && cy < 0.2);
  return boxes.map((box) => eyes.includes(box));
}

/** A quick guess at the fit, to rule out most faces */
function roughCost(inkEdges, isEye, { edges, parts }) {
  let cost = 0;
  for (let i = 0; i < inkEdges.length; i++) {
    const a = inkEdges[i];
    let best = Infinity;
    for (let f = 0; f < edges.length; f++) {
      if (isEye[i] && parts[f] !== "eye") continue;
      const b = edges[f];
      let d = 0;
      for (let n = 0; n < 4; n++) d += Math.abs(a[n] - b[n]);
      if (d < best) best = d;
    }
    // some faces have no obvious eyes
    cost += Math.min(best, 4);
  }
  return cost;
}

export function unpack(buffer) {
  const data = new Int8Array(buffer);
  const faces = [];
  for (let i = 0; i < data.length; ) {
    const strokes = [];
    for (let n = data[i++]; n > 0; n--) {
      const stroke = [];
      for (let p = data[i++]; p > 0; p--) {
        stroke.push([data[i++] / 127, data[i++] / 127]);
      }
      strokes.push(stroke);
    }
    faces.push({
      strokes,
      samples: strokes.map((s) => resample(s)),
      edges: strokes.map(edges),
      parts: partsOf(strokes),
    });
  }
  return faces;
}

/**
 * Pairs up the ink with the strokes of a face, closest first. Returns how bad
 * the fit is, and the strokes that are left to draw.
 */
export function fit(ink, face) {
  const isEye = dottedEyes(ink);
  const pairs = [];
  ink.forEach((stroke, i) =>
    face.samples.forEach((other, f) => {
      if (isEye[i] && face.parts[f] !== "eye") return;
      pairs.push({ i, f, d: distance(stroke, other) });
    }),
  );
  pairs.sort((a, b) => a.d - b.d);
  const inked = new Set(), used = new Set();
  let cost = 0;
  for (const { i, f, d } of pairs) {
    if (inked.has(i) || used.has(f)) continue;
    inked.add(i);
    used.add(f);
    cost += d;
  }
  // a lone dot should get another small eye to go with it
  if (isEye.filter(Boolean).length === 1) {
    const other = face.parts.findIndex((part, f) => part === "eye" && !used.has(f));
    if (other >= 0) {
      const { w, h } = describe(face.strokes[other]);
      cost += Math.max(w, h) * 0.5;
    }
  }
  // more ink than the face has strokes
  cost += (ink.length - inked.size) * 0.5;

  const all = ink.flat();
  const rest = face.strokes.filter((_, f) => {
    if (used.has(f)) return false;
    // specks and lashes look like extra eyes next to a dot
    if (isEye.includes(true) && !face.parts[f] && describe(face.strokes[f]).cy < 0.1) {
      return false;
    }
    if (oneWay(face.samples[f], all) <= OVERLAP) {
      cost += 0.1;
      return false;
    }
    cost += 0.4 * crossing(face.samples[f], all);
    return true;
  });
  // it's more fun if there's something left to do
  if (rest.length === 0) cost += 0.4;
  else if (rest.length === 1 && ink.length < 3) cost += 0.1;
  const parts = rest.map((stroke) => face.parts[face.strokes.indexOf(stroke)]);
  return { cost: cost / ink.length, rest, parts };
}

/** The best few ways to finish the ink, best first */
export function matches(ink, faces, count = 12) {
  const samples = ink.map((s) => resample(s));
  const inkEdges = samples.map(edges);
  const isEye = dottedEyes(ink);
  return faces
    .map((face) => ({ face, rough: roughCost(inkEdges, isEye, face) }))
    .sort((a, b) => a.rough - b.rough)
    .slice(0, SHORTLIST)
    .map(({ face }) => face)
    .map((face) => fit(samples, face))
    .sort((a, b) => a.cost - b.cost)
    .slice(0, count);
}

/** Fits worse than this aren't worth adding to */
const WORST = 0.3;

/** What's wrong with a whole face, if anything */
export function faultsIn(strokes) {
  const parts = partsOf(strokes);
  const count = (part) => parts.filter((one) => one === part).length;
  const faults = [];
  if (count("eye") !== 2) faults.push("eyes");
  if (count("mouth") === 0) faults.push("no mouth");
  if (count("mouth") > 3) faults.push("too many mouths");
  if (count("nose") > 3) faults.push("too many noses");
  if (count(null) > 1) faults.push("stray lines");
  if (strokes.some((stroke) => stroke.some((point) => Math.hypot(...point) > 1))) faults.push("off the edge");
  return faults;
}

/** Whether two lines cross each other */
function cross(a, b, c, d) {
  const side = ([px, py], [qx, qy], [rx, ry]) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}
const areCrossed = (one, other) =>
  one.some((p, i) => i > 0 && other.some((q, j) => j > 0 && cross(one[i - 1], p, other[j - 1], q)));

/** Whether a stroke turns right back on itself */
function doublesBack(stroke) {
  for (let i = 1; i < stroke.length - 1; i++) {
    const [[ax, ay], [bx, by], [cx, cy]] = stroke.slice(i - 1, i + 2);
    const before = Math.hypot(bx - ax, by - ay), after = Math.hypot(cx - bx, cy - by);
    if (before < 0.08 || after < 0.08) continue;
    if ((bx - ax) * (cx - bx) + (by - ay) * (cy - by) < -0.8 * before * after) return true;
  }
  return false;
}

/** How close the nearest points of two lines are */
function gapBetween(one, other) {
  const [a, b] = [one, other].map((stroke) => resample(stroke, 40));
  return Math.min(...a.flatMap(([x, y]) => b.map(([ox, oy]) => Math.hypot(x - ox, y - oy))));
}
/** Closer than this looks like they're joined together */
const TOUCHING = 0.1;
/** A nose can sit closer to the mouth than to an eye */
const TOUCHING_MOUTH = 0.06;

/** Whether a line goes round far enough to have something inside it, and isn't just an arch or a wave */
const isRound = (stroke) => windingOf(stroke) > 2.4;

/** How long a line is, next to its size. It's 1 for a straight line, about 3 for a circle, and more for a star. */
function windingOf(stroke) {
  const { w, h } = describe(stroke);
  const length = stroke.reduce((sum, [x, y], i) => (i ? sum + Math.hypot(x - stroke[i - 1][0], y - stroke[i - 1][1]) : 0), 0);
  return length / (Math.max(w, h) || 1);
}

/** Whether what's been added to the ink is tangled up, or has a nose that's too big. Some real doodles are, but not many. */
export function isUntidy(ink, rest) {
  const all = [...ink, ...rest];
  const parts = partsOf(all), boxes = all.map(describe);
  return rest.some((stroke, n) => {
    const i = ink.length + n;
    const part = parts[i], { w, h, b } = boxes[i];
    if (part === "nose" && (h > 0.6 || w > 0.5)) return true;
    if ((part === "nose" || part === "mouth") && doublesBack(stroke)) return true;
    if (part === "mouth" && parts.some((other, j) => other === "nose" && boxes[j].b > b)) return true;
    const isBelow = part === "nose" || part === "mouth";
    if (isBelow && all.some((other, j) => parts[j] === "eye" && gapBetween(stroke, other) < TOUCHING)) return true;
    const other = { nose: "mouth", mouth: "nose" }[part];
    if (other && all.some((line, j) => parts[j] === other && gapBetween(stroke, line) < TOUCHING_MOUTH)) return true;
    if (part === "pupil") {
      const holder = all.find((_, j) => parts[j] === "eye" && inside(boxes[i], boxes[j]));
      if (holder && !isRound(holder)) return true;
    }
    // parts of the same thing can touch
    return all.some(
      (other, j) => part !== "pupil" && parts[j] !== "pupil" && parts[j] !== part && areCrossed(stroke, other),
    );
  });
}

/** Whether two lists of strokes would look about the same */
export const areAlike = (some, others) =>
  some.length === others.length &&
  some.every((stroke) => others.some((other) => distance(resample(stroke), resample(other)) < 0.1));

/** How different the shapes of two eyes are, if they were the same size. They can be the same way round or a mirror image. */
function shapeGap(one, other) {
  const [mine, normal, mirrored] = [[one, 1], [other, 1], [other, -1]].map(([stroke, flip]) => {
    const { cx, cy, w, h } = describe(stroke);
    const size = Math.max(w, h) || 1;
    return resample(stroke, 30).map(([x, y]) => [((x - cx) / size) * flip, (y - cy) / size]);
  });
  return Math.min(distance(mine, normal), distance(mine, mirrored));
}

const isDotted = ({ w, h }) => Math.max(w, h) < DOT;

/** How badly two eyes go together */
function mismatch(one, other) {
  const [a, b] = [one, other].map(describe);
  const apart = Math.abs(a.w - b.w) + Math.abs(a.h - b.h) + Math.abs(a.cy - b.cy);
  if (isDotted(a) && isDotted(b)) return apart;
  // nothing else goes with a dot
  if (isDotted(a) || isDotted(b)) return apart + 1;
  const [mine, theirs] = [one, other].map(windingOf);
  return apart + 2 * shapeGap(one, other) + 0.6 * Math.abs(Math.log(mine / theirs));
}

/** The eye that a finish adds to go with one of the player's, and how badly it matches */
function mismatchIn(ink, { rest, parts }) {
  const added = rest.filter((_, i) => parts[i] === "eye");
  if (added.length !== 1) return null;
  const mine = ink[partsOf([...ink, ...rest]).indexOf("eye")];
  return mine ? mismatch(mine, added[0]) : null;
}

/** Any worse than this and it's better to copy the player's eye */
export const WORST_MATCH = 0.32;

/** A mirror image of the player's only eye, as if it was drawn by hand, or null if there isn't one */
export function twinOf(ink, random = Math.random) {
  const boxes = ink.map(describe);
  const eyes = ink.filter((stroke, i) => {
    const { w, h, cx, cy } = boxes[i];
    return Math.abs(cx) > 0.12 && cy < 0.1 && Math.max(w, h) < 0.7 && !boxes.some((o) => o !== boxes[i] && inside(boxes[i], o));
  });
  if (eyes.length !== 1 || partsOf(ink).includes("eye")) return null;
  const { cx, cy, w, h } = describe(eyes[0]);
  const vary = (most) => (random() * 2 - 1) * most;
  const turn = vary(0.1), wide = 1 + vary(0.08), tall = 1 + vary(0.08), start = random() * 6;
  const wobble = Math.max(w, h) * 0.03;
  const twin = eyes[0].map(([x, y], i) => {
    const at = i / eyes[0].length;
    const [dx, dy] = [(cx - x) * wide, (y - cy) * tall];
    return [
      -cx + dx * Math.cos(turn) - dy * Math.sin(turn) + wobble * Math.sin(start + 9 * at),
      cy + dx * Math.sin(turn) + dy * Math.cos(turn) + wobble * Math.cos(start + 11 * at),
    ];
  });
  const isPair = partsOf([...ink, twin]).at(-1) === "eye";
  return isPair ? Object.assign(twin, { isTwin: true }) : null;
}

/**
 * The same finishes, with the best match first if there's one eye that needs
 * another. If none are any good, the first gets a copy of the player's eye.
 */
export function matchEyes(ink, finishes) {
  const sorted = sortByEyes(ink, finishes);
  const [best] = sorted;
  const score = best ? mismatchIn(ink, best) : null;
  if (score !== null && score <= WORST_MATCH) return sorted;
  const twin = twinOf(ink);
  if (!twin) return sorted;
  if (score === null) return [{ rest: [twin], parts: ["eye"], isPartial: true }, ...sorted];
  const rest = best.rest.map((stroke, i) => (best.parts[i] === "eye" ? twin : stroke));
  return [{ rest, parts: best.parts }, ...sorted];
}

function sortByEyes(ink, finishes) {
  const scores = new Map(finishes.map((finish) => [finish, mismatchIn(ink, finish) ?? Infinity]));
  // taking one infinity from another isn't a number
  return [...finishes].sort((a, b) => (scores.get(a) === scores.get(b) ? 0 : scores.get(a) - scores.get(b)));
}

/** Whether there's one eye that needs another */
export const isOneEyed = (ink, finishes) =>
  !partsOf(ink).includes("eye") && finishes.some((finish) => mismatchIn(ink, finish) !== null);

export const nextStrokes = (ink, faces) =>
  nextFrom(ink, matches(ink, faces, 24).filter(({ cost }) => cost <= WORST));

/**
 * Different strokes to add next when taking turns, out of some ways to finish
 * the face, best first. There are none if the face looks finished.
 */
export function nextFrom(ink, finishes) {
  const has = partsOf(ink);
  // one of everything is plenty, and so are no stray marks at all
  const eyeBoxes = ink.filter((stroke, i) => has[i] === "eye" && isRound(stroke)).map(describe);
  const isSpare = (part, stroke) => {
    if (part !== "pupil") return !part || has.includes(part);
    const pupil = describe(stroke);
    return !eyeBoxes.some(
      (eye) => inside(pupil, eye) && pupil.w < eye.w * 0.6 && pupil.h < eye.h * 0.6,
    );
  };
  const strokes = [];
  for (const { rest, parts } of finishes) {
    const wanted = rest.filter((_, i) => !isSpare(parts[i], rest[i]));
    if (wanted.length === 0) continue;
    // all that's missing is a nose, so that's better than eyebrows
    const isNoseless = has.includes("eye") && has.includes("mouth") && !has.includes("nose");
    const nose = isNoseless && rest.find((_, i) => parts[i] === "nose");
    // a lone eye wants the other one before anything else
    const eyes = rest.filter((_, i) => parts[i] === "eye" && !has.includes("eye"));
    const stroke = eyes.length === 1 ? eyes[0] : nose || wanted[0];
    const isNew = strokes.every(
      (other) => distance(resample(stroke), resample(other)) > 0.1,
    );
    if (isNew) strokes.push(stroke);
  }
  return strokes;
}

/** Averages out the wobbles and corners, but keeps the ends where they are */
export function smooth(stroke) {
  let points = stroke;
  for (let pass = 0; pass < 2 && points.length > 2; pass++) {
    const next = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1], [bx, by] = points[i];
      next.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25]);
      next.push([ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    next.push(points.at(-1));
    points = next;
  }
  const { worn, paint, behind } = stroke;
  return Object.assign(points, { worn, paint, behind });
}

const average = (list) => list.reduce((sum, n) => sum + n, 0) / list.length;

/** How someone looks, going by their mouth: happy, sad, surprised, or flat for anything else */
export function moodOf(ink) {
  const parts = partsOf(ink);
  const wide = (stroke) => Math.max(...stroke.map(([x]) => x)) - Math.min(...stroke.map(([x]) => x));
  // teeth and so on don't count
  const [mouth] = ink.filter((_, i) => parts[i] === "mouth").sort((a, b) => wide(b) - wide(a));
  if (!mouth) return "flat";
  const w = wide(mouth);
  const ys = mouth.map(([, y]) => y);
  const t = Math.min(...ys), h = Math.max(...ys) - t;
  if (Math.max(w, h) < 0.13) return "surprised";
  // slow parts of a line have more points, which would count for too much
  const line = resample(mouth, 61);
  const [first, last] = [line[0], line.at(-1)];
  const isLoop = Math.hypot(first[0] - last[0], first[1] - last[1]) < Math.max(w, h) * 0.35;
  if (!isLoop) {
    // whether the middle hangs down below the ends, or the other way round
    const bend = average(line.slice(22, 39).map(([, y]) => y)) - (first[1] + last[1]) / 2;
    return bend > w * 0.1 ? "happy" : bend < -w * 0.1 ? "sad" : "flat";
  }
  // the same, but with the middle of the gap between the lips
  const l = Math.min(...line.map(([x]) => x));
  const middleAt = (across) => {
    const some = line.filter(([x]) => Math.abs(x - l - w * across) < w * 0.1).map(([, y]) => y);
    return some.length > 0 ? (Math.min(...some) + Math.max(...some)) / 2 : t + h / 2;
  };
  const bend = middleAt(0.5) - (middleAt(0.08) + middleAt(0.92)) / 2;
  if (w > h * 1.2 && Math.abs(bend) > w * 0.045) return bend > 0 ? "happy" : "sad";
  return h > w * 0.35 ? "surprised" : "flat";
}
