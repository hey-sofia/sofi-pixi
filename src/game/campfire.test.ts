import { describe, expect, it } from "vitest";
import { step } from "../sim/step";
import type { World } from "../sim/world";
import {
  countRosy,
  HOLD,
  LEVELS,
  newCampfire,
  next,
  updateCampfire,
} from "./campfire";
import { newGame } from "./newGame";

const random = () => 0.4;

function start() {
  const world = newGame({ width: 1200, height: 750, sprites: 4, random });
  const game = newCampfire(world, random);
  next(world, game, random);
  return { world, game };
}

const fellasIn = ({ bodies }: World) =>
  bodies.filter(({ role }) => role === "enemy");

function gather(world: World) {
  const { x, y } = world.slush!;
  for (const fella of fellasIn(world)) {
    Object.assign(fella, { x: x + 90, y, vx: 0, vy: 0 });
  }
}

function win({ world, game }: ReturnType<typeof start>) {
  gather(world);
  updateCampfire(world, game, 1);
  updateCampfire(world, game, HOLD);
}

describe("campfire", () => {
  it("replaces the enemies, keeps the hero, and starts everyone outside", () => {
    const { world } = start();
    const { x, y, radius } = world.slush!;
    expect(world.bodies[0].id).toBe("hero");
    expect(fellasIn(world)).toHaveLength(LEVELS[0].fellas);
    for (const fella of fellasIn(world)) {
      expect(Math.hypot(fella.x - x, fella.y - y)).toBeGreaterThan(radius);
    }
  });

  it("doesn't start anyone on top of the hero", () => {
    const { world, game } = start();
    // where the first fella would otherwise be
    const { x, y } = fellasIn(world)[0];
    Object.assign(world.bodies[0], { x, y });
    game.phase = "finished";
    next(world, game, random);
    for (const fella of fellasIn(world)) {
      expect(Math.hypot(fella.x - x, fella.y - y)).toBeGreaterThan(100);
    }
  });

  it("doesn't start the clock until the player is ready", () => {
    const world = newGame({ width: 1200, height: 750, sprites: 4, random });
    const game = newCampfire(world, random);
    updateCampfire(world, game, 5);
    expect(game.seconds).toBe(0);
  });

  it("stops counting a rosy fella as soon as they leave the fire", () => {
    const { world, game } = start();
    gather(world);
    updateCampfire(world, game, 1);
    expect(countRosy(game)).toBe(6);

    fellasIn(world)[0].x = world.slush!.x + 200;
    updateCampfire(world, game, 0.01);
    expect(countRosy(game)).toBe(5);
  });

  it("starts the hold again if someone leaves or gets knocked", () => {
    const { world, game } = start();
    gather(world);
    updateCampfire(world, game, 2);
    expect(game.held).toBe(2);

    fellasIn(world)[0].vx = 20;
    updateCampfire(world, game, 0.01);
    expect(game.held).toBe(0);
    expect(game.phase).toBe("playing");
  });

  it("goes through every level, then starts again", () => {
    const all = start();
    const { world, game } = all;
    LEVELS.forEach(({ fellas }, i) => {
      expect(fellasIn(world)).toHaveLength(fellas);
      win(all);
      const last = i === LEVELS.length - 1;
      expect(game.phase).toBe(last ? "finished" : "cleared");
      if (!last) next(world, game, random);
    });
    expect(game.total).toBe(LEVELS.length * (1 + HOLD));

    next(world, game, random);
    expect(game).toMatchObject({ level: 0, phase: "playing", total: 0 });
  });

  it("keeps a win, even if someone is knocked away afterwards", () => {
    const all = start();
    win(all);
    fellasIn(all.world)[0].x = 50;
    updateCampfire(all.world, all.game, 1);
    expect(all.game).toMatchObject({ phase: "cleared", total: 1 + HOLD });
  });

  it.each(LEVELS)("has room for $fellas fellas at once", (level) => {
    const world = newGame({ width: 1200, height: 750, sprites: 1, random });
    const game = newCampfire(world, random);
    game.level = LEVELS.indexOf(level) - 1;
    game.phase = "cleared";
    next(world, game, random);
    const { x, y, radius } = world.slush!;
    // without the dog, who would run through them
    world.bodies = fellasIn(world);
    world.bodies.forEach((fella, i) => {
      const angle = (i / level.fellas) * Math.PI * 2;
      fella.x = x + Math.cos(angle) * (radius - 5);
      fella.y = y + Math.sin(angle) * (radius - 5);
      fella.vx = fella.vy = 0;
    });
    step(world, [], 400);
    updateCampfire(world, game, 1);
    expect(countRosy(game)).toBe(level.fellas);
  });
});
