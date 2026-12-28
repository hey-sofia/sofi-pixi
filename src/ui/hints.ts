import { BitmapText, Container } from "pixi.js";
import type { Attachment } from "../input/heroControls";
import { infoText } from "../types/ui/text/info";

const MARGIN = 20;

const HINTS: Record<Attachment, string> = {
  attached: "To free mouse, right-click twice",
  releasing: "Right-click again",
  free: "Mouse freed! Click the dog to pick them up",
};

/** Explains how to free the hero from the mouse, and attach it again */
export class Hints extends Container {
  private constructor(private readonly texts: Record<Attachment, BitmapText>) {
    super({ children: Object.values(texts), x: MARGIN, y: MARGIN });
    this.show("attached");
  }

  static async create() {
    return new Hints({
      attached: await infoText(HINTS.attached),
      releasing: await infoText(HINTS.releasing),
      free: await infoText(HINTS.free),
    });
  }

  show(attachment: Attachment) {
    for (const text of Object.values(this.texts)) text.visible = false;
    this.texts[attachment].visible = true;
  }
}
