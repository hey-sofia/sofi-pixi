import { Sprite, Texture } from "pixi.js";
import type { Body, CharacterId } from "../sim/world";

export function createBodySprite(
  { character }: Body,
  textures: Record<CharacterId, Texture>,
) {
  return new Sprite({
    texture: textures[character],
    anchor: 0.5,
    eventMode: "static",
    cursor: "none",
  });
}

export function placeBodySprite(
  sprite: Sprite,
  { x, y, radius }: Body,
  scale: number,
) {
  sprite.position.set(x * scale, y * scale);
  sprite.setSize(radius * 2 * scale);
}
