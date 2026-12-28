import { describe, expect, it } from "vitest";
import { step } from "../sim/step";
import { speedOf } from "../sim/world";
import type { World } from "../sim/world";
import { fitWorld } from "../view/fitWorld";
import { newGame } from "./newGame";

const seeded = (seed = 1) => {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
};

const start = (sprites = 6, screen = { width: 1600, height: 900 }) =>
  newGame({ ...fitWorld(screen), sprites, random: seeded() });

const run = (world: World, ticks: number) => {
  for (let i = 0; i < ticks; i++) step(world);
};

const pairs = ({ bodies }: World) =>
  bodies.flatMap((a, i) => bodies.slice(i + 1).map((b) => [a, b] as const));

/** How far the most overlapping pair overlaps */
const worstOverlap = (world: World) =>
  Math.max(
    ...pairs(world).map(
      ([a, b]) => a.radius + b.radius - Math.hypot(a.x - b.x, a.y - b.y),
    ),
  );

const expectOnScreen = ({ bodies, width, height }: World) => {
  for (const { x, y, radius } of bodies) {
    expect(x).toBeGreaterThanOrEqual(radius - 0.01);
    expect(x).toBeLessThanOrEqual(width - radius + 0.01);
    expect(y).toBeGreaterThanOrEqual(radius - 0.01);
    expect(y).toBeLessThanOrEqual(height - radius + 0.01);
  }
};

it("carries on identically after being saved as JSON", () => {
  const original = start();
  step(original, [{ type: "follow", id: "hero", target: { x: 1450, y: 300 } }]);
  run(original, 20);
  const restored = JSON.parse(JSON.stringify(original)) as World;
  run(original, 300);
  run(restored, 300);

  expect(original).not.toEqual(start());
  expect(restored).toEqual(original);
});

it("ignores commands for bodies that don't exist", () => {
  const world = start();
  const untouched = start();
  step(world, [{ type: "release", id: "nobody" }]);
  step(untouched);

  expect(world).toEqual(untouched);
});

it.each([
  [20, 20],
  [1, 1],
  [0, 1],
  [-3, 1],
  [NaN, 1],
  [1000, 50],
])("asked for %d sprites, starts with %d", (asked, expected) => {
  const { bodies } = start(asked);

  expect(bodies).toHaveLength(expected);
  expect(new Set(bodies.map(({ id }) => id)).size).toBe(expected);
  expect(bodies.filter(({ role }) => role === "hero")).toHaveLength(1);
});

describe.each([
  ["desktop", 1600, 900],
  ["upright phone", 390, 844],
  ["small upright phone", 375, 667],
  ["sideways phone", 750, 320],
])("a full screen on a %s", (_, width, height) => {
  it("starts with every sprite on screen and apart", () => {
    const world = start(50, { width, height });

    expectOnScreen(world);
    expect(worstOverlap(world)).toBeLessThanOrEqual(0.01);
  });

  it("stays on screen, apart and calm however the hero moves", () => {
    const world = start(50, { width, height });
    const random = seeded(5);
    for (let i = 0; i < 300; i++) {
      const target = {
        x: random() * world.width,
        y: random() * world.height,
      };
      step(world, i % 15 ? [] : [{ type: "follow", id: "hero", target }]);
      for (const body of world.bodies) {
        if (body.role === "enemy") {
          expect(speedOf(body)).toBeLessThanOrEqual(160);
        }
      }
    }
    // let it settle
    step(world, [{ type: "release", id: "hero" }]);
    run(world, 300);

    expectOnScreen(world);
    expect(worstOverlap(world)).toBeLessThan(1);
  });
});
