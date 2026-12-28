export type Vec = { x: number; y: number };

export type CharacterId = "logo" | "lilFella";

export type Motion =
  | { kind: "following"; target: Vec }
  /** Constant speed until it hits something */
  | { kind: "floating" }
  | { kind: "free" };

/** Speeds are in pixels per tick */
export type Body = {
  id: string;
  role: "hero" | "enemy";
  character: CharacterId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  motion: Motion;
};

/** Everything needed to run, save or send a game. Must stay plain data. */
export type World = {
  width: number;
  height: number;
  impulsePower: number;
  bodies: Body[];
};

/** The only way to change a world from outside the simulation */
export type Command =
  | { type: "follow"; id: string; target: Vec }
  | { type: "release"; id: string }
  | { type: "resize"; width: number; height: number };

export type GameEvent =
  { type: "hit"; hero: string; enemy: string } | { type: "wall"; id: string };

export const speedOf = ({ vx, vy }: Body) => Math.hypot(vx, vy);
