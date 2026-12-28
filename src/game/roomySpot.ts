import { RADIUS } from "../sim/commands";
import { distanceTo } from "../sim/collision";
import type { Vec, World } from "../sim/world";

const TRIES = 20;

/** Picks a random place to add a sprite, away from everything else if possible */
export function roomySpot(world: World, random: () => number): Vec {
  const within = (size: number) =>
    size < RADIUS * 2 ? size / 2 : RADIUS + random() * (size - RADIUS * 2);

  let best = { x: 0, y: 0 };
  let mostRoom = -Infinity;
  for (let i = 0; i < TRIES; i++) {
    const spot = { x: within(world.width), y: within(world.height) };
    const room = Math.min(
      ...world.bodies.map(({ x, y }) => Math.hypot(x - spot.x, y - spot.y)),
      ...(world.solids ?? []).map((solid) => distanceTo(solid, spot) + RADIUS),
    );
    if (room > mostRoom) {
      best = spot;
      mostRoom = room;
    }
  }
  return best;
}
