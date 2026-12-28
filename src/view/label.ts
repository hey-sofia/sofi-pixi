import { Container, Graphics, Text } from "pixi.js";

const INK = 0x202a52;

/** Words on a rounded background, centred on their position */
export class Label extends Container {
  private readonly background = new Graphics();
  private readonly text: Text;
  private colour?: number;

  constructor(
    fontFamily: string,
    private readonly fontSize: number,
  ) {
    super();
    this.text = new Text({
      anchor: 0.5,
      // sharp enough for when the world is zoomed out, or in
      resolution: Math.max(window.devicePixelRatio, 2),
      style: { fill: INK, fontFamily, fontSize },
    });
    this.addChild(this.background, this.text);
  }

  show(text: string, colour = 0xffffff) {
    this.visible = true;
    if (text === this.text.text && colour === this.colour) return;
    this.text.text = text;
    this.colour = colour;
    const width = this.text.width + this.fontSize * 1.1;
    const height = this.fontSize * 1.65;
    this.background
      .clear()
      .roundRect(-width / 2, -height / 2, width, height, height / 2)
      .fill(colour);
  }

  /** Moves it, staying inside of a world this wide */
  place(x: number, y: number, worldWidth: number) {
    const room = this.background.width / 2 + 10;
    this.position.set(
      Math.max(Math.min(x, worldWidth - room), room),
      Math.max(y, 30),
    );
  }
}
