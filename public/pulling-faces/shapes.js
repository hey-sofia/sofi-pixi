// Bodies to draw on. They're all about the size of a circle of radius 1, with
// room for a face around the middle.
import { BODIES } from "./bodies.js";
import { soften } from "./lines.js";
import { smooth } from "./match.js";

class Shape {
  /** `path` is a line that ends about where it started */
  constructor(name, path) {
    const furthest = Math.max(...path.flat().map(Math.abs));
    // anything with parts that stick out has to be a bit smaller
    Object.assign(this, { name, path, size: Math.min(1.2 / furthest, 1) });
    this.edges = path.map((point, i) => [point, path[(i + 1) % path.length]]);
    // where a hat would go, rather than the tip of anything off to one side
    this.top = Math.min(...path.filter(([x]) => Math.abs(x) < 0.4).map(([, y]) => y));
  }

  /** How far the edge is from the middle, in the direction of a point */
  reach([x, y]) {
    const length = Math.hypot(x, y) || 1;
    const dx = x / length, dy = y / length;
    let nearest = Infinity;
    for (const [[ax, ay], [bx, by]] of this.edges) {
      const ex = bx - ax, ey = by - ay;
      const cross = dx * ey - dy * ex;
      if (Math.abs(cross) < 1e-9) continue;
      const far = (ax * ey - ay * ex) / cross;
      const along = (ax * dy - ay * dx) / cross;
      if (far > 0 && along >= -1e-6 && along <= 1 + 1e-6) nearest = Math.min(nearest, far);
    }
    return nearest === Infinity ? 1 : nearest;
  }

  /** Half of how wide it is at some height, or 0 above and below it */
  widthAt(y) {
    return (this.furthest(y, 1, 0) + this.furthest(y, 1, 0, -1)) / 2;
  }

  /** Where the bottom edge is, some way across */
  bottomAt(x) {
    return this.furthest(x, 0, 1);
  }

  furthest(at, axis, other, side = 1) {
    let best = 0;
    for (const [a, b] of this.edges) {
      if (a[axis] === b[axis] || (a[axis] - at) * (b[axis] - at) > 0) continue;
      const t = (at - a[axis]) / (b[axis] - a[axis]);
      best = Math.max(best, side * (a[other] + (b[other] - a[other]) * t));
    }
    return best;
  }

  /** The highest point where it's at least this wide */
  heightWhere(halfWidth) {
    for (let y = this.top; y < 0; y += 0.02) if (this.widthAt(y) >= halfWidth) return y;
    return 0;
  }

  /** Nudges a stroke towards the middle until it fits, or gives up with null */
  keepInside(stroke, edge = 0.92) {
    let points = stroke;
    for (let tries = 0; tries < 12; tries++) {
      if (points.every((p) => Math.hypot(...p) <= edge * this.reach(p))) return points;
      const middle = [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length);
      points = points.map((p) => p.map((n, k) => middle[k] * 0.93 + (n - middle[k]) * 0.95));
    }
    return null;
  }
}

/** What the accessories were designed for */
export const CIRCLE = new Shape(
  "plain circle",
  Array.from({ length: 72 }, (_, i) => {
    const angle = (i / 72) * Math.PI * 2 - Math.PI / 2;
    return [Math.cos(angle), Math.sin(angle)];
  }),
);

function unpack(text, flip) {
  const all = text.split(" ").map((n) => n / 100);
  const points = Array.from({ length: all.length / 2 }, (_, i) => [all[i * 2] * flip, all[i * 2 + 1]]);
  return soften(smooth(points));
}

/** Every body, and its mirror image */
export const SHAPES = Object.entries(BODIES).flatMap(([name, all]) =>
  all.flatMap((text) => [1, -1].map((flip) => new Shape(name, unpack(text, flip)))),
);

/** A random one that isn't any of the kinds in `recent` */
export function pickShape(recent = [], random = Math.random) {
  const kinds = Object.keys(BODIES).filter((name) => !recent.includes(name));
  const kind = kinds[Math.floor(random() * kinds.length)];
  const some = SHAPES.filter(({ name }) => name === kind);
  return some[Math.floor(random() * some.length)];
}
