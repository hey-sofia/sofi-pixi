import { describe, expect, it } from "vitest";
import { step } from "../sim/step";
import { MAX_ENEMY_SPEED, MAX_SPRITES, speedOf } from "../sim/world";
import type { Command, World } from "../sim/world";
import { newGame } from "./newGame";
import { roomySpot } from "./roomySpot";

const seeded = (seed = 1) => {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
};

const start = (sprites = 6) =>
  newGame({ width: 1600, height: 900, sprites, random: seeded() });

const send = (world: World, ...commands: Command[]) => step(world, commands, 0);

const enemiesIn = ({ bodies }: World) =>
  bodies.filter(({ role }) => role === "enemy");

const spawn: Command = {
  type: "spawn",
  character: "logo",
  tint: 0xf5b5d3,
  at: { x: 700, y: 450 },
  angle: 0,
};

describe("spawn", () => {
  it("adds an enemy with the chosen look, floating off", () => {
    const world = start(1);
    send(world, spawn);
    const [added] = enemiesIn(world);
    expect(added).toMatchObject({
      character: "logo",
      tint: 0xf5b5d3,
      x: 700,
      y: 450,
    });

    step(world, [], 10);
    expect(added.x).toBeGreaterThan(720);
  });

  it("stops at the most sprites allowed", () => {
    const world = start(MAX_SPRITES - 1);
    send(world, spawn, spawn, spawn);

    expect(world.bodies).toHaveLength(MAX_SPRITES);
  });

  it("never reuses the id of a removed enemy", () => {
    const world = start(3);
    const newest = enemiesIn(world)[1].id;
    send(world, { type: "remove", id: newest }, spawn);

    expect(world.bodies).toHaveLength(3);
    expect(world.bodies.map(({ id }) => id)).not.toContain(newest);
  });
});

describe("remove", () => {
  it("takes away that enemy only", () => {
    const world = start(4);
    const [first, second, third] = enemiesIn(world).map(({ id }) => id);
    send(world, { type: "remove", id: second });

    expect(world.bodies.map(({ id }) => id)).toEqual(["hero", first, third]);
  });

  it("leaves the hero alone", () => {
    const world = start(2);
    send(world, { type: "remove", id: "hero" });

    expect(world.bodies).toHaveLength(2);
  });
});

describe("shockwave", () => {
  const blast: Command = { type: "shockwave", id: "hero" };

  it("sends every enemy away from the hero, the nearest fastest", () => {
    const world = start(20);
    const hero = world.bodies[0];
    for (const enemy of enemiesIn(world)) enemy.vx = enemy.vy = 0;
    send(world, blast);

    const byDistance = enemiesIn(world)
      .map((enemy) => {
        const dx = enemy.x - hero.x;
        const dy = enemy.y - hero.y;
        const distance = Math.hypot(dx, dy);
        const outwards = (enemy.vx * dx + enemy.vy * dy) / distance;
        expect(outwards).toBeCloseTo(speedOf(enemy), 5);
        return { distance, outwards };
      })
      .sort((a, b) => a.distance - b.distance);
    byDistance.slice(1).forEach(({ outwards }, i) => {
      expect(outwards).toBeGreaterThan(5);
      expect(outwards).toBeLessThanOrEqual(byDistance[i].outwards);
    });
  });

  it("doesn't move the hero", () => {
    const world = start();
    const before = structuredClone(world.bodies[0]);
    send(world, blast);

    expect(world.bodies[0]).toEqual(before);
  });

  it("doesn't add up without limit", () => {
    const world = start();
    for (let i = 0; i < 50; i++) send(world, blast);

    for (const enemy of enemiesIn(world)) {
      expect(speedOf(enemy)).toBeLessThanOrEqual(MAX_ENEMY_SPEED + 0.001);
    }
  });
});

describe("shuffle", () => {
  it("sends enemies off in every direction", () => {
    const world = start(20);
    send(world, { type: "shuffle", angle: 1 });
    const enemies = enemiesIn(world);

    for (const enemy of enemies) expect(speedOf(enemy)).toBeGreaterThan(10);
    for (const sign of [1, -1]) {
      expect(enemies.some(({ vx }) => vx * sign > 5)).toBe(true);
      expect(enemies.some(({ vy }) => vy * sign > 5)).toBe(true);
    }
  });
});

describe("roomySpot", () => {
  it("finds a gap that new sprites fit in", () => {
    const world = start(1);
    const random = seeded(3);
    for (let i = 0; i < 15; i++) {
      const spot = roomySpot(world, random);
      for (const { x, y } of world.bodies) {
        expect(Math.hypot(x - spot.x, y - spot.y)).toBeGreaterThan(100);
      }
      send(world, { ...spawn, at: spot });
    }
  });

  it("stays on screen", () => {
    const world = start(50);
    const random = seeded(4);
    for (let i = 0; i < 100; i++) {
      const { x, y } = roomySpot(world, random);
      expect(x).toBeGreaterThanOrEqual(50);
      expect(x).toBeLessThanOrEqual(1550);
      expect(y).toBeGreaterThanOrEqual(50);
      expect(y).toBeLessThanOrEqual(850);
    }
  });
});
