import type { Body, CharacterId, Vec } from "../sim/world";

/**
 * Speeds, in world units per tick, that switch a character to their fast pose
 * and back. They differ so that the pose doesn't flicker around one speed.
 */
const SPEEDS: Record<CharacterId, { start: number; stop: number }> = {
  logo: { start: 6, stop: 3 },
  lilFella: { start: 8, stop: 6 },
};
/** Sideways speed needed before anyone turns round */
const TURN = 2;

/** Works out how to draw a body from how it has been moving */
export class Pose {
  fast = false;
  facingRight = false;
  private last?: Vec;

  update({ character, x, y }: Body, ticks: number) {
    const { x: lastX, y: lastY } = this.last ?? { x, y };
    this.last = { x, y };
    if (ticks <= 0) return;
    // measured from the distance covered, as a following body's own velocity
    // fades over the course of a long frame
    const vx = (x - lastX) / ticks;
    const vy = (y - lastY) / ticks;
    const { start, stop } = SPEEDS[character];
    this.fast = Math.hypot(vx, vy) > (this.fast ? stop : start);
    if (Math.abs(vx) > TURN) this.facingRight = vx > 0;
  }
}
