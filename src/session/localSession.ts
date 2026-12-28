import { step, TICKS_PER_SECOND } from "../sim/step";
import type { Command, GameEvent, World } from "../sim/world";

/**
 * Runs a world on this device in fixed ticks, so that it behaves the same
 * whatever the frame rate.
 */
export class LocalSession {
  private pending: Command[] = [];
  /** Time since the last tick, as a fraction of a tick */
  private elapsed = 0;

  constructor(private readonly world: World) {}

  send(command: Command) {
    this.pending.push(command);
  }

  /**
   * Moves time on, and returns what happened along with the world to draw.
   * That world is a copy, brought forward to this exact moment, so motion is
   * smooth on any screen and the hero doesn't lag behind the pointer.
   */
  advance(seconds: number): { world: World; events: GameEvent[] } {
    const events: GameEvent[] = [];
    this.elapsed += seconds * TICKS_PER_SECOND;
    while (this.elapsed >= 1) {
      events.push(...step(this.world, this.pending));
      this.pending = [];
      this.elapsed -= 1;
    }

    const world = structuredClone(this.world);
    step(world, this.pending, this.elapsed);
    return { world, events };
  }
}
