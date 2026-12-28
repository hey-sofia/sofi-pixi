import { describe, expect, it } from "vitest";
import type { Body, GameEvent, World } from "../sim/world";
import { LocalSession } from "./localSession";

const RADIUS = 50;
const FRAME_RATES = [10, 30, 60, 120, 144];

type Start = { x: number; y: number; vx?: number; vy?: number };
type Scene = {
  hero?: Start;
  enemy?: Start;
  /** The hero follows this point, or moves freely if it's left out */
  pointer?: { x: number; y: number };
  width?: number;
  height?: number;
  floating?: boolean;
};

/** The only part of these tests that knows how the game is put together */
function play(scene: Scene) {
  const { pointer, width = 1600, height = 900, floating = false } = scene;
  const hero: Body = {
    id: "hero",
    role: "hero",
    character: "logo",
    tint: 0xffffff,
    vx: 0,
    vy: 0,
    radius: RADIUS,
    mass: 1,
    motion: pointer ? { kind: "following", target: pointer } : { kind: "free" },
    ...(scene.hero ?? { x: 200, y: 200 }),
  };
  const enemy: Body = {
    id: "enemy",
    role: "enemy",
    character: "lilFella",
    tint: 0xffffff,
    vx: 0,
    vy: 0,
    radius: RADIUS,
    mass: 3,
    motion: { kind: floating ? "floating" : "free" },
    ...(scene.enemy ?? { x: 1400, y: 700 }),
  };

  let shown: World = {
    width,
    height,
    bodies: [hero, enemy],
    nextEnemy: 1,
  };
  const session = new LocalSession(structuredClone(shown));
  const events: GameEvent[] = [];
  const read = (id: string) => {
    const { x, y, vx, vy } = shown.bodies.find((body) => body.id === id)!;
    return { x, y, vx, vy };
  };

  return {
    events,
    hero: () => read("hero"),
    enemy: () => read("enemy"),
    follow: (x: number, y: number) =>
      session.send({ type: "follow", id: "hero", target: { x, y } }),
    release: () => session.send({ type: "release", id: "hero" }),
    resize: (newWidth: number, newHeight: number) =>
      session.send({ type: "resize", width: newWidth, height: newHeight }),
    run(seconds: number, fps = 60, onFrame?: () => void) {
      for (let i = 0; i < Math.round(seconds * fps); i++) {
        const frame = session.advance(1 / fps);
        shown = frame.world;
        events.push(...frame.events);
        onFrame?.();
      }
    },
  };
}

describe.each(FRAME_RATES)("at %ifps", (fps) => {
  it("slows a free hero equally in both directions", () => {
    const game = play({ hero: { x: 200, y: 200, vx: 3, vy: 4 } });
    game.run(1, fps);

    // 1% lost per 1/60s leaves 54.7% after a second
    expect(game.hero().vx).toBeCloseTo(3 * 0.5472, 3);
    expect(game.hero().vy).toBeCloseTo(4 * 0.5472, 3);
  });

  it("brings the hero to the pointer without overshooting", () => {
    const game = play({
      hero: { x: 200, y: 200 },
      pointer: { x: 900, y: 200 },
    });
    let furthest = 0;
    game.run(1, fps, () => (furthest = Math.max(furthest, game.hero().x)));

    expect(game.hero().x).toBeCloseTo(900, 1);
    expect(furthest).toBeLessThanOrEqual(900);
  });

  it("hits an enemy in the path of a fast flick", () => {
    const game = play({
      hero: { x: 200, y: 450 },
      enemy: { x: 600, y: 450 },
      pointer: { x: 900, y: 450 },
    });
    let furthest = 0;
    game.run(0.5, fps, () => (furthest = Math.max(furthest, game.enemy().x)));

    expect(furthest).toBeGreaterThan(700);
  });

  it("leaves an enemy alone when the flick misses it", () => {
    const game = play({
      hero: { x: 200, y: 200 },
      enemy: { x: 600, y: 450 },
      pointer: { x: 900, y: 200 },
    });
    game.run(0.5, fps);

    expect(game.enemy()).toEqual({ x: 600, y: 450, vx: 0, vy: 0 });
  });

  it("keeps the force of a bounce off a still hero", () => {
    const game = play({
      hero: { x: 800, y: 450 },
      enemy: { x: 1000, y: 450, vx: -10 },
    });
    game.run(1, fps);

    expect(game.enemy().vx).toBeGreaterThan(3);
    expect(game.hero().vx).toBeLessThan(0);
  });
});

describe("walls", () => {
  // GitHub issue #1: slow sprites moving along a wall got stuck to it
  it.each([
    ["left", { x: 50.05, y: 300, vx: -0.1, vy: 2 }, "vx", 1],
    ["right", { x: 1549.95, y: 300, vx: 0.1, vy: 2 }, "vx", -1],
    ["top", { x: 400, y: 50.05, vx: 2, vy: -0.1 }, "vy", 1],
    ["bottom", { x: 400, y: 849.95, vx: 2, vy: 0.1 }, "vy", -1],
  ] as const)("don't trap a slow enemy: %s", (_, enemy, axis, inwards) => {
    const game = play({ enemy, hero: { x: 800, y: 450 } });
    let turns = 0;
    let previous: number = Math.sign(enemy[axis]);
    game.run(2, 60, () => {
      const direction = Math.sign(game.enemy()[axis]);
      if (direction !== previous) turns++;
      previous = direction;
    });

    expect(turns).toBe(1);
    expect(previous).toBe(inwards);
  });

  it("bring a free hero back when the screen shrinks", () => {
    const game = play({ hero: { x: 1500, y: 200 } });
    game.resize(700, 900);
    game.run(0.1);

    expect(game.hero().x).toBeLessThanOrEqual(700 - RADIUS);
  });

  it("don't stop the hero following the pointer past them", () => {
    const game = play({ hero: { x: 200, y: 200 }, pointer: { x: 5, y: 200 } });
    game.run(1);

    expect(game.hero().x).toBeCloseTo(5, 1);
  });
});

describe("enemy", () => {
  it("floats at a constant speed until it hits something", () => {
    const game = play({
      enemy: { x: 300, y: 700, vx: -2.7 },
      floating: true,
    });
    game.run(1);
    expect(game.enemy().vx).toBe(-2.7);

    game.run(1);
    expect(game.enemy().vx).toBeGreaterThan(0);
    expect(game.enemy().vx).toBeLessThan(2.7);
  });

  it("settles when pinned against a wall by the hero", () => {
    const game = play({
      hero: { x: 200, y: 450 },
      enemy: { x: 80, y: 450 },
      pointer: { x: 151, y: 450 },
    });
    game.run(3);

    const { vx, vy } = game.enemy();
    expect(Math.hypot(vx, vy)).toBeLessThan(10);
  });

  it("stays on screen and apart from the hero however they move", () => {
    const pointer = { x: 100, y: 100 };
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    for (let round = 0; round < 40; round++) {
      const width = round % 2 ? 1600 : 375;
      const height = round % 2 ? 900 : 330;
      pointer.x = random() * width;
      pointer.y = random() * height;
      const game = play({
        hero: { x: 100, y: 100 },
        enemy: { x: 250, y: 100, vx: random() * 80, vy: random() * 80 },
        pointer,
        width,
        height,
      });

      game.run(2, FRAME_RATES[round % FRAME_RATES.length], () => {
        const [hero, enemy] = [game.hero(), game.enemy()];
        expect(enemy.x).toBeGreaterThanOrEqual(RADIUS - 0.01);
        expect(enemy.x).toBeLessThanOrEqual(width - RADIUS + 0.01);
        expect(enemy.y).toBeGreaterThanOrEqual(RADIUS - 0.01);
        expect(enemy.y).toBeLessThanOrEqual(height - RADIUS + 0.01);
        const gap = Math.hypot(enemy.x - hero.x, enemy.y - hero.y);
        expect(gap).toBeGreaterThanOrEqual(2 * RADIUS - 0.01);
      });
    }
  });
});

describe("commands", () => {
  it("show on the next frame, even between ticks", () => {
    const game = play({ hero: { x: 200, y: 200 } });
    game.follow(900, 200);
    game.run(1 / 240, 240);

    expect(game.hero().x).toBeGreaterThan(200);
  });

  it("release the hero with the speed it had", () => {
    const game = play({
      hero: { x: 200, y: 200 },
      pointer: { x: 900, y: 200 },
    });
    game.run(2 / 60);
    const released = game.hero();
    game.release();
    game.run(1 / 60);

    expect(released.vx).toBeGreaterThan(0);
    expect(game.hero().vx).toBeCloseTo(released.vx * 0.99, 5);
  });
});

describe("a command sent between ticks", () => {
  it("doesn't undo a hit that was already shown", () => {
    const game = play({
      hero: { x: 200, y: 450 },
      enemy: { x: 330, y: 450 },
    });
    game.follow(900, 450);
    game.run(1 / 120, 120);
    const shown = game.enemy();
    game.follow(200, 100);
    game.run(1 / 120, 120);

    expect(shown.x).toBeGreaterThan(330);
    expect(game.enemy().x).toBeGreaterThan(shown.x);
    expect(game.events).toContainEqual({
      type: "hit",
      a: "hero",
      b: "enemy",
    });
  });

  it("doesn't undo a flick that was already shown", () => {
    const game = play({ hero: { x: 200, y: 200 } });
    game.follow(900, 200);
    game.run(1 / 120, 120);
    const shown = game.hero();
    game.release();
    game.run(1 / 120, 120);

    expect(shown.x).toBeGreaterThan(200);
    expect(game.hero().x).toBeGreaterThan(shown.x);
    expect(game.hero().vx).toBeGreaterThan(0);
  });
});

describe("events", () => {
  it("report hits and wall bounces once each", () => {
    const game = play({
      hero: { x: 800, y: 450 },
      enemy: { x: 1000, y: 450, vx: -10 },
      width: 1300,
    });
    game.run(1.2, 120);

    expect(game.events).toEqual([
      { type: "hit", a: "hero", b: "enemy" },
      { type: "wall", id: "enemy" },
    ]);
  });

  it("are empty when nothing touches", () => {
    const game = play({ enemy: { x: 1000, y: 450, vx: 1 } });
    game.run(1);

    expect(game.events).toEqual([]);
  });
});
