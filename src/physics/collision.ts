import { Point } from "pixi.js";
import { PhysicsSprite } from "../types/sprites/PhysicsSprite";
import { distance } from "../utils/maths";

const IMPULSE_POWER = 4.6;

/** Detects whether a collision has occurred between two physics sprites */
const collisionDetected = (a: PhysicsSprite, b: PhysicsSprite) => {
  if (!a || !b) return false;

  const aShape = a.getShape();
  const bShape = b.getShape();

  if (aShape && bShape) {
    return aShape.strokeContains(bShape.x, bShape.y, b.width);
  }
  return distance(a.position, b.position) < a.radius + b.radius;
};

/**
 * Returns the push resulting from `a` hitting `b`, or `null` if they are not
 * moving towards each other (in which case velocities should be left alone).
 */
const collisionResponse = (
  a: PhysicsSprite,
  b: PhysicsSprite,
  impulsePower?: number,
) => {
  if (!a || !b) return null;

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distanceRaw = Math.sqrt(dx * dx + dy * dy);
  if (distanceRaw === 0) return null;

  const dPoint = new Point(dx, dy);
  const distanceNormalised = new Point(
    dPoint.x / distanceRaw,
    dPoint.y / distanceRaw,
  );

  const relativeVelocity = new Point(
    a.velocity.x - b.velocity.x,
    a.velocity.y - b.velocity.y,
  );

  // speed in animation-sense, rather than physics
  const speed =
    relativeVelocity.x * distanceNormalised.x +
    relativeVelocity.y * distanceNormalised.y;
  if (speed <= 0) return null;

  const power = impulsePower ?? IMPULSE_POWER;
  const impulse = (power * speed) / (a.mass + b.mass);

  return new Point(
    impulse * distanceNormalised.x,
    impulse * distanceNormalised.y,
  );
};

/** Moves `a` directly away from `b` until they no longer overlap */
const separate = (a: PhysicsSprite, b: PhysicsSprite) => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const gap = Math.hypot(dx, dy);
  const overlap = a.radius + b.radius - gap;
  if (overlap <= 0) return;

  // if perfectly stacked any direction will do
  a.x += (gap === 0 ? 1 : dx / gap) * overlap;
  a.y += (gap === 0 ? 0 : dy / gap) * overlap;
};

export { collisionDetected, collisionResponse, separate };
