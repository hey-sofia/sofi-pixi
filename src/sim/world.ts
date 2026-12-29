export type Vec = { x: number; y: number };

export type CharacterId = "logo" | "lilFella";

/** Including the hero */
export const MAX_SPRITES = 50;
export const MAX_ENEMY_SPEED = 80;

export type Motion =
  | { kind: "following"; target: Vec }
  /** Constant speed until it hits something */
  | { kind: "floating" }
  | { kind: "free" };

/** Measured in world units, and speeds in world units per tick */
export type Body = {
  id: string;
  role: "hero" | "enemy";
  character: CharacterId;
  /** Colour of the character's body, e.g. 0xffffff */
  tint: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  motion: Motion;
};

/** A round patch of slush that slows enemies down and gathers them in */
export type Slush = Vec & {
  radius: number;
  /** Fraction of velocity kept per tick */
  drag: number;
  /** Speed gained towards the middle per tick */
  pull: number;
  /** Radius of something solid in the middle, which enemies bounce off */
  core?: number;
};

/** Scenery that enemies bounce off: a box with rounded corners, or a circle */
export type Solid = Vec & {
  /** Half the size of the box, before `radius` is added to every side */
  halfWidth: number;
  halfHeight: number;
  radius: number;
};

/** Everything needed to run, save or send a game. Must stay plain data. */
export type World = {
  width: number;
  height: number;
  bodies: Body[];
  slush?: Slush;
  solids?: Solid[];
  /** Which way is downhill, from 0 to 1 long. Flat if there isn't one. */
  slope?: Vec;
  /** Number of the next enemy, so that ids are never reused */
  nextEnemy: number;
};

/** The only way to change a world from outside the simulation */
export type Command =
  | { type: "follow"; id: string; target: Vec }
  | { type: "release"; id: string }
  | { type: "resize"; width: number; height: number }
  /** Tips the world, or puts it flat again */
  | { type: "tilt"; slope: Vec | null }
  | {
      type: "spawn";
      character: CharacterId;
      tint: number;
      at: Vec;
      /** Direction it starts floating in, in radians */
      angle: number;
    }
  /** Only enemies can be removed */
  | { type: "remove"; id: string }
  /** Blasts enemies away from the body with this id */
  | { type: "shockwave"; id: string }
  /** Sends enemies off in all directions, the first of them at `angle` */
  | { type: "shuffle"; angle: number };

export type GameEvent =
  { type: "hit"; a: string; b: string } | { type: "wall"; id: string };

export const speedOf = ({ vx, vy }: Body) => Math.hypot(vx, vy);
