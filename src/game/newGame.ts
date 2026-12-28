import type { World } from "../sim/world";

const ENEMY_FLOAT_SPEED = 2.7;

type Options = {
  width: number;
  height: number;
  phone: boolean;
  /** Direction the enemy starts floating in, in radians */
  enemyAngle: number;
};

export function newGame({ width, height, phone, enemyAngle }: Options): World {
  const radius = phone ? 45 : 50;
  const size = radius * 2;
  const heroStart = { x: width / 2 + size, y: size };

  return {
    width,
    height,
    impulsePower: phone ? 4.4 : 4.6,
    bodies: [
      {
        id: "hero",
        role: "hero",
        character: "logo",
        ...heroStart,
        vx: 0,
        vy: 0,
        radius,
        mass: 1,
        motion: { kind: "following", target: heroStart },
      },
      {
        id: "enemy",
        role: "enemy",
        character: "lilFella",
        x: width - size,
        // keep clear of the top wall on short screens
        y: Math.max((height - size * 3) / 2, radius),
        vx: Math.cos(enemyAngle) * ENEMY_FLOAT_SPEED,
        vy: Math.sin(enemyAngle) * ENEMY_FLOAT_SPEED,
        radius,
        mass: 3,
        motion: { kind: "floating" },
      },
    ],
  };
}
