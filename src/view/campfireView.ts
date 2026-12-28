import { Assets, Container, Sprite, Texture } from "pixi.js";
import type { Slush } from "../sim/world";

const FRAMES = 8;
const FRAME_SECONDS = 0.11;
/** In world units */
const FLAMES_SIZE = 125;
/** The glow spills a little way past the slush */
const GLOW_SPREAD = 1.45;

export async function loadCampfire() {
  const load = (name: string) => Assets.load<Texture>(`${name}.svg`);
  const [slush, glow, ...frames] = await Promise.all([
    load("slush"),
    load("glow"),
    ...Array.from({ length: FRAMES }, (_, i) => load(`campfire-${i + 1}`)),
  ]);
  return { slush, glow, frames };
}

/** The fire and the slush around it, which go underneath everyone */
export class CampfireView extends Container {
  private readonly slush: Sprite;
  private readonly glow: Sprite;
  private readonly flames: Sprite;
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)");
  /** Time drawn so far, in seconds */
  private time = 0;

  constructor(private readonly art: Awaited<ReturnType<typeof loadCampfire>>) {
    super({ eventMode: "none" });
    this.slush = new Sprite({ texture: art.slush, anchor: 0.5 });
    this.glow = new Sprite({ texture: art.glow, anchor: 0.5 });
    this.flames = new Sprite({
      texture: art.frames[0],
      anchor: { x: 0.5, y: 0.58 },
    });
    this.flames.setSize(FLAMES_SIZE);
    this.addChild(this.slush, this.glow, this.flames);
  }

  /** `seconds` is how long it's been since the last time */
  draw({ x, y, radius }: Slush, scale: number, seconds: number) {
    if (!this.still.matches) this.time += seconds;
    this.position.set(x * scale, y * scale);
    this.scale.set(scale);
    this.slush.setSize(radius * 2);
    this.flames.texture =
      this.art.frames[Math.floor(this.time / FRAME_SECONDS) % FRAMES];
    // two slow waves that rarely line up, so it flickers without flashing
    const flicker =
      Math.sin(this.time * 2.3) * 0.6 + Math.sin(this.time * 5.1) * 0.4;
    this.glow.setSize(radius * 2 * GLOW_SPREAD * (1 + flicker * 0.04));
    this.glow.alpha = 0.88 + flicker * 0.1;
  }
}
