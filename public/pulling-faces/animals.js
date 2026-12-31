// Animals to turn a fella into. Each is a drawing with some give in it, so they
// come out a bit different every time. Coordinates are the same as for
// accessories.
import { arc, line, ring, sharp, zonesOf } from "./accessories.js";

/** Tucked behind the body. `anchor` is where it's attached, to keep parts together. */
const behind = (points, { paint = "body", anchor } = {}) =>
  Object.assign(line(points, paint), { behind: true, anchor });

/** Moves the points, and the anchor if there is one */
const mapped = (stroke, move) => {
  const { paint, behind, anchor, across, follows } = stroke;
  return Object.assign(line(stroke.map(move), paint), {
    behind,
    across,
    follows,
    anchor: anchor && move(anchor),
  });
};
const flipped = (strokes) => strokes.map((stroke) => mapped(stroke, ([x, y]) => [-x, y]));
const both = (strokes) => [...flipped(strokes), ...strokes];

/** Makes some strokes bigger, and turns them clockwise, around where they're attached */
const posed = (strokes, [ax, ay], { size = 1, turn = 0 }) => {
  const cos = Math.cos(turn) * size, sin = Math.sin(turn) * size;
  return strokes.map((stroke) =>
    mapped(stroke, ([x, y]) => [
      ax + (x - ax) * cos - (y - ay) * sin,
      ay + (x - ax) * sin + (y - ay) * cos,
    ]),
  );
};

/** A tail or a tentacle, that gets thinner along the way */
function tube(points, from, to, options) {
  // a curve through all of the points
  const curve = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
    for (let n = 0; n < 6; n++) {
      const t = n / 6;
      curve.push(
        [0, 1].map(
          (k) =>
            0.5 *
            (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t ** 2 +
              (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3),
        ),
      );
    }
  }
  curve.push(points.at(-1));
  const side = (sign) =>
    curve.map(([x, y], i) => {
      const [ax, ay] = curve[Math.max(i - 1, 0)], [bx, by] = curve[Math.min(i + 1, curve.length - 1)];
      const length = Math.hypot(bx - ax, by - ay);
      const half = sign * (from + ((to - from) * i) / (curve.length - 1));
      return [x - ((by - ay) / length) * half, y + ((bx - ax) / length) * half];
    });
  const [ax, ay] = curve.at(-2), [x, y] = curve.at(-1);
  const angle = Math.atan2(y - ay, x - ax);
  const tip = arc(x, y, to, to, angle + Math.PI / 2, angle - Math.PI / 2, 7);
  return behind([...side(1), ...tip.slice(1, -1), ...side(-1).reverse()], { anchor: points[0], ...options });
}

/** Little feet, kept clear of anything around their neck */
const feet = (v, wide = 0.24) => behind(ring(0.68, 0.86, v(wide, wide + 0.06), v(0.15, 0.2)), { anchor: [0.6, 0.76] });

/**
 * How to draw each one. `v` picks a number between two others, `one` picks from
 * a list, and `maybe` is true that often.
 */
const RECIPES = {
  bear({ v, maybe }) {
    const [x, y, r] = [v(0.6, 0.74), v(-0.86, -0.76), v(0.27, 0.37)];
    const anchor = [0.65, -0.75];
    const claws = [0.56, 0.68, 0.8].map((x) => behind([[x, 0.96], [x + 0.02, 1.12]], { paint: null, anchor: [0.6, 0.76] }));
    return both([
      behind(ring(x, y, r), { anchor }),
      behind(ring(x + 0.05, y - 0.05, r * v(0.45, 0.6)), { paint: maybe(0.5) ? "ink" : "body", anchor }),
      feet(v, 0.27),
      ...claws,
    ]);
  },

  cat({ v, one, maybe }) {
    const anchor = [0.62, -0.78];
    const [x, y] = [v(0.66, 0.92), v(-1.46, -1.26)];
    const ear = [
      behind(sharp([[0.2, -0.9], [x, y], [0.88, -0.4]]), { anchor }),
      behind(sharp([[0.5, -0.92], [x - 0.07, y + 0.25], [0.76, -0.74]]), { paint: maybe(0.75) ? "ink" : "body", anchor }),
    ];
    const far = v(1.16, 1.36);
    const whiskers = (maybe(0.5) ? [0.08, 0.2, 0.32] : [0.12, 0.25]).map((y) =>
      line([[0.76, y], [far, y + (y - 0.2) * v(0.6, 1.4)]]),
    );
    const tails = [
      [[0.6, 0.7], [1.08, 0.94], [1.42, 0.8], [1.46, 0.5], [1.62, 0.36]],
      [[0.6, 0.7], [1.1, 0.88], [1.48, 0.66], [1.44, 0.4], [1.24, 0.46]],
      [[0.6, 0.7], [1, 0.98], [1.34, 0.92], [1.6, 1.02]],
    ];
    const tail = posed([tube(one(tails), v(0.08, 0.12), v(0.06, 0.09))], [0.6, 0.7], { size: v(0.9, 1.12), turn: v(-0.12, 0.12) });
    return [...both([...ear, ...whiskers]), ...(maybe(0.5) ? tail : flipped(tail))];
  },

  crab({ v, maybe }) {
    const anchor = [0.85, -0.4];
    const angle = v(-2.3, -1.4), open = v(0.3, 0.55), high = v(-0.98, -0.76);
    const claw = (r) => {
      const [x, y] = [1.36, high];
      const hinge = [x - 0.08 * Math.cos(angle), y - 0.08 * Math.sin(angle)];
      return [
        tube([[0.8, -0.3], [1.1, -0.38], [1.28, high + 0.24]], 0.1, 0.08, { anchor }),
        behind([...sharp([hinge]), ...arc(x, y, r, r, angle + open, angle + Math.PI * 2 - open, 18), ...sharp([hinge])], { anchor }),
      ];
    };
    const r = v(0.27, 0.36);
    const legs = both(
      [
        [[0.8, 0.3], [1.26, 0.22], [1.44, 0.56]],
        [[0.75, 0.55], [1.16, 0.58], [1.28, 0.92]],
        [[0.6, 0.75], [0.94, 0.9], [0.96, 1.24]],
      ].flatMap((leg) => posed([behind(sharp(leg), { paint: null, anchor: leg[0] })], leg[0], { size: v(0.9, 1.12), turn: v(-0.12, 0.12) })),
    );
    // some have one that's much bigger
    const sides = [claw(maybe(0.4) ? r + 0.14 : r), flipped(claw(r))];
    return [...legs, ...(maybe(0.5) ? sides.flat() : flipped(sides.flat()))];
  },

  dog({ v, maybe }) {
    const anchor = [0.6, -0.8];
    const floppy = () =>
      posed(
        [behind([[0.3, -0.85], [0.7, -1.12], [1.14, -0.9], [1.36, -0.3], [1.28, 0.1], [1.06, 0.04], [0.92, -0.38], [0.8, -0.5]], { anchor })],
        anchor,
        { size: v(0.88, 1.15), turn: v(-0.22, 0.08) },
      );
    // pricked up, with the inside showing
    const [x, y] = [v(0.7, 0.86), v(-1.44, -1.3)];
    const perky = () => [
      behind([[0.22, -0.85], [0.4, -1.12], ...sharp([[x, y]]), [0.98, -0.9], [0.92, -0.42]], { anchor }),
      behind([[0.52, -1], [x - 0.04, y + 0.24], [0.82, -0.78]], { paint: null, anchor }),
    ];
    const ears = floppy();
    const isWag = maybe(0.6);
    const tail = [
      ...posed([tube([[0.7, 0.55], [1.12, 0.6], [1.4, 0.36], [1.46, 0.08]], v(0.1, 0.14), v(0.05, 0.08))], [0.7, 0.55], { size: v(0.85, 1.08), turn: v(-0.1, 0.2) }),
      ...(isWag ? [behind([[1.66, 0.1], [1.72, 0.24], [1.7, 0.38]], { paint: null, anchor: [0.7, 0.55] })] : []),
    ];
    return [...(maybe(0.3) ? perky() : ears), ...flipped(ears), ...(maybe(0.5) ? tail : flipped(tail)), ...both([feet(v)])];
  },

  fish({ v, one, maybe }) {
    const [long, tall, fork] = [v(1.5, 1.74), v(0.4, 0.62), v(1.22, 1.46)];
    const top = v(-1.48, -1.26);
    const rays = maybe(0.7) ? [[[1.14, -0.1], [1.32, -0.2]], [[1.14, 0.1], [1.32, 0.2]]] : [];
    const bubbles = [
      [-1.22, -0.3, 0.09],
      [-1.42, -0.62, 0.14],
      [-1.3, -0.98, 0.08],
    ].slice(0, one([1, 2, 3]));
    const fish = [
      behind([...sharp([[0.8, -0.1]]), [1.2, -tall * 0.6], ...sharp([[long, -tall]]), [fork, 0], ...sharp([[long, tall]]), [1.2, tall * 0.6], ...sharp([[0.8, 0.1]])]),
      ...rays.map((ray) => line(ray)),
      behind([[-0.5, -0.8], [-0.3, top + 0.2], [0.1, top], ...sharp([[0.5, top + 0.04]]), [0.42, -1.1], [0.5, -0.8]]),
      behind([[-0.1, 0.9], [0.06, 1.2], ...sharp([[0.42, v(1.24, 1.4)]]), [0.38, 1.1], [0.42, 0.8]]),
      ...bubbles.map(([x, y, r]) => behind(ring(x, y, r * v(0.8, 1.2)))),
    ];
    return maybe(0.5) ? fish : flipped(fish);
  },

  frog({ v }) {
    const anchor = [0.72, 0.7];
    const legs = [
      // webbed feet, sticking out from under
      behind([[0.7, 0.8], ...sharp([[0.72, 1.24]]), [0.9, 1.12], ...sharp([[1.08, 1.32]]), [1.18, 1.12], ...sharp([[1.46, 1.16]]), [1.2, 0.8]], { anchor }),
      behind(ring(0.86, 0.6, v(0.36, 0.48), v(0.3, 0.38)), { anchor }),
    ];
    return both([
      behind(ring(v(0.46, 0.62), v(-0.9, -0.82), v(0.26, 0.37)), { anchor: [0.54, -0.82] }),
      ...posed(legs, anchor, { size: v(0.9, 1.12), turn: v(-0.3, 0.05) }),
    ]);
  },

  hedgehog({ v, one }) {
    const count = one([12, 14, 16, 18, 20]);
    const long = v(1.26, 1.46), lean = v(-0.5, 0.5);
    const spikes = Array.from({ length: count * 2 + 1 }, (_, i) => {
      const isTip = i % 2 === 1;
      const angle = Math.PI * (0.84 + (1.32 * (i + (isTip ? lean : 0))) / (count * 2));
      const far = isTip ? long + v(-0.06, 0.06) : 1.02;
      return [far * Math.cos(angle), far * Math.sin(angle)];
    });
    return [
      // each spike goes along with its own bit of the edge
      Object.assign(behind(sharp([[-0.7, 0.3], ...spikes, [0.7, 0.3]])), { follows: true }),
      ...both([feet(v, 0.2)]),
    ];
  },

  monkey({ v, one, maybe }) {
    const [y, r] = [v(-0.24, 0), v(0.28, 0.42)];
    const anchor = [1, -0.12];
    const tails = [
      [[0.5, 0.75], [0.9, 1.14], [1.36, 1.12], [1.6, 0.78], [1.42, 0.52], [1.22, 0.66], [1.32, 0.82]],
      [[0.5, 0.75], [0.96, 1], [1.36, 0.82], [1.4, 0.5], [1.66, 0.4], [1.76, 0.62], [1.62, 0.68]],
    ];
    const tail = posed([tube(one(tails), v(0.07, 0.1), v(0.05, 0.07))], [0.5, 0.75], { size: v(0.92, 1.06), turn: v(-0.06, 0.12) });
    return [
      ...(maybe(0.5) ? tail : flipped(tail)),
      ...both([behind(ring(1.06, y, r), { anchor }), behind(ring(1.12, y, r * v(0.45, 0.6)), { anchor })]),
    ];
  },

  mouse({ v, maybe }) {
    const anchor = [0.7, -0.72];
    const [x, y, r] = [v(0.78, 0.9), v(-0.98, -0.84), v(0.42, 0.55)];
    const tail = posed([tube([[0.6, 0.7], [1, 1], [1.3, 0.94], [1.48, 0.7], [1.72, 0.74]], 0.05, 0.03)], [0.6, 0.7], { size: v(0.92, 1.04), turn: v(-0.12, 0.15) });
    return [
      ...(maybe(0.5) ? tail : flipped(tail)),
      ...both([behind(ring(x, y, r), { anchor }), behind(ring(x + 0.03, y + 0.02, r * v(0.55, 0.7)), { anchor }), feet(v, 0.18)]),
    ];
  },

  octopus({ v, maybe }) {
    const arms = [
      [[0.78, 0.3], [1.14, 0.58], [1.46, 0.56], [1.52, 0.28], [1.36, 0.24]],
      [[0.62, 0.6], [0.92, 0.98], [1.26, 1.06], [1.42, 0.86], [1.3, 0.76]],
      [[0.4, 0.78], [0.54, 1.18], [0.82, 1.42], [1.06, 1.32], [1.02, 1.18]],
      [[0.15, 0.8], [0.15, 1.22], [0.3, 1.5], [0.54, 1.52], [0.56, 1.36]],
    ];
    const wide = v(0.12, 0.17);
    const side = () =>
      arms.flatMap((arm, i) =>
        posed([tube(arm, wide, v(0.05, 0.08))], arm[0], { size: v(0.86, 1.08), turn: i === 3 ? v(-0.12, 0.02) : v(-0.14, 0.14) }),
      );
    // they don't all match, but some do
    const right = side();
    return [...flipped(maybe(0.3) ? right : side()), ...right];
  },

  owl({ v, maybe }) {
    const tuft = [v(0.76, 0.96), v(-1.54, -1.28)];
    const wing = behind(
      [
        [0.8, -0.4], [1.16, -0.2], [1.34, 0.24], ...sharp([[1.3, 0.72]]), [1.16, 0.62], ...sharp([[1.12, 0.92]]),
        [0.98, 0.78], ...sharp([[0.88, 1.04]]), [0.6, 0.7],
      ],
      { anchor: [0.98, 0.15] },
    );
    const brow = v(-0.5, -0.4);
    const chest = [[-0.28, 0.76], [0, 0.82], [0.28, 0.76], ...(maybe(0.4) ? [[-0.14, 0.66], [0.14, 0.66]] : [])];
    return [
      ...both([
        behind([...sharp([[0.1, -0.9]]), [0.5, -1.06], ...sharp([tuft]), [0.94, -0.9], [0.86, -0.4]], { anchor: [0.62, -0.78] }),
        ...posed([wing], [0.98, 0], { size: v(0.92, 1.12), turn: v(-0.35, 0.06) }),
        behind([[0.14, 0.9], [0.12, 1.16], [0.22, 1.2], [0.26, 1.08], [0.32, 1.24], [0.42, 1.2], [0.42, 1.08], [0.54, 1.16], [0.58, 1.06], [0.46, 0.85]]),
      ]),
      ...chest.map(([x, y]) => line([[x - 0.08, y - 0.04], [x, y + 0.04], [x + 0.08, y - 0.04]])),
      Object.assign(line([[-0.72, -0.68], [-0.34, -0.62], [0, brow], [0.34, -0.62], [0.72, -0.68]]), { across: true }),
    ];
  },

  penguin({ v, maybe }) {
    const at = [0.88, -0.2];
    const flipper = behind([[0.8, -0.35], [1.14, -0.08], [1.36, 0.36], ...sharp([[1.42, 0.74]]), [1.14, 0.62], [0.8, 0.45]], { paint: "ink", anchor: [0.98, 0.05] });
    const pose = () => posed([flipper], at, { size: v(0.9, 1.12), turn: v(-0.75, 0.05) });
    const right = pose();
    return [
      // waving, sometimes
      ...flipped(maybe(0.6) ? right : pose()),
      ...right,
      ...both(
        posed([behind([[0.22, 0.85], ...sharp([[0.1, 1.24]]), [0.28, 1.18], ...sharp([[0.4, 1.32]]), [0.52, 1.18], ...sharp([[0.72, 1.22]]), [0.52, 0.8]])], [0.37, 0.85], {
          size: v(0.9, 1.1),
          turn: v(-0.2, 0.08),
        }),
      ),
    ];
  },

  pig({ v, maybe }) {
    const anchor = [0.62, -0.78];
    // the tips fold over
    const [x, y] = [v(1, 1.16), v(-1.06, -0.86)];
    const ear = [
      behind([[0.26, -0.85], [0.42, -1.2], [0.7, -1.32], ...sharp([[x, y]]), [0.86, -0.72], [0.76, -0.55]], { anchor }),
      behind([[0.52, -1.0], [0.72, -1.12], [x - 0.03, y - 0.02]], { paint: null, anchor }),
    ];
    const loops = maybe(0.5) ? 2 : 3;
    const [r, long] = [v(0.11, 0.16), v(0.5, 0.68)];
    const tail = behind(
      Array.from({ length: 12 * loops + 1 }, (_, i) => {
        const t = i / (12 * loops), angle = t * loops * Math.PI * 2;
        return [0.92 + long * t + r * Math.sin(angle), 0.42 - 0.12 * t + r * (Math.cos(angle) - 1) * 1.2];
      }),
      { paint: null, anchor: [0.92, 0.42] },
    );
    const trotter = [
      behind([...sharp([[0.48, 0.7]]), ...sharp([[0.5, 1.08]]), [0.66, 1], ...sharp([[0.84, 1.04]]), ...sharp([[0.82, 0.5]])], { anchor: [0.6, 0.76] }),
    ];
    return [...both([...posed(ear, anchor, { size: v(0.9, 1.12), turn: v(-0.2, 0.12) }), ...trotter]), ...(maybe(0.5) ? [tail] : flipped([tail]))];
  },

  rabbit({ v, maybe }) {
    const anchor = [0.36, -0.9];
    const tall = v(-1.84, -1.54), wide = v(0.17, 0.23);
    const upright = () => [
      behind([[0.18, -0.85], [0.38 - wide, -1.3], [0.38 - wide * 0.7, tall + 0.1], [0.38, tall], [0.38 + wide * 0.7, tall + 0.1], [0.38 + wide, -1.3], [0.56, -0.75]], { anchor }),
      behind([[0.33, -1.04], [0.32, tall + 0.34], [0.38, tall + 0.24], [0.44, tall + 0.34], [0.44, -1.02]], { paint: "ink", anchor }),
    ];
    const flopped = [
      behind([[0.18, -0.85], [0.2, -1.34], [0.5, -1.62], [0.94, -1.5], [1.16, -1.14], [1.06, -0.98], [0.86, -1.12], [0.6, -1.22], [0.58, -0.75]], { anchor }),
      behind([[0.34, -1.32], [0.54, -1.42], [0.86, -1.32]], { paint: null, anchor }),
    ];
    const pose = { turn: v(-0.05, 0.3) };
    const ears = [maybe(0.35) ? flopped : posed(upright(), anchor, pose), flipped(posed(upright(), anchor, pose))].flat();
    const fluff = v(0.22, 0.3);
    const tail = behind(
      Array.from({ length: 15 }, (_, i) => {
        const angle = (i * Math.PI) / 7, r = i % 2 ? fluff * 1.12 : fluff * 0.86;
        return [1.02 + r * Math.cos(angle), 0.5 + r * Math.sin(angle)];
      }),
      { anchor: [0.88, 0.46] },
    );
    const all = [...ears, tail];
    return [...(maybe(0.5) ? all : flipped(all)), ...both([feet(v, 0.3)])];
  },

  spider({ v }) {
    const legs = [
      [[0.7, -0.45], [1.14, -0.98], [1.46, -0.62]],
      [[0.85, -0.15], [1.4, -0.42], [1.7, 0.02]],
      [[0.85, 0.2], [1.38, 0.2], [1.6, 0.68]],
      [[0.7, 0.5], [1.12, 0.74], [1.2, 1.24]],
    ];
    const bend = v(-0.12, 0.14);
    const side = () =>
      legs.flatMap(([hip, [x, y], foot]) =>
        posed([behind(sharp([hip, [x, y - bend], foot]), { paint: null, anchor: hip })], hip, { size: v(0.88, 1.04), turn: v(-0.1, 0.1) }),
      );
    return [...flipped(side()), ...side()];
  },
};

/** A hand that isn't quite steady. Whatever's close together moves together. */
function wobbled(strokes, { v }) {
  const amount = v(0.012, 0.032);
  const [a, b, c, d] = [v(0, 6), v(0, 6), v(0, 6), v(0, 6)];
  return strokes.map((stroke) =>
    mapped(stroke, ([x, y]) => [
      x + amount * (Math.sin(3.1 * y + a) + 0.6 * Math.sin(6.7 * x + b)),
      y + amount * (Math.sin(3.3 * x + c) + 0.6 * Math.sin(6.1 * y + d)),
    ]),
  );
}

export const ANIMALS = Object.keys(RECIPES);

export function drawAnimal(name, random = Math.random) {
  const dice = {
    v: (least, most) => least + random() * (most - least),
    one: (list) => list[Math.floor(random() * list.length)],
    maybe: (chance) => random() < chance,
  };
  const animal = { name, kind: "body", strokes: wobbled(RECIPES[name](dice), dice) };
  return { ...animal, zones: zonesOf(animal) };
}

/** How far down each one's top half goes. An octopus is all bottom. */
const CUTS = { crab: 0.12, octopus: -9, spider: 0.02 };

/** Where it's attached to the body */
const heightOf = (stroke) => {
  if (stroke.follows) return -1;
  const nearest = (a, b) => (Math.hypot(...a) < Math.hypot(...b) ? a : b);
  return (stroke.anchor ?? stroke.reduce(nearest))[1];
};
const half = ({ name, strokes }, isTop) =>
  strokes.filter((stroke) => heightOf(stroke) < (CUTS[name] ?? 0.37) === isTop);

/** The top half of one, like its ears or claws, with the bottom half of another */
export function mixAnimals(top, bottom, random = Math.random) {
  const strokes = [...half(drawAnimal(top, random), true), ...half(drawAnimal(bottom, random), false)];
  const mixture = { name: `${top} + ${bottom}`, kind: "mix", halves: [top, bottom], strokes };
  return { ...mixture, zones: zonesOf(mixture) };
}

/** A few mixtures, all with different tops */
export function someMixtures(count, random = Math.random) {
  const shuffled = (list) =>
    list
      .map((item) => ({ item, at: random() }))
      .sort((a, b) => a.at - b.at)
      .map(({ item }) => item);
  // these don't have much of a bottom half
  const bottoms = shuffled(ANIMALS.filter((name) => name !== "fish" && name !== "hedgehog"));
  return shuffled(ANIMALS.filter((name) => name !== "octopus"))
    .slice(0, count)
    .map((top, i) => {
      const bottom = bottoms[i % bottoms.length];
      return mixAnimals(top, bottom === top ? bottoms[(i + 1) % bottoms.length] : bottom, random);
    });
}
