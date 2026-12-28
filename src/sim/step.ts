import {
  bounceOffWalls,
  collisionResponse,
  separate,
  touching,
} from "./collision";
import { shockwave, shuffle, spawn } from "./commands";
import { MAX_ENEMY_SPEED, speedOf } from "./world";
import type { Body, Command, GameEvent, Slush, World } from "./world";

export const TICKS_PER_SECOND = 60;

/** Fraction of the distance to its target a following body covers per tick */
const FOLLOW_SPEED = 0.4;
/** Fraction of velocity kept per tick */
const DAMPING = 0.99;
/** Strength of a hero hitting an enemy */
const HERO_IMPULSE = 4.6;
/** Strength of enemies hitting each other. 2 would lose no speed at all. */
const ENEMY_IMPULSE = 1.9;
/** Fraction of speed kept after bouncing off the core of the slush */
const CORE_BOUNCE = 0.4;
/** Limits how much speed the enemy keeps, and gains from the hero, in a hit */
const ENEMY_SPEED_KEPT = 0.9;
const HERO_SPEED_GAINED = 1.15;
/** Longest slice of a tick simulated in one go */
const MAX_SLICE = 0.25;

/**
 * Applies `commands`, then advances the world by `ticks`. Each tick is split
 * into slices small enough that bodies can't pass through each other between
 * collision checks.
 */
export function step(
  world: World,
  commands: readonly Command[] = [],
  ticks = 1,
): GameEvent[] {
  for (const command of commands) apply(world, command);

  const events: GameEvent[] = [];
  let remaining = ticks;
  while (remaining > 0) {
    const dt = Math.min(remaining, sliceSize(world));
    advance(world, dt, events);
    remaining -= dt;
  }
  return events;
}

function apply(world: World, command: Command) {
  switch (command.type) {
    case "resize":
      world.width = command.width;
      world.height = command.height;
      return;
    case "spawn":
      return spawn(world, command);
    case "remove":
      world.bodies = world.bodies.filter(
        ({ id, role }) => id !== command.id || role === "hero",
      );
      return;
    case "shuffle":
      return shuffle(world, command.angle);
  }

  const body = world.bodies.find(({ id }) => id === command.id);
  if (!body) return;
  switch (command.type) {
    case "follow":
      body.motion = { kind: "following", target: command.target };
      return;
    case "release":
      body.motion = { kind: "free" };
      return;
    case "shockwave":
      return shockwave(world, body);
  }
}

function sliceSize({ bodies }: World) {
  const top = { hero: 0, enemy: 0 };
  let smallest = Infinity;
  for (const body of bodies) {
    const { motion, role, radius } = body;
    const speed =
      motion.kind === "following"
        ? -Math.log(1 - FOLLOW_SPEED) *
          Math.hypot(motion.target.x - body.x, motion.target.y - body.y)
        : speedOf(body);
    top[role] = Math.max(top[role], speed);
    smallest = Math.min(smallest, radius);
  }

  return Math.min(MAX_SLICE, smallest / 2 / (top.hero + top.enemy || 1));
}

function advance(world: World, dt: number, events: GameEvent[]) {
  const { bodies, width, height } = world;
  const heroes = bodies.filter(({ role }) => role === "hero");
  const enemies = bodies.filter(({ role }) => role === "enemy");

  if (world.slush) {
    for (const enemy of enemies) wade(enemy, world.slush, dt);
  }
  for (const body of bodies) move(body, dt);

  for (let i = 0; i < enemies.length; i++) {
    for (let j = i + 1; j < enemies.length; j++) {
      bump(enemies[i], enemies[j], events);
    }
  }

  for (const enemy of enemies) {
    for (const hero of heroes) {
      if (!touching(hero, enemy)) continue;
      enemy.motion = { kind: "free" };
      if (hit(hero, enemy)) {
        events.push({ type: "hit", a: hero.id, b: enemy.id });
      }
      separate(enemy, hero);
    }

    if (bounceOffWalls(enemy, width, height)) {
      enemy.motion = { kind: "free" };
      events.push({ type: "wall", id: enemy.id });
      // the wall may have pushed the enemy back into a hero
      for (const hero of heroes) separate(hero, enemy);
    }
  }

  if (world.slush) {
    for (const enemy of enemies) bounceOffCore(enemy, world.slush);
  }

  for (const hero of heroes) {
    // a following hero can go past the edges to reach its target
    if (hero.motion.kind === "following") continue;
    if (bounceOffWalls(hero, width, height)) {
      events.push({ type: "wall", id: hero.id });
    }
  }
}

function wade(body: Body, { x, y, radius, drag, pull }: Slush, dt: number) {
  const dx = x - body.x;
  const dy = y - body.y;
  const distance = Math.hypot(dx, dy);
  if (distance > radius) return;

  body.motion = { kind: "free" };
  const kept = Math.pow(drag, dt);
  // eases off in the middle, so that bodies come to rest there
  const gain = (pull * dt * Math.min(distance / 50, 1)) / (distance || 1);
  body.vx = body.vx * kept + dx * gain;
  body.vy = body.vy * kept + dy * gain;
}

function bounceOffCore(body: Body, { x, y, core }: Slush) {
  if (!core) return;
  const dx = body.x - x;
  const dy = body.y - y;
  const distance = Math.hypot(dx, dy);
  const nearest = core + body.radius;
  if (distance >= nearest) return;

  // straight up if it's exactly in the middle
  const nx = distance === 0 ? 0 : dx / distance;
  const ny = distance === 0 ? -1 : dy / distance;
  body.x = x + nx * nearest;
  body.y = y + ny * nearest;
  body.motion = { kind: "free" };
  const inwards = body.vx * nx + body.vy * ny;
  if (inwards >= 0) return;
  body.vx -= nx * inwards * (1 + CORE_BOUNCE);
  body.vy -= ny * inwards * (1 + CORE_BOUNCE);
}

function move(body: Body, dt: number) {
  const { motion } = body;
  if (motion.kind === "following") {
    const dx = motion.target.x - body.x;
    const dy = motion.target.y - body.y;
    // kept up to date so that hits, and being released, carry momentum
    body.vx = dx * FOLLOW_SPEED;
    body.vy = dy * FOLLOW_SPEED;

    // always less than 1, so it can't overshoot the target
    const follow = 1 - Math.pow(1 - FOLLOW_SPEED, dt);
    body.x += dx * follow;
    body.y += dy * follow;
    return;
  }

  if (motion.kind === "free") {
    const damping = Math.pow(DAMPING, dt);
    body.vx *= damping;
    body.vy *= damping;
  }
  body.x += body.vx * dt;
  body.y += body.vy * dt;
}

/** Two enemies share the impact evenly, according to their masses */
function bump(a: Body, b: Body, events: GameEvent[]) {
  if (!touching(a, b)) return;
  a.motion = { kind: "free" };
  b.motion = { kind: "free" };

  const push = collisionResponse(a, b, ENEMY_IMPULSE);
  if (push) {
    a.vx -= push.x * b.mass;
    a.vy -= push.y * b.mass;
    b.vx += push.x * a.mass;
    b.vy += push.y * a.mass;
    events.push({ type: "hit", a: a.id, b: b.id });
  }
  separate(a, b, 0.5);
}

/** Small impact on the hero, big impact on the enemy */
function hit(hero: Body, enemy: Body) {
  const push = collisionResponse(enemy, hero, HERO_IMPULSE);
  if (!push) return false;

  // without this an enemy trapped against a wall gets faster and faster
  const maxSpeed = Math.min(
    speedOf(enemy) * ENEMY_SPEED_KEPT + speedOf(hero) * HERO_SPEED_GAINED,
    MAX_ENEMY_SPEED,
  );

  hero.vx = push.x * enemy.mass * 0.1;
  hero.vy = push.y * enemy.mass * 0.1;
  enemy.vx = -(push.x * hero.mass);
  enemy.vy = -(push.y * hero.mass);

  const speed = speedOf(enemy);
  if (speed > maxSpeed) {
    enemy.vx = (enemy.vx / speed) * maxSpeed;
    enemy.vy = (enemy.vy / speed) * maxSpeed;
  }
  return true;
}
