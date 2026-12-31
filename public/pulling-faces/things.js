// Drawings of things that players have asked for, which they can drag about.
import { smooth } from "./match.js";
import { COLOURS, RAINBOW } from "./props.js";

/** Half of the longest side, where the body is a circle of radius 1. Each thing can be bigger or smaller than this. */
const SIZE = 0.5;
/** They're smaller than the fella, so they need a finer pen */
const PEN = 0.045;

/** How much space to leave around one */
const MARGIN = 0.1;
/** How small one can get when it's a squeeze, and how small the fella can */
const SQUEEZE = [1, 0.8, 0.62, 0.48];
const LEAST = 0.55;

/** Strokes from the model, resized to fit and with [0, 0] in the middle */
export function sized(strokes) {
  const xs = strokes.flat().map(([x]) => x), ys = strokes.flat().map(([, y]) => y);
  const [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = (2 * SIZE) / Math.max(r - l, b - t, 0.01);
  return strokes.map((stroke) => stroke.map(([x, y]) => [(x - (l + r) / 2) * scale, (y - (t + b) / 2) * scale]));
}

/** For finding the inside of a drawing: how many squares across, and how big they are */
const GRID = 128;
const SQUARE = (2 * SIZE + 0.4) / GRID;
/** Gaps up to twice this wide count as closed */
const GAP = 0.05;
const insides = new WeakMap();

const lengthOf = (stroke) =>
  stroke.reduce((sum, [x, y], i) => (i ? sum + Math.hypot(x - stroke[i - 1][0], y - stroke[i - 1][1]) : 0), 0);

/** With a line across the ends, if it's an outline that was left open, like the bottom of a cactus */
function closed(stroke) {
  const [first, last] = [stroke[0], stroke.at(-1)];
  const isOpen = Math.hypot(first[0] - last[0], first[1] - last[1]) < lengthOf(stroke) * 0.3;
  return isOpen && lengthOf(stroke) > 0.5 ? [stroke, [last, first]] : [stroke];
}

/**
 * Which squares are inside a drawing, whatever order its lines were drawn in.
 * Everything's fair game until it's been reached from the outside.
 */
function insideOf(drawing) {
  if (insides.has(drawing)) return insides.get(drawing);
  const reach = Math.ceil(GAP / SQUARE);
  /** Marks a circle of squares around one */
  const blob = (squares, column, row) => {
    for (let r = -reach; r <= reach; r++) {
      for (let c = -reach; c <= reach; c++) {
        const isNear = Math.hypot(r, c) * SQUARE <= GAP;
        if (isNear && column + c >= 0 && column + c < GRID && row + r >= 0 && row + r < GRID) {
          squares[(row + r) * GRID + column + c] = 1;
        }
      }
    }
  };
  const lines = new Uint8Array(GRID * GRID);
  const toSquare = (n) => Math.floor(n / SQUARE + GRID / 2);
  for (const stroke of drawing.flatMap((stroke) => closed(smooth(stroke)))) {
    stroke.forEach(([x, y], i) => {
      const [fromX, fromY] = stroke[Math.max(i - 1, 0)];
      const count = Math.ceil(Math.hypot(x - fromX, y - fromY) / SQUARE) || 1;
      for (let n = 1; n <= count; n++) {
        blob(lines, toSquare(fromX + ((x - fromX) * n) / count), toSquare(fromY + ((y - fromY) * n) / count));
      }
    });
  }
  const outside = new Uint8Array(GRID * GRID);
  const queue = [0];
  outside[0] = 1;
  while (queue.length > 0) {
    const at = queue.pop(), column = at % GRID;
    for (const next of [column > 0 ? at - 1 : -1, column < GRID - 1 ? at + 1 : -1, at - GRID, at + GRID]) {
      if (next < 0 || next >= outside.length || outside[next] || lines[next]) continue;
      outside[next] = 1;
      queue.push(next);
    }
  }
  // the lines were thickened to close the gaps, so the outside comes back in to the middle of them
  const spread = new Uint8Array(GRID * GRID);
  for (let at = 0; at < spread.length; at++) {
    const column = at % GRID;
    if (!outside[at]) continue;
    // only its edge can reach anything new
    const isEdge = [at - 1, at + 1, at - GRID, at + GRID].some((next) => outside[next] === 0);
    if (isEdge) blob(spread, column, Math.floor(at / GRID));
    else spread[at] = 1;
  }
  const inside = spread.map((n) => 1 - n);
  insides.set(drawing, inside);
  return inside;
}

/** Gaps in a line up to twice this wide don't join the areas on either side of it */
const LEAK = 0.022;
/** An area goes over to one colour if it's at least this much of it already */
const MOSTLY = 0.62;

/**
 * Which area each square inside a drawing belongs to, counting from 1, where
 * the lines are what's between them.
 */
function areasOf(drawing) {
  const inside = insideOf(drawing);
  const walls = new Uint8Array(GRID * GRID);
  const reach = Math.ceil(LEAK / SQUARE);
  const toSquare = (n) => Math.floor(n / SQUARE + GRID / 2);
  for (const stroke of drawing.map(smooth)) {
    stroke.forEach(([x, y], i) => {
      const [fromX, fromY] = stroke[Math.max(i - 1, 0)];
      const count = Math.ceil(Math.hypot(x - fromX, y - fromY) / SQUARE) || 1;
      for (let n = 1; n <= count; n++) {
        const column = toSquare(fromX + ((x - fromX) * n) / count), row = toSquare(fromY + ((y - fromY) * n) / count);
        for (let r = -reach; r <= reach; r++) {
          for (let c = -reach; c <= reach; c++) {
            if (Math.hypot(r, c) * SQUARE <= LEAK) walls[(row + r) * GRID + column + c] = 1;
          }
        }
      }
    });
  }
  const areas = new Uint16Array(GRID * GRID);
  const beside = (at) => [at - 1, at + 1, at - GRID, at + GRID];
  let count = 0;
  let edge = [];
  for (let start = 0; start < areas.length; start++) {
    if (!inside[start] || walls[start] || areas[start]) continue;
    areas[start] = ++count;
    const queue = [start];
    while (queue.length > 0) {
      const at = queue.pop();
      edge.push(at);
      for (const next of beside(at)) {
        if (!inside[next] || walls[next] || areas[next]) continue;
        areas[next] = count;
        queue.push(next);
      }
    }
  }
  // then they grow until they meet in the middle of the lines
  while (edge.length > 0) {
    const grown = [];
    for (const at of edge) {
      for (const next of beside(at)) {
        if (!inside[next] || areas[next]) continue;
        areas[next] = areas[at];
        grown.push(next);
      }
    }
    edge = grown;
  }
  return areas;
}

/** The inside of a drawing as an SVG path for each colour. `colourOf` gets told which square it is. */
function fillsOf(drawing, colourOf) {
  const inside = insideOf(drawing);
  const to3 = (n) => +n.toFixed(3);
  const paths = new Map();
  for (let row = 0; row < GRID; row++) {
    for (let from = 0; from < GRID; from++) {
      const start = row * GRID + from;
      if (!inside[start]) continue;
      const colour = colourOf(start, row);
      let to = from;
      while (to < GRID && inside[row * GRID + to] && colourOf(row * GRID + to, row) === colour) to++;
      const [x, y] = [from - GRID / 2, row - GRID / 2].map((n) => to3(n * SQUARE));
      const wide = to3((to - from) * SQUARE);
      // a bit bigger than it needs to be, so that there aren't lines between them
      const over = inside[row * GRID + to] ? to3(SQUARE * 0.3) : 0;
      paths.set(colour, `${paths.get(colour) ?? ""}M${x} ${y}h${to3(wide + over)}v${to3(SQUARE * 1.3)}h${-to3(wide + over)}z`);
      from = to - 1;
    }
  }
  return [...paths].map(([colour, path]) => ({ colour, path }));
}

/** Colours in each area as whichever half it's mostly in, so that the colours change at the lines */
function halvesOf(drawing, [above, below, expected], split) {
  const areas = areasOf(drawing);
  const middle = split / SQUARE + GRID / 2;
  const ys = drawing.flat().map(([, y]) => y);
  const top = Math.min(...ys), tall = Math.max(...ys) - top || 1;
  const about = new Map();
  areas.forEach((area, at) => {
    const row = Math.floor(at / GRID);
    const found = about.get(area) ?? { total: 0, higher: 0, first: row };
    found.total++;
    if (row < middle) found.higher++;
    found.last = row;
    about.set(area, found);
  });
  const colours = new Map();
  for (const [area, { total, higher, first, last }] of about) {
    const [from, to] = [first, last].map((row) => ((row - GRID / 2) * SQUARE - top) / tall);
    const share = higher / total;
    // null is for when there isn't a line between them, such as a balloon and its basket in one go
    if (area === 0 || (from < 0.2 && to > 0.8)) colours.set(area, null);
    else if (from < 0.25 && to < expected + 0.3) colours.set(area, above);
    else colours.set(area, share >= MOSTLY ? above : share <= 1 - MOSTLY ? below : null);
  }
  return fillsOf(drawing, (at, row) => colours.get(areas[at]) ?? (row < middle ? above : below));
}

/**
 * Where one colour changes to another: the line that goes across furthest, near
 * to where it should be. If there's a rim, `isRimmed` is for the top of it.
 */
function splitOf(drawing, expected, isRimmed) {
  const ys = drawing.flat().map(([, y]) => y);
  const top = Math.min(...ys), tall = Math.max(...ys) - top;
  const rows = new Array(24).fill(0);
  for (const stroke of drawing) {
    stroke.slice(1).forEach(([x, y], i) => {
      const [fromX, fromY] = stroke[i];
      const at = ((y + fromY) / 2 - top) / (tall || 1);
      // slopes don't count for much
      const across = Math.abs(x - fromX) - Math.abs(y - fromY);
      if (across > 0) rows[Math.min(Math.floor(at * 24), 23)] += across;
    });
  }
  let best = null;
  rows.forEach((across, row) => {
    const at = (row + 0.5) / 24;
    if (Math.abs(at - expected) < 0.2 && across > (best?.across ?? 0.12)) best = { at, across };
  });
  if (best && isRimmed) {
    const isNear = (row) => Math.abs((row + 0.5) / 24 - expected) < 0.2 && (row + 0.5) / 24 > best.at - 0.17;
    const rim = rows.findIndex((across, row) => isNear(row) && across > best.across * 0.55);
    // just above it, so that the rim's all on one side
    return top + (tall * rim) / 24;
  }
  return top + tall * (best?.at ?? expected);
}

/** The biggest arch in a drawing of a rainbow, if there is one */
function archOf(drawing) {
  const wide = (stroke) => Math.max(...stroke.map(([x]) => x)) - Math.min(...stroke.map(([x]) => x));
  const [arch] = [...drawing].sort((a, b) => wide(b) - wide(a));
  const [first, last] = [arch[0], arch.at(-1)];
  const top = Math.min(...arch.map(([, y]) => y)), foot = Math.max(first[1], last[1]);
  const isArch = Math.abs(first[0] - last[0]) > wide(arch) * 0.6 && wide(arch) > SIZE && foot - top > wide(arch) * 0.2;
  return isArch ? smooth(arch) : null;
}

/** Stripes that follow the arch, and a line along either side */
function stripesOf(arch) {
  const middle = [(arch[0][0] + arch.at(-1)[0]) / 2, Math.max(arch[0][1], arch.at(-1)[1])];
  const at = (by) => arch.map((point) => point.map((n, k) => middle[k] + (n - middle[k]) * by));
  const thick = 0.12;
  const stripes = RAINBOW.map((colour, i) => Object.assign(at(1 - thick * (i + 0.5)), { colour, pen: thick * SIZE * 1.15 }));
  return [...stripes, at(1), at(1 - thick * RAINBOW.length)];
}

/** What to draw for a thing, before it's been put anywhere: its lines, and how to colour in the inside */
export function lookOf(word, drawing) {
  const arch = word === "rainbow" ? archOf(drawing) : null;
  if (arch) return { lines: stripesOf(arch), fills: [] };
  const lines = drawing.map(smooth);
  const [colour = null, below, expected] = COLOURS[word] ?? [];
  if (word === "rainbow") {
    // some are more of a hill, so those get straight stripes
    const ys = drawing.flat().map(([, y]) => y);
    const top = Math.min(...ys), tall = Math.max(...ys) - top || 1;
    const stripeAt = (row) => Math.floor((((row - GRID / 2) * SQUARE - top) / tall) * RAINBOW.length);
    return { lines, fills: fillsOf(drawing, (_, row) => RAINBOW[Math.min(Math.max(stripeAt(row), 0), RAINBOW.length - 1)]) };
  }
  if (below) return { lines, fills: halvesOf(drawing, [colour, below, expected], splitOf(drawing, expected, word === "house plant")) };
  return { lines, fills: fillsOf(drawing, () => colour) };
}
const looks = new WeakMap();

/**
 * `drawing` is from sized(). Each one's a new layer, so that undo still has the
 * old ones. `angle` is clockwise, and `isProp` is whether the pen thought of it.
 */
export function thingAt({ id, word, drawing, size, angle = 0, isProp = false, chain = id }, [x, y]) {
  if (!looks.has(drawing)) looks.set(drawing, lookOf(word, drawing));
  const { lines, fills } = looks.get(drawing);
  // finer for small ones, but not so fine that they look faint
  const pen = PEN * Math.min(size, 1) ** 0.5;
  const reach = reachOfThing({ drawing, size });
  const cos = Math.cos(angle) * size, sin = Math.sin(angle) * size;
  const put = ([px, py]) => [x + px * cos - py * sin, y + px * sin + py * cos];
  const strokes = lines.map((line) =>
    Object.assign(line.map(put), {
      worn: true,
      thing: id,
      pen: line.pen ? line.pen * size : pen,
      colour: line.colour ?? null,
      round: { x, y, reach },
    }),
  );
  // it gets coloured in once it's all there
  const inside = fills.map(({ colour, path }) => {
    const placed = new Path2D();
    placed.addPath(new Path2D(path), new DOMMatrix([cos, sin, -sin, cos, x, y]));
    return { colour, path: placed };
  });
  Object.assign(strokes[0], { inside, count: strokes.length });
  return { thing: { id, word, drawing, size, angle, isProp, chain, x, y }, strokes };
}

/**
 * Somewhere that isn't taken, as `{ at, size }`, or null if it's too crowded.
 * It might have to be smaller than it was going to be. `taken` is boxes, as in
 * the middle and then half the width and height. `radiusFor` says how big the
 * fella would be if everything went this far across and up.
 */
export function freeSpot(taken, wanted, radiusFor, random = Math.random) {
  const most = [0, 1].map((n) => Math.max(...taken.map((box) => Math.abs(box[n]) + box[n + 2])));
  const before = radiusFor(0, 0);
  for (const squeeze of SQUEEZE) {
    const size = wanted * squeeze, half = SIZE * size;
    const far = most.map((n) => n + half * 2 + MARGIN * 2);
    let best = null;
    for (let x = -far[0]; x <= far[0]; x += 0.1) {
      for (let y = -far[1]; y <= far[1]; y += 0.1) {
        const isTaken = taken.some(
          ([cx, cy, w, h]) => Math.abs(x - cx) < w + half + MARGIN && Math.abs(y - cy) < h + half + MARGIN,
        );
        if (isTaken) continue;
        const left = radiusFor(Math.max(most[0], Math.abs(x) + half), Math.max(most[1], Math.abs(y) + half)) / before;
        if (left < LEAST) continue;
        // close by, without shrinking the fella, and leaving room for a hat
        const cost = Math.hypot(x, y - 0.15) - left * 5 + (y < -0.9 ? 0.5 : 0) + random() * 0.15;
        if (!best || cost < best.cost) best = { at: [x, y], size, cost };
      }
    }
    if (best) return best;
  }
  return null;
}

/** How far it goes from its middle, whichever way round it is */
export const reachOfThing = ({ drawing, size }) =>
  Math.max(...drawing.flat().map(([x, y]) => Math.hypot(x, y))) * size + PEN;

/** How much room it takes up either side of its middle */
export function halfOf({ thing: { drawing, size, angle } }) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const points = drawing.flat().map(([x, y]) => [x * cos - y * sin, x * sin + y * cos]);
  return [0, 1].map((n) => Math.max(...points.map((point) => Math.abs(point[n]))) * size + PEN);
}

function gap([x, y], [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.min(Math.max(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0), 1);
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}

/**
 * Whether a point's on a thing. Over the fella that only means its lines and
 * anything solid, so there's still room to draw around it.
 */
export function isOn(point, layer, reach, isOverBody) {
  const { x, y, size, angle } = layer.thing;
  const [w, h] = halfOf(layer);
  if (Math.abs(point[0] - x) > w + reach || Math.abs(point[1] - y) > h + reach) return false;
  if (!isOverBody) return true;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const [dx, dy] = [point[0] - x, point[1] - y];
  const [column, row] = [dx * cos + dy * sin, dy * cos - dx * sin].map((n) => Math.floor(n / (SQUARE * size) + GRID / 2));
  const isOnGrid = column >= 0 && column < GRID;
  if (isOnGrid && insideOf(layer.thing.drawing)[row * GRID + column]) return true;
  return layer.strokes.some((stroke) => stroke.some((end, i) => gap(point, stroke[Math.max(i - 1, 0)], end) < reach));
}
