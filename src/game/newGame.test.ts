import { expect, it } from "vitest";
import { newGame } from "./newGame";
import { step } from "../sim/step";
import type { World } from "../sim/world";

const start = () =>
  newGame({ width: 1600, height: 900, phone: false, enemyAngle: 2 });

const run = (world: World, ticks: number) => {
  for (let i = 0; i < ticks; i++) step(world);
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

it("lets the enemy float off on short screens", () => {
  const world = newGame({
    width: 750,
    height: 320,
    phone: true,
    enemyAngle: Math.PI / 2,
  });
  const enemy = world.bodies.find(({ role }) => role === "enemy")!;
  const { y } = enemy;
  run(world, 30);

  expect(enemy.y).toBeCloseTo(y + 30 * 2.7, 5);
});
