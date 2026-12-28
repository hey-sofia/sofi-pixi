import { RADIUS, spawn } from "../sim/commands";
import { MAX_SPRITES } from "../sim/world";
import type { World } from "../sim/world";
import { CHARACTERS } from "./looks";
import type { Look } from "./looks";

export const DEFAULT_SPRITES = 6;
const DEFAULT_LOOK: Look = {
  character: "lilFella",
  tint: CHARACTERS.lilFella.tint,
};

type Options = {
  width: number;
  height: number;
  /** How many to start with, including the hero */
  sprites: number;
  /** What the enemies look like. They're all lil fellas otherwise. */
  looks?: Look[];
  /** Returns a number from 0 up to 1, like `Math.random` */
  random: () => number;
};

/** Spreads a hero and some enemies out over a grid, so that none overlap */
export function newGame({
  width,
  height,
  sprites,
  looks = [],
  random,
}: Options): World {
  const count = Math.min(Math.max(Math.floor(sprites) || 1, 1), MAX_SPRITES);
  const columns = Math.ceil(Math.sqrt((count * width) / height)) || 1;
  const rows = Math.ceil(count / columns);
  const cell = { width: width / columns, height: height / rows };

  const spots = Array.from({ length: columns * rows }, (_, i) => ({
    x: ((i % columns) + 0.5) * cell.width,
    y: (Math.floor(i / columns) + 0.5) * cell.height,
  }));
  // the middle of the top row, or left of it to stay clear of the campfire
  const [heroStart] = spots.splice(Math.floor((columns - 1) / 2), 1);

  const world: World = {
    width,
    height,
    nextEnemy: 1,
    bodies: [
      {
        id: "hero",
        role: "hero",
        character: "logo",
        tint: CHARACTERS.logo.tint,
        ...heroStart,
        vx: 0,
        vy: 0,
        radius: RADIUS,
        mass: 1,
        motion: { kind: "following", target: heroStart },
      },
    ],
  };

  /** Somewhere in the cell that doesn't stick out of it */
  const nudge = (size: number) =>
    (random() - 0.5) * Math.max(size - RADIUS * 2, 0);

  for (let i = 1; i < count; i++) {
    const look = looks[i - 1] ?? DEFAULT_LOOK;
    const [spot] = spots.splice(Math.floor(random() * spots.length), 1);
    spawn(world, {
      type: "spawn",
      character: look.character,
      tint: look.tint,
      at: { x: spot.x + nudge(cell.width), y: spot.y + nudge(cell.height) },
      angle: random() * Math.PI * 2,
    });
  }

  return world;
}
