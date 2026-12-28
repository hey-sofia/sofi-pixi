import type { Point, Rectangle } from "pixi.js";
import type { PhysicsSprite } from "../types/sprites/PhysicsSprite";
import { collisionDetected, collisionResponse, separate } from "./collision";

// All speeds are in pixels per 60fps frame, matching Pixi's `ticker.deltaTime`

/** Fraction of the distance to the mouse the hero covers per 60fps frame */
const FOLLOW_SPEED = 0.4;
/** Fraction of velocity kept per 60fps frame */
const DAMPING = 0.99;
const MAX_ENEMY_SPEED = 80;
/** Limits how much speed the enemy keeps, and gains from the hero, in a hit */
const ENEMY_SPEED_KEPT = 0.9;
const HERO_SPEED_GAINED = 1.15;
/** Longest slice of time simulated in one go */
const MAX_STEP = 0.25;

export type World = {
  hero: PhysicsSprite;
  enemy: PhysicsSprite;
  mousePoint: Point;
  screen: Rectangle;
  impulsePower: number;
  /** Until the enemy collides with something it floats at a constant speed */
  hasCollided: boolean;
};

/**
 * Advances the world by `deltaTime`, split into slices small enough that
 * sprites can't pass through each other between collision checks.
 */
export function updateWorld(world: World, deltaTime: number) {
  let remaining = deltaTime;
  while (remaining > 0) {
    const dt = Math.min(remaining, stepSize(world));
    step(world, dt);
    remaining -= dt;
  }
}

function stepSize({ hero, enemy, mousePoint }: World) {
  const heroSpeed = hero.attachedToMouse
    ? -Math.log(1 - FOLLOW_SPEED) *
      Math.hypot(mousePoint.x - hero.x, mousePoint.y - hero.y)
    : speedOf(hero);
  const speed = heroSpeed + speedOf(enemy) || 1;

  const maxTravel = Math.min(hero.radius, enemy.radius) / 2;
  return Math.min(MAX_STEP, maxTravel / speed);
}

function step(world: World, dt: number) {
  const { hero, enemy, mousePoint, screen, impulsePower } = world;
  const damping = Math.pow(DAMPING, dt);

  if (hero.attachedToMouse) {
    const dx = mousePoint.x - hero.x;
    const dy = mousePoint.y - hero.y;
    // kept up to date so that hits, and releasing the mouse, carry momentum
    hero.velocity.set(dx * FOLLOW_SPEED, dy * FOLLOW_SPEED);

    // always less than 1, so the hero can't overshoot the mouse
    const follow = 1 - Math.pow(1 - FOLLOW_SPEED, dt);
    hero.x += dx * follow;
    hero.y += dy * follow;
  } else {
    hero.velocity.x *= damping;
    hero.velocity.y *= damping;
    hero.x += hero.velocity.x * dt;
    hero.y += hero.velocity.y * dt;
  }

  if (world.hasCollided) {
    enemy.velocity.x *= damping;
    enemy.velocity.y *= damping;
  }
  enemy.x += enemy.velocity.x * dt;
  enemy.y += enemy.velocity.y * dt;

  // track collision, apply small impact to hero and big impact to enemy
  if (collisionDetected(hero, enemy)) {
    world.hasCollided = true;

    const push = collisionResponse(enemy, hero, impulsePower);
    if (push) {
      // without this an enemy trapped against a wall gets faster and faster
      const maxSpeed =
        speedOf(enemy) * ENEMY_SPEED_KEPT + speedOf(hero) * HERO_SPEED_GAINED;

      hero.velocity.x = push.x * enemy.mass * 0.1;
      hero.velocity.y = push.y * enemy.mass * 0.1;

      enemy.velocity.x = -(push.x * hero.mass);
      enemy.velocity.y = -(push.y * hero.mass);
      limitSpeed(enemy.velocity, Math.min(maxSpeed, MAX_ENEMY_SPEED));
    }
    separate(enemy, hero);
  }

  if (enemy.bounceOffWalls(screen)) {
    world.hasCollided = true;
    // the wall may have pushed the enemy back into the hero
    if (collisionDetected(hero, enemy)) separate(hero, enemy);
  }

  // while attached the hero follows the mouse, even past the edges
  if (!hero.attachedToMouse) hero.bounceOffWalls(screen);
}

const speedOf = ({ velocity }: PhysicsSprite) =>
  Math.hypot(velocity.x, velocity.y);

function limitSpeed(velocity: Point, max: number) {
  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed > max) {
    velocity.set((velocity.x / speed) * max, (velocity.y / speed) * max);
  }
}
