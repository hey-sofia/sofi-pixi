import { step, TICKS_PER_SECOND } from "../sim/step";
import type { Command, GameEvent, World } from "../sim/world";

/**
 * Runs a world on this device. Every frame moves the real world on, rather
 * than drawing a prediction of it, so nothing on screen is ever taken back.
 */
export class LocalSession {
  constructor(private readonly world: World) {}

  /** Applies a command from this moment on */
  send(command: Command) {
    step(this.world, [command], 0);
  }

  /** Moves time on, and returns what happened along with the world to draw */
  advance(seconds: number): { world: Readonly<World>; events: GameEvent[] } {
    const events = step(this.world, [], seconds * TICKS_PER_SECOND);
    return { world: this.world, events };
  }
}
