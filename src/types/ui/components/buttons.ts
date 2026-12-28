import { Color, Text, Ticker } from "pixi.js";
import "@pixi/layout";
import {
  LayoutContainer,
  LayoutContainerOptions,
} from "@pixi/layout/components";
import { tweenColor, UIColors } from "../colors";
import { uiLabel } from "../text/labels";

export type UIButtonOptions = LayoutContainerOptions & {
  labelText: string;
  onPress: () => void;
};

/** Basic UI button component */
export class UIButton extends LayoutContainer {
  private labelText: string;
  private uiLabel?: Text = undefined;

  private readonly idleFill = UIColors.LILAC_FILL;
  private readonly hoverFill = UIColors.LILAC_STROKE;
  private readonly animationSpeed = 0.15;

  private fromFill = new Color(this.idleFill);
  private toFill = new Color(this.idleFill);
  private currentFill = new Color(this.idleFill);

  private elapsed = 0;
  private isAnimating = false;

  constructor(o: UIButtonOptions, ticker: Ticker) {
    super(o);
    this.eventMode = "static";
    this.cursor = "pointer";

    this.labelText = o.labelText;
    this.uiLabel = uiLabel(this.labelText);

    if (!this.uiLabel) return;

    this.addChild(this.uiLabel);

    this.setEventHandlers();
    this.on("pointertap", o.onPress);
    ticker.add((t) => this.animate(t.deltaMS / 1000), this);
  }

  private setEventHandlers() {
    this.on("pointerover", this.onPointerOver);
    this.on("pointerout", this.onPointerOut);
  }

  private animate(deltaSeconds: number) {
    if (!this.isAnimating) return;

    this.elapsed += deltaSeconds;
    const t = Math.min(this.elapsed / this.animationSpeed, 1);

    this.currentFill = tweenColor(this.fromFill, this.toFill, t);

    this.updateBackground(this.currentFill);

    if (t >= 1) this.isAnimating = false;
  }

  private startAnimation(targetHex: number) {
    this.fromFill = this.currentFill;
    this.toFill = new Color(targetHex);

    this.elapsed = 0;
    this.isAnimating = true;
  }

  private updateBackground(color: Color): void {
    if (!this.layout) return;

    this.layout.setStyle({
      backgroundColor: color.toHexa(),
    });
  }
  private onPointerOver() {
    this.startAnimation(this.hoverFill);
  }

  private onPointerOut() {
    this.startAnimation(this.idleFill);
  }
}
