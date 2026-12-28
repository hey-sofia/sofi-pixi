import { Sprite, Texture } from "pixi.js";
import type { Body, CharacterId } from "../sim/world";

export function createBodySprite(
  { character, radius, x, y }: Body,
  textures: Record<CharacterId, Texture>,
) {
  const sprite = new Sprite({
    texture: textures[character],
    anchor: 0.5,
    position: { x, y },
    eventMode: "static",
    cursor: "none",
  });
  sprite.setSize(radius * 2);
  return sprite;
}
