import { Sprite, Texture } from "pixi.js";

const FRAME_SECONDS = 0.11;
const TINT = 0xffc98a;

/** A flickering campfire, drawn on a round background like the characters */
export class Flames extends Sprite {
  /** Time drawn so far, in seconds */
  private time = 0;

  constructor(private readonly frames: Texture[]) {
    super({ texture: frames[0], anchor: 0.5, tint: TINT });
  }

  /** `seconds` is how long it's been since the last time */
  animate(seconds: number) {
    this.time += seconds;
    const frame = Math.floor(this.time / FRAME_SECONDS);
    this.texture = this.frames[frame % this.frames.length];
  }
}
