import { Container, Graphics } from "pixi.js";
import type { Vec } from "../sim/world";
import pond from "./pond.svg?raw";

const ICE = 0xdce8f8;
const INK = 0x2d2955;
/** Width and height of the drawing of the pond */
const POND_SIZE = 1440;

type Size = { width: number; height: number };

/**
 * The frozen pond that Everybody Warm is played on. The sandbox has a round
 * window onto the same pond, which grows until it covers the whole screen.
 */
export class IceView extends Container {
  private readonly ice = new Graphics();
  private readonly marks = new Graphics().svg(pond);
  private readonly window = new Graphics();

  constructor() {
    super({ eventMode: "none" });
    this.marks.pivot.set(POND_SIZE / 2);
    this.marks.mask = this.window;
    this.addChild(this.ice, this.marks, this.window);
  }

  draw(
    { width, height }: Size,
    { x, y, radius }: Vec & { radius: number },
    scale: number,
  ) {
    this.scale.set(scale);
    this.ice
      .clear()
      .circle(x, y, radius * 1.25)
      .fill({ color: 0xffe3b0, alpha: 0.22 })
      .circle(x, y, radius)
      .fill(ICE)
      .stroke({ color: INK, width: 5 });
    this.window.clear().circle(x, y, radius).fill(0xffffff);
    // always covers the whole screen, so that it stays put as the window grows
    this.marks.position.set(width / 2, height / 2);
    this.marks.scale.set(Math.max(width, height) / POND_SIZE);
  }
}
