// Finishing touches for a face that's already complete.
// Coordinates are the same as for strokes. Everything's designed for a circle of
// radius 1, and then moved to fit other shapes.
import { describe, partsOf } from "./match.js";
import { BLUE, BROWN, CREAM, GREEN, GREY, PINK, PURPLE, RED, TAN, WHITE, YELLOW } from "./props.js";
import { CIRCLE } from "./shapes.js";

/**
 * A stroke that's worn, and may be filled in with "body", "ink" or a colour. It
 * can't be called `fill`, as every array already has one of those.
 */
export const line = (points, paint = null) =>
  Object.assign(points.map(([x, y]) => [x, y]), { worn: true, paint });

export const arc = (x, y, rx, ry, from, to, count = 14) =>
  Array.from({ length: count }, (_, i) => {
    const angle = from + ((to - from) * i) / (count - 1);
    return [x + rx * Math.cos(angle), y + ry * Math.sin(angle)];
  });
export const ring = (x, y, rx, ry = rx) => arc(x, y, rx, ry, -1.6, Math.PI * 2 - 1.55, 20);

/** Doubled corners stay sharper when the pen smooths them */
export const sharp = (points) => points.flatMap((point) => [point, point]);

const turned = (strokes, angle) =>
  strokes.map((stroke) =>
    line(
      stroke.map(([x, y]) => [
        x * Math.cos(angle) - y * Math.sin(angle),
        x * Math.sin(angle) + y * Math.cos(angle),
      ]),
      stroke.paint,
    ),
  );

/** For a top hat, which nothing else is as dark as */
const SLATE = "#8b90a6";

/** These have their own colours, as most things that are worn do. Only animals match the fella. */
const HATS = {
  "top hat": [
    line(sharp([[-0.36, -0.86], [-0.4, -1.3], [0.4, -1.3], [0.36, -0.86]]), SLATE),
    line([...sharp([[-0.38, -1]]), [0, -0.96], ...sharp([[0.38, -1], [0.36, -0.86], [-0.36, -0.86], [-0.38, -1]])], RED),
    line([[-0.66, -0.84], [-0.3, -0.84], [0, -0.82], [0.3, -0.84], [0.66, -0.84]]),
  ],
  "party hat": [
    line(sharp([[-0.36, -0.88], [0, -1.34], [0.36, -0.88], [0, -0.82], [-0.36, -0.88]]), PINK),
    line([[-0.2, -1.06], [-0.06, -0.98], [0.06, -1.08], [0.2, -1.04]]),
    line(ring(0, -1.36, 0.06), YELLOW),
  ],
  "cowboy hat": [
    line([[-0.36, -0.9], [-0.34, -1.22], [-0.2, -1.33], [0, -1.24], [0.2, -1.33], [0.34, -1.22], [0.36, -0.9]], BROWN),
    line(
      [
        [-0.86, -1.08], [-0.7, -0.88], [-0.36, -0.78], [0, -0.75], [0.36, -0.78], [0.7, -0.88], [0.86, -1.08],
        [0.6, -0.98], [0.3, -0.93], [0, -0.91], [-0.3, -0.93], [-0.6, -0.98], [-0.86, -1.08],
      ],
      BROWN,
    ),
  ],
  "chef's hat": [
    line(
      [
        [-0.36, -0.98], [-0.52, -1.02], [-0.58, -1.16], [-0.46, -1.28], [-0.3, -1.26], [-0.18, -1.38], [0, -1.42],
        [0.18, -1.38], [0.3, -1.26], [0.46, -1.28], [0.58, -1.16], [0.52, -1.02], [0.36, -0.98],
      ],
      WHITE,
    ),
    line(sharp([[-0.38, -1.02], [0.38, -1.02], [0.38, -0.82], [-0.38, -0.82], [-0.38, -1.02]]), WHITE),
  ],
  "wizard's hat": [
    line([[-0.36, -0.88], [-0.2, -1.14], [-0.06, -1.42], [0.14, -1.54], [0.3, -1.42], [0.16, -1.36], [0.24, -1.12], [0.36, -0.88]], PURPLE),
    line([...ring(0, -0.86, 0.72, 0.1)], PURPLE),
    line(sharp([[-0.02, -1.2], [0.03, -1.1], [0.13, -1.1], [0.05, -1.04], [0.08, -0.98], [-0.02, -1.02]])),
  ],
  "viking helmet": [
    line([[-0.56, -0.98], [-0.84, -1.06], [-0.94, -1.4], [-0.72, -1.22], [-0.46, -1.16]], CREAM),
    line([[0.56, -0.98], [0.84, -1.06], [0.94, -1.4], [0.72, -1.22], [0.46, -1.16]], CREAM),
    line([...arc(0, -0.78, 0.64, 0.5, Math.PI, Math.PI * 2), [0.64, -0.76], [0, -0.82], [-0.64, -0.76]], GREY),
    line([[0, -1.28], [0, -0.82]]),
  ],
  "propeller cap": [
    line([...arc(0, -0.76, 0.6, 0.42, Math.PI, Math.PI * 2), [0.6, -0.74], [0, -0.82], [-0.6, -0.74]], RED),
    line([[-0.2, -0.82], [-0.16, -1.04], [0, -1.18], [0.16, -1.04], [0.2, -0.82]], YELLOW),
    line([[0, -1.18], [0, -1.3]]),
    line(ring(-0.2, -1.32, 0.19, 0.06), BLUE),
    line(ring(0.2, -1.32, 0.19, 0.06), BLUE),
  ],
  sprout: [
    line([[0, -0.96], [0.03, -1.1], [0, -1.24]]),
    line([[0, -1.24], [-0.14, -1.4], [-0.38, -1.36], [-0.24, -1.2], [0, -1.24]], GREEN),
    line([[0, -1.24], [0.12, -1.44], [0.36, -1.44], [0.26, -1.26], [0, -1.24]], GREEN),
  ],
  mohawk: [
    line(
      [
        ...sharp([[-0.3, -0.92], [-0.38, -1.2], [-0.2, -1.12], [-0.14, -1.36], [0, -1.18], [0.14, -1.36], [0.2, -1.12], [0.38, -1.2], [0.3, -0.92]]),
        [0, -0.97],
        [-0.3, -0.92],
      ],
      PINK,
    ),
  ],
  // there and back again, to leave a hole
  halo: [line([...ring(0, -1.26, 0.45, 0.14), ...ring(0, -1.26, 0.33, 0.07).reverse()], YELLOW)],
  crown: [
    line(
      sharp([
        [-0.44, -0.84], [-0.5, -1.24], [-0.24, -1.04], [0, -1.32],
        [0.24, -1.04], [0.5, -1.24], [0.44, -0.84], [-0.44, -0.84],
      ]),
      YELLOW,
    ),
    line([[0, -0.97], [0, -0.96]]),
    line([[-0.24, -0.95], [-0.24, -0.94]]),
    line([[0.24, -0.95], [0.24, -0.94]]),
  ],
  beanie: [
    line([...arc(0, -0.7, 0.62, 0.52, Math.PI, Math.PI * 2), [0.62, -0.7], [0, -0.86], [-0.62, -0.7]], BLUE),
    line(
      sharp([[-0.68, -0.8], [0, -0.94], [0.68, -0.8], [0.7, -0.62], [0, -0.77], [-0.7, -0.62], [-0.68, -0.8]]),
      CREAM,
    ),
    line(ring(0, -1.28, 0.09), CREAM),
  ],
  bow: [
    line(sharp([[0.5, -0.86], [0.2, -1.08], [0.22, -0.7], [0.5, -0.86]]), RED),
    line(sharp([[0.5, -0.86], [0.8, -1.02], [0.78, -0.64], [0.5, -0.86]]), RED),
    line(ring(0.5, -0.86, 0.07), RED),
  ],
  flower: [
    ...[0, 1, 2, 3, 4].map((n) => {
      const angle = (n * Math.PI * 2) / 5 - 1.57;
      return line(ring(0.52 + 0.14 * Math.cos(angle), -0.84 + 0.14 * Math.sin(angle), 0.1), PINK);
    }),
    line(ring(0.52, -0.84, 0.07), YELLOW),
  ],
};

function glasses([a, b], shape, body) {
  const gap = b.cx - a.cx;
  const biggest = Math.max(a.w, a.h, b.w, b.h) / 2;
  const r = Math.min(Math.max(biggest + 0.08, 0.17), 0.38, gap / 2 - 0.03);
  if (r < 0.1) return null;
  const lens = ({ cx, cy }) => {
    if (shape === "round glasses") return line(ring(cx, cy, r));
    if (shape === "heart glasses") {
      const heart = [[0, 1], [-0.75, 0.3], [-1.05, -0.3], [-0.8, -0.85], [-0.35, -0.85], [0, -0.4], [0.35, -0.85], [0.8, -0.85], [1.05, -0.3], [0.75, 0.3], [0, 1]];
      return line(heart.map(([x, y]) => [cx + x * r, cy + y * r]), "ink");
    }
    if (shape === "star glasses") {
      const star = Array.from({ length: 11 }, (_, i) => {
        const angle = (i * Math.PI) / 5 - Math.PI / 2;
        const long = i % 2 ? 0.68 : 1.25;
        return [cx + r * long * Math.cos(angle), cy + r * long * Math.sin(angle)];
      });
      return line(sharp(star));
    }
    if (shape === "square glasses") {
      const h = r * 0.85;
      return line(sharp([[cx - r, cy - h], [cx + r, cy - h], [cx + r, cy + h], [cx - r, cy + h], [cx - r, cy - h]]));
    }
    // sunglasses have a flat top
    const top = cy - r * 0.6;
    return line(
      [...sharp([[cx - r, top], [cx + r, top]]), ...arc(cx, top, r, r * 1.45, 0, Math.PI), [cx - r, top]],
      "ink",
    );
  };
  const y = (eye) => (shape === "sunglasses" ? eye.cy - r * 0.6 : eye.cy);
  const edge = (at) => body.widthAt(at) * 0.98;
  const strokes = [
    lens(a),
    line([[a.cx + r, y(a)], [(a.cx + b.cx) / 2, (y(a) + y(b)) / 2 - 0.05], [b.cx - r, y(b)]]),
    lens(b),
  ];
  // arms, if there's room for them
  if (a.cx - r > -edge(y(a)) + 0.05) strokes.push(line([[a.cx - r, y(a)], [-edge(y(a) - 0.05), y(a) - 0.05]]));
  if (b.cx + r < edge(y(b)) - 0.05) strokes.push(line([[b.cx + r, y(b)], [edge(y(b) - 0.05), y(b) - 0.05]]));
  return strokes;
}

function monocle(eye) {
  const r = Math.min(Math.max(Math.max(eye.w, eye.h) / 2 + 0.09, 0.2), 0.36);
  return [
    line(ring(eye.cx, eye.cy, r)),
    line([
      [eye.cx + r * 0.75, eye.cy + r * 0.75], [eye.cx + r + 0.02, eye.cy + r + 0.2],
      [eye.cx + r - 0.02, eye.cy + r + 0.42], [eye.cx + r + 0.06, eye.cy + r + 0.6],
    ]),
  ];
}

function eyepatch(eye, body) {
  const r = Math.min(Math.max(Math.max(eye.w, eye.h) / 2 + 0.09, 0.22), 0.36);
  const { cx, cy } = eye;
  const left = cy + 0.05, right = cy - 0.35;
  return [
    line([[-body.widthAt(left) * 0.98, left], [cx - r, cy - r * 0.5], [cx + r, cy - r * 0.8], [body.widthAt(right) * 0.98, right]]),
    line([...sharp([[cx - r, cy - r * 0.5], [cx + r, cy - r * 0.8]]), ...arc(cx, cy - r * 0.4, r, r * 1.4, 0.1, 3)], "ink"),
  ];
}

const HEADPHONES = [
  line(arc(0, 0, 1.1, 1.12, Math.PI + 0.12, Math.PI * 2 - 0.12, 24)),
  line(ring(-1.03, 0, 0.14, 0.27), RED),
  line(ring(1.03, 0, 0.14, 0.27), RED),
];

const EARMUFFS = [
  line(arc(0, 0, 1.08, 1.12, Math.PI + 0.2, Math.PI * 2 - 0.2, 24)),
  ...[-1, 1].map((side) =>
    line(
      Array.from({ length: 21 }, (_, i) => {
        const angle = (i * Math.PI) / 10;
        const r = i % 2 ? 0.21 : 0.29;
        return [side * 1.02 + r * Math.cos(angle), -0.02 + r * Math.sin(angle)];
      }),
      PINK,
    ),
  ),
];

const EARRINGS = [-1, 1].flatMap((side) => [
  line([[side * 0.97, 0.22], [side * 1.03, 0.36]]),
  line(ring(side * 1.05, 0.48, 0.12), YELLOW),
]);

const SCARF = [
  line([[0.34, 0.86], [0.3, 1.2], [0.36, 1.46], [0.64, 1.4], [0.58, 1.1], [0.62, 0.8]], RED),
  line([[0.4, 1.28], [0.58, 1.24]]),
  line(
    [
      [-0.82, 0.56], [-0.5, 0.78], [0, 0.88], [0.5, 0.78], [0.82, 0.56], [0.9, 0.74],
      [0.56, 1.02], [0, 1.12], [-0.56, 1.02], [-0.9, 0.74], [-0.82, 0.56],
    ],
    RED,
  ),
];

const TIE = [
  line(sharp([[-0.06, 0.98], [-0.18, 1.36], [0, 1.54], [0.18, 1.36], [0.06, 0.98]]), BLUE),
  line(sharp([[-0.14, 0.84], [0.14, 0.84], [0.07, 1.02], [-0.07, 1.02], [-0.14, 0.84]]), BLUE),
  line([[-0.12, 1.24], [0.1, 1.12]]),
];

const MEDAL = [
  line(sharp([[-0.2, 0.9], [0, 1.2], [0.2, 0.9]])),
  line(ring(0, 1.3, 0.17), YELLOW),
  line([[-0.03, 1.25], [0.02, 1.21], [0.02, 1.38]]),
];

/** Marks on the cheeks, just below the eyes */
function cheeks([a, b], mouth, body) {
  const y = Math.min(Math.max(a.b, b.b) + 0.2, mouth ? mouth.cy : 0.5);
  const limit = Math.min(body.widthAt(y) - 0.2, 0.8);
  const xs = [Math.min(a.cx - 0.12, -0.42), Math.max(b.cx + 0.12, 0.42)].map((x) => Math.min(Math.max(x, -limit), limit));
  // a wide smile would run into them
  const isWide = mouth && (mouth.l < xs[0] + 0.12 || mouth.r > xs[1] - 0.12) && mouth.t < y + 0.12;
  const noRoom = isWide ? "beside that mouth" : null;
  const each = (draw) => xs.flatMap((x) => draw(x));
  return [
    { name: "rosy cheeks", strokes: each((x) => [-0.09, 0, 0.09].map((dx) => line([[x + dx + 0.03, y - 0.06], [x + dx - 0.03, y + 0.06]]))) },
    { name: "freckles", strokes: each((x) => [[-0.09, 0], [0.01, 0.07], [0.1, -0.01]].map(([dx, dy]) => line([[x + dx, y + dy]]))) },
    { name: "cat whiskers", strokes: [-1, 1].flatMap((side) => [-0.08, 0.04, 0.16].map((dy) => line([[side * (limit - 0.06), y + dy], [side * (limit + 0.5), y + dy * 2.4 - 0.05]]))) },
    {
      name: "plaster",
      strokes: turned(
        [
          line(sharp([[xs[1] - 0.15, y - 0.07], [xs[1] + 0.15, y - 0.07], [xs[1] + 0.15, y + 0.07], [xs[1] - 0.15, y + 0.07], [xs[1] - 0.15, y - 0.07]]), TAN),
          line([[xs[1], y]]),
        ],
        0.12,
      ),
    },
  ].map((one) => ({ ...one, noRoom }));
}

const BEARD = [
  Object.assign(
    line(
      [
        [-0.86, 0.3], [-1, 0.55], [-0.84, 0.72], [-0.82, 0.95], [-0.6, 1.02], [-0.5, 1.24], [-0.26, 1.24], [0, 1.45],
        [0.26, 1.24], [0.5, 1.24], [0.6, 1.02], [0.82, 0.95], [0.84, 0.72], [1, 0.55], [0.86, 0.3],
      ],
      "ink",
    ),
    { behind: true },
  ),
];

/** Why a moustache can't go on, or null if it can */
function noMoustache(mouth, nose) {
  if (Math.abs(mouth.cx) > 0.4) return "above that mouth";
  // it needs a gap to go in
  return nose && mouth.t - nose.b < 0.1 ? "between that nose and mouth" : null;
}

function moustache(mouth, nose, isCurly) {
  // it might only be for show, if there's no room for it
  const top = nose && !noMoustache(mouth, nose) ? nose.b : mouth.t - 0.2;
  const y = (top + mouth.t) / 2;
  const x = mouth.cx;
  const half = (side) =>
    line(
      [[0, -0.03], [0.12, -0.08], [0.24, -0.02], [0.36, -0.08], [0.28, 0.06], [0.12, 0.07], [0, -0.03]].map(
        ([dx, dy]) => [x + dx * side, y + dy],
      ),
      "ink",
    );
  if (isCurly) {
    return [-1, 1].map((side) =>
      line(
        [[0, 0], [0.14, 0.05], [0.32, 0.03], [0.46, -0.06], [0.46, -0.18], [0.36, -0.18], [0.36, -0.1]].map(
          ([dx, dy]) => [x + dx * side, y + dy],
        ),
      ),
    );
  }
  return [half(-1), half(1)];
}

const BOW_TIE = [
  line(sharp([[0, 0.93], [-0.32, 0.78], [-0.32, 1.1], [0, 0.93]]), PURPLE),
  line(sharp([[0, 0.93], [0.32, 0.78], [0.32, 1.1], [0, 0.93]]), PURPLE),
  line(ring(0, 0.93, 0.07), PURPLE),
];

/** Where something sticks out, if it's on a circle */
export function zonesOf({ name, kind, strokes }) {
  if (kind === "eyes" || kind === "lip" || (kind === "cheeks" && name !== "cat whiskers")) return [];
  const points = strokes.flat();
  const zones = [];
  if (points.some(([x, y]) => Math.abs(x) > 0.95 && y < 0.35)) zones.push("sides");
  if (points.some(([x, y]) => y < -1.05 && Math.abs(x) < 0.9)) zones.push("top");
  if (points.some(([x, y]) => y > 0.95 && Math.abs(x) < 0.4)) zones.push("bottom");
  return zones;
}

/** Whether it turns them into an animal, or a mixture of two */
export const isAnimal = ({ kind }) => kind === "body" || kind === "mix";

/** Whether there's only room for one of them */
/**
 * What has to come off before a piece can go on, if anything, or the piece
 * itself if there's no room for it. Animals just take each other's place.
 */
export const inTheWay = (piece, worn) =>
  piece.noRoom
    ? piece
    : worn.find((one) => one.kind !== piece.kind && !(isAnimal(one) && isAnimal(piece)) && clash(one, piece));

export const clash = (a, b) =>
  a.kind === b.kind || (isAnimal(a) && isAnimal(b)) || a.zones.some((zone) => b.zones.includes(zone));

const moved = (stroke, move) => {
  const { worn, paint, behind } = stroke;
  return Object.assign(stroke.map(move), { worn, paint, behind });
};

/** Moves something designed for a circle to where it'd go on another shape */
export function fitted(one, shape) {
  const { name, kind } = one;
  const all = (move) => one.strokes.map((stroke) => moved(stroke, move));
  const between = (n, least, most) => Math.min(Math.max(n, least), most);
  /** Along with the edge, in the direction of a point */
  const outwards = (point) => {
    const by = (shape.reach(point) - 1) / Math.hypot(...point);
    return ([x, y]) => [x + point[0] * by, y + point[1] * by];
  };
  let { strokes } = one;
  if (shape === CIRCLE) {
    // already fits
  } else if (isAnimal(one)) {
    // each leg or ear goes along with the edge it's nearest to
    strokes = one.strokes.map((stroke) => {
      if (stroke.follows) return moved(stroke, (point) => outwards(point)(point));
      const nearest = stroke.anchor ?? [...stroke].sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0];
      if (stroke.across) {
        return moved(stroke, ([x, y]) => [(x * shape.widthAt(y)) / Math.sqrt(1 - y * y), y]);
      }
      const all = moved(stroke, outwards(nearest));
      // the ends stay under the body, even where the edge slopes away from them
      const [first, last] = [stroke[0], stroke.at(-1)];
      const isLoop = Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.1;
      if (!stroke.behind || isLoop) return all;
      for (const i of [0, 1, stroke.length - 2, stroke.length - 1]) {
        if (Math.hypot(...stroke[i]) > 1) continue;
        const pull = Math.min((shape.reach(all[i]) * 0.88) / Math.hypot(...all[i]), 1);
        all[i] = all[i].map((n) => n * pull);
      }
      return all;
    });
  } else if (name === "bow" || name === "flower") {
    strokes = all(outwards([0.5, -0.85]));
  } else if (name === "halo" || name === "sprout") {
    strokes = all(([x, y]) => [x, y + shape.top + 1]);
  } else if (kind === "head") {
    // pulled down a little over anything pointy
    const seat = Math.min(shape.heightWhere(0.38), shape.top + 0.2);
    strokes = all(([x, y]) => [x, y + seat + 0.925]);
  } else if (kind === "neck") {
    const drop = shape.bottomAt(0) - 1;
    const wide =
      name === "scarf" || name === "beard" ? between(shape.widthAt(0.55) / 0.835, 0.75, 1.45) : 1;
    strokes = all(([x, y]) => [x * wide, y + drop]);
  } else if (name === "earrings") {
    const out = shape.widthAt(0.25) - 0.968;
    strokes = all(([x, y]) => [x + Math.sign(x) * out, y]);
  } else if (kind === "ears") {
    const wide = shape.widthAt(0);
    const [band, ...cups] = one.strokes;
    strokes = [
      moved(band, ([x, y]) => [x * wide, y * -shape.top]),
      ...cups.map((cup, i) => moved(cup, ([x, y]) => [x + (i ? 1 : -1) * (wide - 1), y])),
    ];
  }
  return { ...one, strokes };
}

/** How often an animal turns up, rather than accessories */
const ANIMALS = 0.2;
/** How often there are two things at once */
const PAIRS = 0.45;
/** How many to go through before they come round again */
const CHOICES = 15;

/**
 * Different ways to dress up a face, each with a piece or two. `wearing` is the
 * pieces they already have.
 */
export function outfitsFor(
  ink,
  animals,
  { wearing = [], recent = [], shape = CIRCLE, random = Math.random } = {},
) {
  const suggest = (wearing) => accessoriesFor(ink, { wearing, recent, shape, random });
  const zoo = wearing.length > 0 ? [] : shuffled(animals, random);
  return suggest(wearing).slice(0, CHOICES).map((accessory) => {
    const first = random() < ANIMALS && zoo.length > 0 ? zoo.pop() : accessory;
    const pieces = [first];
    if (random() < PAIRS) {
      const [second] = suggest([...wearing, first]);
      if (second) pieces.push(second);
    }
    return { pieces: pieces.map((piece) => fitted(piece, shape)) };
  });
}

/** Everything there is to put on a face, by kind. `plain` is for pictures of it. */
export function wardrobeFor(ink, animals, shape) {
  const all = Object.entries({
    ...kindsFor(ink, shape, true),
    body: animals.filter(({ kind }) => kind === "body"),
    mix: animals.filter(({ kind }) => kind === "mix"),
  });
  return Object.fromEntries(
    all.map(([kind, pieces]) => [
      kind,
      pieces.map((piece) => ({ ...fitted(piece, shape), plain: piece.strokes })),
    ]),
  );
}

export function isComplete(ink) {
  const parts = partsOf(ink);
  return ["eye", "mouth"].every((part) => parts.includes(part));
}

/** How often each kind turns up, compared with the others */
const WEIGHTS = { head: 3, eyes: 2.5, neck: 1.5, ears: 1.2, cheeks: 1.2, lip: 0.8 };

const shuffled = (list, random) =>
  list
    .map((item) => ({ item, at: random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ item }) => item);

/** All the accessories that there's room for on a face, before they're fitted to the shape */
/** `withAll` includes what there isn't room for, with `noRoom` saying where */
function kindsFor(ink, shape, withAll = false) {
  const parts = partsOf(ink);
  const boxes = ink.map(describe);
  const find = (part) => boxes.filter((_, i) => parts[i] === part);
  const eyes = find("eye").sort((a, b) => a.cx - b.cx);
  const [mouth] = find("mouth");
  const [nose] = find("nose");
  const isLow = Boolean(mouth) && mouth.b >= 0.7;

  const kinds = {
    head: Object.entries(HATS).map(([name, strokes]) => ({ name, strokes })),
    eyes:
      eyes.length === 2
        ? [
            ...["round glasses", "square glasses", "sunglasses", "heart glasses", "star glasses"].map((name) => ({
              name,
              strokes: glasses(eyes, name, shape),
            })),
            { name: "monocle", strokes: monocle(eyes[1]) },
            { name: "eyepatch", strokes: eyepatch(eyes[0], shape) },
          ]
        : [],
    lip: mouth
      ? [
          { name: "moustache", strokes: moustache(mouth, nose) },
          { name: "curly moustache", strokes: moustache(mouth, nose, true) },
        ].map((one) => ({ ...one, noRoom: noMoustache(mouth, nose) }))
      : [],
    ears: [
      { name: "headphones", strokes: HEADPHONES },
      { name: "earmuffs", strokes: EARMUFFS },
      { name: "earrings", strokes: EARRINGS },
    ],
    cheeks: eyes.length === 2 ? cheeks(eyes, mouth, shape) : [],
    neck: [
      { name: "bow tie", strokes: BOW_TIE },
      // it'd be hidden behind a star's legs
      ...(shape.name === "star" ? [] : [{ name: "beard", strokes: BEARD }]),
      { name: "scarf", strokes: SCARF },
      { name: "tie", strokes: TIE },
      { name: "medal", strokes: MEDAL },
    ].map((one) => ({ ...one, noRoom: isLow ? "under that mouth" : null })),
  };
  return Object.fromEntries(
    Object.entries(kinds).map(([kind, all]) => [
      kind,
      all
        .filter(({ strokes, noRoom }) => strokes && (withAll || !noRoom))
        .map((one) => ({ ...one, kind, zones: zonesOf({ ...one, kind }) })),
    ]),
  );
}

/**
 * What would suit a face, in a random order. Anything that would clash with
 * what they're `wearing` is left out, and anything named in `recent` is left
 * until last. They still need to be fitted to the shape.
 */
export function accessoriesFor(
  ink,
  { wearing = [], recent = [], shape = CIRCLE, random = Math.random } = {},
) {
  const lists = Object.entries(kindsFor(ink, shape)).map(([kind, all]) => ({
    kind,
    all: shuffled(
      all.filter((one) => !wearing.some((worn) => clash(one, worn))),
      random,
    ),
  }));
  const picked = [];
  for (;;) {
    const left = lists.filter(({ all }) => all.length > 0);
    if (left.length === 0) break;
    let at = random() * left.reduce((total, { kind }) => total + WEIGHTS[kind], 0);
    const { kind, all } = left.find(({ kind }) => (at -= WEIGHTS[kind]) < 0) ?? left[0];
    const one = all.pop();
    // hats go on at a bit of an angle
    if (kind === "head") one.strokes = turned(one.strokes, (random() - 0.5) * 0.4);
    picked.push(one);
  }
  const isRecent = ({ name }) => recent.includes(name);
  return [...picked.filter((one) => !isRecent(one)), ...picked.filter(isRecent)];
}
