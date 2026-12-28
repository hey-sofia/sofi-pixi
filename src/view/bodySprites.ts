import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { TICKS_PER_SECOND } from "../sim/step";
import type { Body, CharacterId, World } from "../sim/world";
import { Pose } from "./pose";

export type CharacterTextures = Record<
  CharacterId,
  { idle: Texture; fast: Texture }
>;

type Drawn = { sprite: Sprite; pose: Pose; stars?: Container };

/** Three stars that circle a knocked fella, in world units */
function drawStars() {
  const stars = new Container({ eventMode: "none" });
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    stars.addChild(
      new Graphics()
        .star(Math.cos(angle) * 58, Math.sin(angle) * 58, 5, 13, 6)
        .fill(0xffd36b)
        .stroke({ color: 0x8a5a44, width: 2 }),
    );
  }
  return stars;
}

/** Keeps a sprite on the stage for every body in the world */
export class BodySprites {
  private readonly drawn = new Map<string, Drawn>();
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)");
  /** Time drawn so far, in seconds */
  private time = 0;

  constructor(
    private readonly stage: Container,
    private readonly textures: CharacterTextures,
  ) {}

  get(id: string) {
    return this.drawn.get(id)?.sprite;
  }

  /** `seconds` is how long it's been since the last time */
  draw({ bodies }: World, scale: number, seconds = 0) {
    this.time += seconds;
    const gone = new Set(this.drawn.keys());
    for (const body of bodies) {
      gone.delete(body.id);
      const drawn = this.drawn.get(body.id) ?? this.add(body);
      drawn.pose.update(body, seconds * TICKS_PER_SECOND);
      this.place(drawn, body, scale);
    }
    for (const id of gone) {
      const { sprite, stars } = this.drawn.get(id)!;
      sprite.destroy();
      stars?.destroy({ children: true });
      this.drawn.delete(id);
    }
  }

  private place(drawn: Drawn, body: Body, scale: number) {
    const { sprite, pose } = drawn;
    const { idle, fast } = this.textures[body.character];
    sprite.texture = pose.fast ? fast : idle;
    sprite.position.set(body.x * scale, body.y * scale);
    sprite.setSize(body.radius * 2 * scale);

    if (body.character === "logo") {
      // the dog is drawn facing left
      const width = Math.abs(sprite.scale.x);
      sprite.scale.x = pose.facingRight ? -width : width;
      return;
    }

    const moving = pose.fast && !this.still.matches;
    sprite.rotation = moving ? Math.sin(this.time * 16) * 0.3 : 0;
    if (pose.fast && !drawn.stars) {
      drawn.stars = this.stage.addChild(drawStars());
    }
    if (!drawn.stars) return;
    drawn.stars.visible = pose.fast;
    drawn.stars.position.copyFrom(sprite.position);
    drawn.stars.scale.set(scale);
    drawn.stars.rotation = moving ? -this.time * 4 : 0;
  }

  private add({ id, role, character, tint }: Body) {
    const sprite = new Sprite({
      texture: this.textures[character].idle,
      tint,
      anchor: 0.5,
      // only the hero can be clicked, so that enemies don't block the buttons
      eventMode: role === "hero" ? "static" : "none",
      cursor: "none",
    });
    const drawn: Drawn = { sprite, pose: new Pose() };
    this.drawn.set(id, drawn);
    this.stage.addChild(sprite);
    return drawn;
  }
}
