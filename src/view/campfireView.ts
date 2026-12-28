import { Container, Sprite } from "pixi.js";
import type { Vec } from "../sim/world";
import type { SceneTextures } from "../utils/assets";
import { Flames } from "./flames";

/** Half the size of the fire during a game, in world units */
export const FIRE_RADIUS = 50;
/** The glow spills a little way past the slush */
const GLOW_SPREAD = 1.45;

/** The fire and the slush around it, which go underneath everyone */
export class CampfireView extends Container {
  private readonly slush: Sprite;
  private readonly glow: Sprite;
  private readonly flames: Flames;
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)");
  /** Time drawn so far, in seconds */
  private time = 0;

  constructor({ slush, glow, flames }: SceneTextures) {
    super({ eventMode: "none" });
    this.slush = new Sprite({ texture: slush, anchor: 0.5 });
    this.glow = new Sprite({ texture: glow, anchor: 0.5 });
    this.flames = new Flames(flames);
    this.addChild(this.slush, this.glow, this.flames);
  }

  /**
   * @param radius Size of the slush
   * @param seconds How long it's been since the last time
   */
  draw(
    { x, y, radius, fire }: Vec & { radius: number; fire: number },
    scale: number,
    seconds: number,
  ) {
    if (!this.still.matches) {
      this.time += seconds;
      this.flames.animate(seconds);
    }
    this.position.set(x * scale, y * scale);
    this.scale.set(scale);
    this.slush.setSize(radius * 2);
    this.flames.setSize(fire * 2);
    // two slow waves that rarely line up, so it flickers without flashing
    const flicker =
      Math.sin(this.time * 2.3) * 0.6 + Math.sin(this.time * 5.1) * 0.4;
    this.glow.setSize(radius * 2 * GLOW_SPREAD * (1 + flicker * 0.04));
    this.glow.alpha = 0.88 + flicker * 0.1;
  }
}
