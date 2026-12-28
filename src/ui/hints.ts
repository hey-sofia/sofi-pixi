import { Application, BitmapText, Container, Rectangle } from "pixi.js";
import type { Attachment } from "../input/heroControls";
import { infoText } from "../types/ui/text/info";

const X_PADDING = 20;
const BUTTON_GAP = 10;

const HINTS: Record<Attachment, string> = {
  attached: "To free mouse, right-click twice",
  releasing: "Right-click again",
  free: "Mouse freed! Right-click on logo to re-attach",
};

/** Explains how to free the hero from the mouse, and attach it again */
export class Hints extends Container {
  private constructor(
    private readonly texts: Record<Attachment, BitmapText>,
    private readonly screen: Rectangle,
    private readonly buttonArea: Rectangle,
  ) {
    super({ children: Object.values(texts) });
    this.show("attached");
    this.place();
  }

  static async create(app: Application, buttonArea: Rectangle) {
    const hints = new Hints(
      {
        attached: await infoText(HINTS.attached),
        releasing: await infoText(HINTS.releasing),
        free: await infoText(HINTS.free),
      },
      app.screen,
      buttonArea,
    );
    app.renderer.on("resize", () => hints.place());
    return hints;
  }

  show(attachment: Attachment) {
    for (const text of Object.values(this.texts)) text.visible = false;
    this.texts[attachment].visible = true;
  }

  /** Puts texts in the top right, or below the button if they'd overlap */
  private place() {
    for (const text of Object.values(this.texts)) {
      const x = this.screen.width - text.width - X_PADDING;
      const overlapsButton = x < this.buttonArea.right + X_PADDING;
      text.position.set(
        x,
        overlapsButton ? this.buttonArea.bottom + BUTTON_GAP : text.height,
      );
    }
  }
}
