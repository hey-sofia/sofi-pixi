import type { Body, Vec } from "./world";

const distance = (a: Vec, b: Vec) => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.sqrt(dx * dx + dy * dy);
};

export const touching = (a: Body, b: Body) =>
  distance(a, b) <= a.radius + b.radius;

/**
 * Returns the push resulting from `a` hitting `b`, or `null` if they are not
 * moving towards each other (in which case velocities should be left alone).
 */
export function collisionResponse(
  a: Body,
  b: Body,
  impulsePower: number,
): Vec | null {
  const gap = distance(a, b);
  if (gap === 0) return null;

  const nx = (b.x - a.x) / gap;
  const ny = (b.y - a.y) / gap;

  // speed in animation-sense, rather than physics
  const speed = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (speed <= 0) return null;

  const impulse = (impulsePower * speed) / (a.mass + b.mass);
  return { x: impulse * nx, y: impulse * ny };
}

/**
 * Moves two bodies directly apart until they no longer overlap.
 * @param share How much of the distance `a` moves, with `b` moving the rest
 */
export function separate(a: Body, b: Body, share = 1) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const gap = Math.hypot(dx, dy);
  const overlap = a.radius + b.radius - gap;
  if (overlap <= 0) return;

  // if perfectly stacked any direction will do
  const x = (gap === 0 ? 1 : dx / gap) * overlap;
  const y = (gap === 0 ? 0 : dy / gap) * overlap;
  a.x += x * share;
  a.y += y * share;
  b.x -= x * (1 - share);
  b.y -= y * (1 - share);
}

/**
 * Keeps a body on screen, sending it back inwards from any wall it hits.
 * @returns whether a wall was hit
 */
export function bounceOffWalls(body: Body, width: number, height: number) {
  const { radius } = body;
  const right = width - radius;
  const bottom = height - radius;
  let hit = false;

  if (body.x < radius) {
    body.x = radius;
    body.vx = Math.abs(body.vx);
    hit = true;
  } else if (body.x > right) {
    body.x = Math.max(right, radius);
    body.vx = -Math.abs(body.vx);
    hit = true;
  }

  if (body.y < radius) {
    body.y = radius;
    body.vy = Math.abs(body.vy);
    hit = true;
  } else if (body.y > bottom) {
    body.y = Math.max(bottom, radius);
    body.vy = -Math.abs(body.vy);
    hit = true;
  }

  return hit;
}
