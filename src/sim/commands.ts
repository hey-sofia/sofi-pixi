import { MAX_ENEMY_SPEED, MAX_SPRITES, speedOf } from "./world";
import type { Body, Command, World } from "./world";

export const RADIUS = 50;
const FLOAT_SPEED = 2.7;

/** Speed a shockwave adds right next to its centre, and far away from it */
const SHOCKWAVE_NEAR = 60;
const SHOCKWAVE_FAR = 12;
/** Distance over which a shockwave weakens to a third of its extra strength */
const SHOCKWAVE_REACH = 400;

const SHUFFLE_SPEED = 25;
/** Turning by this much each time spreads any number of directions evenly */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const enemiesIn = ({ bodies }: World) =>
  bodies.filter(({ role }) => role === "enemy");

export function spawn(
  world: World,
  { character, tint, at, angle }: Extract<Command, { type: "spawn" }>,
) {
  if (world.bodies.length >= MAX_SPRITES) return;
  world.bodies.push({
    id: `enemy-${world.nextEnemy++}`,
    role: "enemy",
    character,
    tint,
    x: at.x,
    y: at.y,
    vx: Math.cos(angle) * FLOAT_SPEED,
    vy: Math.sin(angle) * FLOAT_SPEED,
    radius: RADIUS,
    mass: 3,
    motion: { kind: "floating" },
  });
}

export function shockwave(world: World, centre: Body) {
  for (const enemy of enemiesIn(world)) {
    if (enemy === centre) continue;
    const dx = enemy.x - centre.x;
    const dy = enemy.y - centre.y;
    const distance = Math.hypot(dx, dy);
    const strength =
      SHOCKWAVE_FAR +
      (SHOCKWAVE_NEAR - SHOCKWAVE_FAR) * Math.exp(-distance / SHOCKWAVE_REACH);

    // if perfectly stacked any direction will do
    enemy.vx += (distance === 0 ? 1 : dx / distance) * strength;
    enemy.vy += (distance === 0 ? 0 : dy / distance) * strength;
    enemy.motion = { kind: "free" };

    // repeated shockwaves would otherwise add up
    const excess = speedOf(enemy) / MAX_ENEMY_SPEED;
    if (excess > 1) {
      enemy.vx /= excess;
      enemy.vy /= excess;
    }
  }
}

export function shuffle(world: World, angle: number) {
  enemiesIn(world).forEach((enemy, i) => {
    const direction = angle + i * GOLDEN_ANGLE;
    enemy.vx = Math.cos(direction) * SHUFFLE_SPEED;
    enemy.vy = Math.sin(direction) * SHUFFLE_SPEED;
    enemy.motion = { kind: "free" };
  });
}
