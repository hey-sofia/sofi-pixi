import { describe, expect, it } from "vitest";
import { step } from "./step";
import type { Body, World } from "./world";

const enemy = (id: string, body: Partial<Body>): Body => ({
  id,
  role: "enemy",
  character: "lilFella",
  tint: 0xffffff,
  x: 0,
  y: 450,
  vx: 0,
  vy: 0,
  radius: 50,
  mass: 3,
  motion: { kind: "free" },
  ...body,
});

const worldOf = (...bodies: Body[]): World => ({
  width: 1600,
  height: 900,
  bodies,
  nextEnemy: 1,
});

describe("enemies hitting each other", () => {
  it("passes most of the speed on, without adding any", () => {
    const a = enemy("a", { x: 500, vx: 20 });
    const b = enemy("b", { x: 610 });
    const events = step(worldOf(a, b));

    expect(events).toEqual([{ type: "hit", a: "a", b: "b" }]);
    expect(b.vx).toBeGreaterThan(17);
    expect(a.vx).toBeGreaterThan(0);
    expect(a.vx + b.vx).toBeLessThanOrEqual(20);
  });

  it("moves a heavy enemy less than a light one", () => {
    const heavy = enemy("heavy", { x: 500, vx: 10, mass: 9 });
    const light = enemy("light", { x: 605, vx: -10, mass: 1 });
    step(worldOf(heavy, light));

    expect(heavy.vx).toBeGreaterThan(0);
    expect(light.vx).toBeGreaterThan(10);
  });

  it("can't pass through each other at full speed", () => {
    const a = enemy("a", { x: 300, vx: 80 });
    const b = enemy("b", { x: 440, vx: -80 });
    for (let i = 0; i < 3; i++) step(worldOf(a, b));

    expect(a.x).toBeLessThan(b.x);
    expect(a.vx).toBeLessThan(0);
    expect(b.vx).toBeGreaterThan(0);
  });

  it("pushes overlapping enemies apart evenly", () => {
    const a = enemy("a", { x: 500 });
    const b = enemy("b", { x: 560 });
    step(worldOf(a, b));

    expect(a.x).toBeCloseTo(480, 5);
    expect(b.x).toBeCloseTo(580, 5);
  });

  it("stops both from floating", () => {
    const a = enemy("a", { x: 500, vx: 2, motion: { kind: "floating" } });
    const b = enemy("b", { x: 601, motion: { kind: "floating" } });
    step(worldOf(a, b));

    expect([a.motion.kind, b.motion.kind]).toEqual(["free", "free"]);
  });
});

describe("a tilted world", () => {
  const downhill = { type: "tilt", slope: { x: 1, y: 0 } } as const;

  it("slides everyone downhill, apart from a hero who's being held", () => {
    const held = { x: 300, y: 200 };
    const hero = enemy("hero", {
      role: "hero",
      ...held,
      motion: { kind: "following", target: held },
    });
    const floating = enemy("a", { x: 300, motion: { kind: "floating" } });
    const world = worldOf(hero, floating);
    step(world, [downhill], 60);
    expect(floating.x).toBeGreaterThan(600);
    expect(hero).toMatchObject(held);

    step(world, [{ type: "release", id: "hero" }], 60);
    expect(hero.x).toBeGreaterThan(600);
  });

  it("lets them come to a stop once it's flat again", () => {
    const a = enemy("a", { x: 300 });
    const world = worldOf(a);
    step(world, [downhill], 30);
    step(world, [{ type: "tilt", slope: null }], 900);
    expect(world.slope).toBeUndefined();
    expect(Math.hypot(a.vx, a.vy)).toBeLessThan(0.1);
  });
});
