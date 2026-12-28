import { Graphics } from "pixi.js";

const INK = 0x8a3040;
const CLOTH = 0xfbd3dc;
const CHECK = 36;

/** The same small nudge every time, so that the lines stay put as it grows */
const wobble = (i: number) => Math.sin(i * 12.9898) * 2.2;

/** Draws a chequered picnic blanket of any size around 0, 0 */
export function drawBlanket(g: Graphics, width: number, height: number) {
  const right = width / 2;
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

  // counted from the middle, so that more appear at the edges as it unfolds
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

  for (let y = -bottom + 10; y < bottom - 5; y += 12) {
    const tilt = wobble(Math.round(y));
    g.moveTo(-right, y).lineTo(-right - 11, y + tilt);
    g.moveTo(right, y).lineTo(right + 11, y - tilt);
  }
  g.stroke({ color: INK, width: 3, cap: "round" });
}
