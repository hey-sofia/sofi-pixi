import { Container, Sprite, Texture } from "pixi.js";
import type { Body, CharacterId, World } from "../sim/world";

/** Keeps a sprite on the stage for every body in the world */
export class BodySprites {
  private readonly sprites = new Map<string, Sprite>();

  constructor(
    private readonly stage: Container,
    private readonly textures: Record<CharacterId, Texture>,
  ) {}

  get(id: string) {
    return this.sprites.get(id);
  }

  draw({ bodies }: World, scale: number) {
    const gone = new Set(this.sprites.keys());
    for (const body of bodies) {
      gone.delete(body.id);
      const sprite = this.sprites.get(body.id) ?? this.add(body);
      sprite.position.set(body.x * scale, body.y * scale);
      sprite.setSize(body.radius * 2 * scale);
    }
    for (const id of gone) {
      this.sprites.get(id)?.destroy();
      this.sprites.delete(id);
    }
  }

  private add({ id, role, character, tint }: Body) {
    const sprite = new Sprite({
      texture: this.textures[character],
      tint,
      anchor: 0.5,
      // only the hero can be clicked, so that enemies don't block the buttons
      eventMode: role === "hero" ? "static" : "none",
      cursor: "none",
    });
    this.sprites.set(id, sprite);
    this.stage.addChild(sprite);
    return sprite;
  }
}
