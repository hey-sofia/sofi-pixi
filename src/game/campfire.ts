import type { Body, Slush, World } from "../sim/world";
import { speedOf } from "../sim/world";
import { newGame } from "./newGame";

/** The fire grows along with the group, as there'd be no room otherwise */
export const LEVELS = [
  { fellas: 6, radius: 160 },
  { fellas: 7, radius: 160 },
  { fellas: 8, radius: 172 },
  { fellas: 9, radius: 179 },
];
/** How long everyone has to stay rosy, in seconds */
export const HOLD = 3;

const SLUSH = { drag: 0.9, pull: 0.3, core: 36 };
/** Seconds to get completely warm, or cold again */
const WARM_UP = 1.5;
/** How warm a fella has to be to count */
const ROSY = 0.5;
/** Anyone sliding faster than this is too dazed to count */
const DAZED_SPEED = 8;
/** Gap left around the slush, and the hero, when fellas start */
const CLEARANCE = 60;

export type Warmth = { warmth: number; rosy: boolean };

export type CampfireGame = {
  level: number;
  /** `ready` waits for the player, before the first level */
  phase: "ready" | "playing" | "cleared" | "finished";
  /** By id */
  fellas: Map<string, Warmth>;
  /** How long everyone has been rosy for, in seconds */
  held: number;
  /** Time taken in this level, and in all of them so far */
  seconds: number;
  total: number;
};

const enemiesIn = ({ bodies }: World) =>
  bodies.filter(({ role }) => role === "enemy");

/** Sets up the first level, replacing the enemies in the world */
export function newCampfire(world: World, random: () => number): CampfireGame {
  const game: CampfireGame = {
    level: 0,
    phase: "ready",
    fellas: new Map(),
    held: 0,
    seconds: 0,
    total: 0,
  };
  setUp(world, game, random);
  return game;
}

/** Moves on when the player asks to: to play, the next level, or a new game */
export function next(world: World, game: CampfireGame, random: () => number) {
  if (game.phase === "playing") return;
  if (game.phase === "finished") {
    game.level = 0;
    game.total = 0;
  }
  if (game.phase === "cleared") game.level++;
  if (game.phase !== "ready") setUp(world, game, random);
  game.phase = "playing";
}

function setUp(world: World, game: CampfireGame, random: () => number) {
  const { fellas, radius } = LEVELS[game.level];
  const { width, height } = world;
  const fire = { x: width / 2, y: height / 2 };
  world.slush = { ...fire, ...SLUSH, radius };

  const fresh = newGame({ width, height, sprites: fellas + 1, random });
  const enemies = enemiesIn(fresh).map((enemy) => ({
    ...enemy,
    // never reused, so that nobody is mistaken for someone from before
    id: `enemy-${world.nextEnemy++}`,
  }));
  // the hero stays where the player has it
  const heroes = world.bodies.filter(({ role }) => role === "hero");
  for (const enemy of enemies) {
    for (const hero of heroes) {
      moveOutside(enemy, hero, hero.radius + enemy.radius + CLEARANCE);
    }
    moveOutside(enemy, fire, radius + CLEARANCE);
  }
  world.bodies = [...heroes, ...enemies];

  game.fellas = new Map(
    enemies.map(({ id }) => [id, { warmth: 0, rosy: false }]),
  );
  game.held = 0;
  game.seconds = 0;
}

function moveOutside(
  body: Body,
  { x, y }: { x: number; y: number },
  to: number,
) {
  const dx = body.x - x;
  const dy = body.y - y;
  const distance = Math.hypot(dx, dy);
  if (distance >= to) return;
  body.x = x + (distance === 0 ? 1 : dx / distance) * to;
  body.y = y + (distance === 0 ? 0 : dy / distance) * to;
}

const byFire = ({ x, y }: Body, fire: Slush) =>
  Math.hypot(x - fire.x, y - fire.y) <= fire.radius;

/** Call after the world has moved on by the same number of seconds */
export function updateCampfire(
  world: World,
  game: CampfireGame,
  seconds: number,
) {
  if (!world.slush || game.phase === "ready") return;
  for (const enemy of enemiesIn(world)) {
    const near = byFire(enemy, world.slush);
    const change = (near ? seconds : -seconds) / WARM_UP;
    const before = game.fellas.get(enemy.id)?.warmth ?? 0;
    const warmth = Math.min(Math.max(before + change, 0), 1);
    // leaving the fire stops a fella counting straight away
    const rosy = near && warmth >= ROSY && speedOf(enemy) <= DAZED_SPEED;
    game.fellas.set(enemy.id, { warmth, rosy });
  }
  // the world carries on after a win, but it can't be undone
  if (game.phase !== "playing") return;

  game.seconds += seconds;
  game.held = countRosy(game) === game.fellas.size ? game.held + seconds : 0;
  if (game.held < HOLD) return;
  game.total += game.seconds;
  game.phase = game.level === LEVELS.length - 1 ? "finished" : "cleared";
}

export const countRosy = ({ fellas }: CampfireGame) =>
  [...fellas.values()].filter(({ rosy }) => rosy).length;
