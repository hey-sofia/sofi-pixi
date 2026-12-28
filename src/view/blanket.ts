import { Graphics } from "pixi.js";

const INK = 0x8a3040;
const CLOTH = 0xfbd3dc;
/** The underside, which is what shows on the outside of a roll */
const UNDERSIDE = 0xf4b6c4;
const CHECK = 36;
/** How thick the ends are when they're completely rolled up */
const ROLL = 30;

/** The same small nudge every time, so that the lines stay put as it unrolls */
const wobble = (i: number) => Math.sin(i * 12.9898) * 2.2;

/** Half the thickness of the ends. The cloth left in them is their area. */
export const rollRadius = (rolledUp: number) => ROLL * Math.sqrt(rolledUp);

/**
 * Draws a chequered picnic blanket around 0, 0, with both ends rolled up.
 * @param rolledUp From 1 to 0, when it's completely flat
 */
export function drawBlanket(
  g: Graphics,
  width: number,
  height: number,
  rolledUp: number,
) {
  const roll = rollRadius(rolledUp);
  const right = width / 2 - roll;
  const bottom = height / 2;
  g.clear()
    .moveTo(-right, -bottom + 2)
    .quadraticCurveTo(-right / 2, -bottom - 4, 0, -bottom + 1)
    .quadraticCurveTo(right / 2, -bottom + 5, right, -bottom - 1)
    .quadraticCurveTo(right + 3, 0, right - 1, bottom)
    .quadraticCurveTo(right / 2, bottom + 4, 0, bottom)
    .quadraticCurveTo(-right / 2, bottom - 4, -right + 1, bottom)
    .quadraticCurveTo(-right - 3, 0, -right, -bottom + 2)
    .fill(CLOTH)
    .stroke({ color: INK, width: 5, join: "round" });

  // counted from the middle, so that they're uncovered as the ends roll away
  const across = Math.floor((right - 6) / CHECK);
  const down = Math.floor((bottom - 6) / CHECK);
  for (let i = -across; i <= across; i++) {
    const x = i * CHECK;
    g.moveTo(x + wobble(i), -bottom + 4).quadraticCurveTo(
      x + wobble(i + 50) * 2,
      0,
      x + wobble(i + 90),
      bottom - 4,
    );
  }
  for (let i = -down; i <= down; i++) {
    const y = i * CHECK;
    g.moveTo(-right + 4, y + wobble(i + 20)).quadraticCurveTo(
      0,
      y + wobble(i + 60) * 2,
      right - 4,
      y + wobble(i + 30),
    );
  }
  g.stroke({ color: INK, width: 2, alpha: 0.75 });

  for (let i = -across; i < across; i++) {
    for (let j = -down; j < down; j++) {
      if ((i & 1) === 0 && (j & 1) === 0) {
        g.rect(i * CHECK + 3, j * CHECK + 3, CHECK - 6, CHECK - 6);
      }
    }
  }
  g.fill({ color: INK, alpha: 0.13 });

  if (roll > 4) {
    drawRoll(g, -1, right, bottom, roll);
    drawRoll(g, 1, right, bottom, roll);
    return;
  }
  for (let y = -bottom + 10; y < bottom - 5; y += 12) {
    const tilt = wobble(Math.round(y));
    g.moveTo(-right, y).lineTo(-right - 11, y + tilt);
    g.moveTo(right, y).lineTo(right + 11, y - tilt);
  }
  g.stroke({ color: INK, width: 3, cap: "round" });
}

/** A rolled up end, seen from slightly below so that its spiral shows */
function drawRoll(
  g: Graphics,
  side: -1 | 1,
  /** How far it has rolled from the middle */
  distance: number,
  bottom: number,
  radius: number,
) {
  const x = side * distance;
  const top = -bottom - 5;
  const end = bottom;
  const depth = radius * 0.5;
  g.moveTo(x - radius, end)
    .lineTo(x - radius, top + depth)
    .quadraticCurveTo(x - radius, top, x, top)
    .quadraticCurveTo(x + radius, top, x + radius, top + depth)
    .lineTo(x + radius, end)
    .fill(UNDERSIDE)
    .stroke({ color: INK, width: 5, join: "round" });

  // the checks go round with it
  const turned = distance / radius;
  const step = CHECK / radius;
  const start = Math.ceil((-Math.PI / 2 - turned) / step);
  for (let i = start; i * step + turned < Math.PI / 2; i++) {
    const at = x + side * Math.sin(i * step + turned) * radius;
    g.moveTo(at, top + depth).lineTo(at + wobble(i), end);
  }
  for (let y = -bottom + CHECK / 2; y < end - 4; y += CHECK) {
    g.moveTo(x - radius, y).quadraticCurveTo(x, y - depth / 2, x + radius, y);
  }
  g.stroke({ color: INK, width: 2, alpha: 0.6 });

  g.ellipse(x, end, radius, depth).fill(CLOTH).stroke({ color: INK, width: 4 });
  const TURNS = 2;
  const POINTS = 28;
  for (let i = 0; i <= POINTS; i++) {
    const along = i / POINTS;
    const angle = side * (along * TURNS * Math.PI * 2 + turned);
    const out = along * radius * 0.8;
    const px = x + Math.cos(angle) * out;
    const py = end + Math.sin(angle) * out * 0.5;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.stroke({ color: INK, width: 3, cap: "round", join: "round" });
}
