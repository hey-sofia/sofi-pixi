import type { Body, Solid, Vec } from "./world";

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
 * @param bounce Fraction of speed kept
 * @returns whether a wall was hit
 */
export function bounceOffWalls(
  body: Body,
  width: number,
  height: number,
  bounce = 1,
) {
  const { radius } = body;
  const right = width - radius;
  const bottom = height - radius;
  let hit = false;

  if (body.x < radius) {
    body.x = radius;
    body.vx = Math.abs(body.vx) * bounce;
    hit = true;
  } else if (body.x > right) {
    body.x = Math.max(right, radius);
    body.vx = -Math.abs(body.vx) * bounce;
    hit = true;
  }

  if (body.y < radius) {
    body.y = radius;
    body.vy = Math.abs(body.vy) * bounce;
    hit = true;
  } else if (body.y > bottom) {
    body.y = Math.max(bottom, radius);
    body.vy = -Math.abs(body.vy) * bounce;
    hit = true;
  }

  return hit;
}

/** Fraction of speed kept after bouncing off something solid */
const SOLID_BOUNCE = 0.4;

const clamp = (value: number, limit: number) =>
  Math.min(Math.max(value, -limit), limit);

/** The way out of a solid, and how far away its edge is (negative inside) */
function edgeOf({ x, y, halfWidth, halfHeight, radius }: Solid, from: Vec) {
  const dx = from.x - x;
  const dy = from.y - y;
  const outX = dx - clamp(dx, halfWidth);
  const outY = dy - clamp(dy, halfHeight);
  const gap = Math.hypot(outX, outY);
  if (gap > 0) return { nx: outX / gap, ny: outY / gap, gap: gap - radius };

  // it's inside the box itself, so take the nearest side
  const toSide = halfWidth - Math.abs(dx);
  const toEnd = halfHeight - Math.abs(dy);
  return toSide < toEnd
    ? { nx: dx < 0 ? -1 : 1, ny: 0, gap: -toSide - radius }
    : { nx: 0, ny: dy > 0 ? 1 : -1, gap: -toEnd - radius };
}

/** How far a point is from the edge of a solid, negative if it's inside */
export const distanceTo = (solid: Solid, from: Vec) => edgeOf(solid, from).gap;

export function bounceOffSolid(body: Body, solid: Solid) {
  const { nx, ny, gap } = edgeOf(solid, body);
  const overlap = body.radius - gap;
  if (overlap <= 0) return;

  body.x += nx * overlap;
  body.y += ny * overlap;
  body.motion = { kind: "free" };
  const inwards = body.vx * nx + body.vy * ny;
  if (inwards >= 0) return;
  body.vx -= nx * inwards * (1 + SOLID_BOUNCE);
  body.vy -= ny * inwards * (1 + SOLID_BOUNCE);
}
