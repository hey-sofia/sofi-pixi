import type { Body, World } from "../sim/world";

export const DEFAULT_SPRITES = 6;
export const MAX_SPRITES = 50;

const RADIUS = 50;
const ENEMY_FLOAT_SPEED = 2.7;

type Options = {
  width: number;
  height: number;
  /** How many to start with, including the hero */
  sprites: number;
  /** Returns a number from 0 up to 1, like `Math.random` */
  random: () => number;
};

/** Spreads a hero and some enemies out over a grid, so that none overlap */
export function newGame({ width, height, sprites, random }: Options): World {
  const count = Math.min(Math.max(Math.floor(sprites) || 1, 1), MAX_SPRITES);
  const columns = Math.ceil(Math.sqrt((count * width) / height)) || 1;
  const rows = Math.ceil(count / columns);
  const cell = { width: width / columns, height: height / rows };

  const spots = Array.from({ length: columns * rows }, (_, i) => ({
    x: ((i % columns) + 0.5) * cell.width,
    y: (Math.floor(i / columns) + 0.5) * cell.height,
  }));
  const [heroStart] = spots.splice(Math.floor(columns / 2), 1);

  const bodies: Body[] = [
    {
      id: "hero",
      role: "hero",
      character: "logo",
      ...heroStart,
      vx: 0,
      vy: 0,
      radius: RADIUS,
      mass: 1,
      motion: { kind: "following", target: heroStart },
    },
  ];

  /** Somewhere in the cell that doesn't stick out of it */
  const nudge = (size: number) =>
    (random() - 0.5) * Math.max(size - RADIUS * 2, 0);

  for (let i = 1; i < count; i++) {
    const [spot] = spots.splice(Math.floor(random() * spots.length), 1);
    const angle = random() * Math.PI * 2;
    bodies.push({
      id: `enemy-${i}`,
      role: "enemy",
      character: "lilFella",
      x: spot.x + nudge(cell.width),
      y: spot.y + nudge(cell.height),
      vx: Math.cos(angle) * ENEMY_FLOAT_SPEED,
      vy: Math.sin(angle) * ENEMY_FLOAT_SPEED,
      radius: RADIUS,
      mass: 3,
      motion: { kind: "floating" },
    });
  }

  return { width, height, bodies };
}
