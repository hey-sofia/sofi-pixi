import { Color, Container, Graphics, Sprite, Texture } from "pixi.js";
import type { Warmth } from "../game/campfire";
import { TICKS_PER_SECOND } from "../sim/step";
import type { Body, World } from "../sim/world";
import { tweenColor } from "../types/ui/colors";
import { Pose } from "./pose";

type Poses = { idle: Texture; fast: Texture };
export type CharacterTextures = {
  logo: Poses;
  lilFella: Poses & { cold: Texture; rosy: Texture };
};

const COLD = new Color(0x86a9e6);
const ROSY = new Color(0xf58f8f);
/** Jumps when a fella turns rosy, so that it's clear who counts */
const tintFor = ({ warmth, rosy }: Warmth) =>
  tweenColor(COLD, ROSY, rosy ? 0.7 + warmth * 0.3 : warmth * 0.45);

type DrawOptions = {
  /** How long it's been since the last time */
  seconds?: number;
  /** How warm each fella is by id, if that matters */
  warmths?: ReadonlyMap<string, Warmth>;
  /** Ids of everyone who's about to be sent home */
  worried?: ReadonlySet<string>;
  /** Shrinks the hero, so that they don't cover up what's underneath */
  heroSize?: number;
  /** Shrinks everyone else, as they come and go */
  friendSize?: number;
};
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

  draw(
    { bodies }: World,
    scale: number,
    {
      seconds = 0,
      warmths,
      worried,
      heroSize = 1,
      friendSize = 1,
    }: DrawOptions = {},
  ) {
    this.time += seconds;
    const gone = new Set(this.drawn.keys());
    for (const body of bodies) {
      gone.delete(body.id);
      const drawn = this.drawn.get(body.id) ?? this.add(body);
      drawn.pose.update(body, seconds * TICKS_PER_SECOND);
      this.place(drawn, body, scale);
      if (body.character === "lilFella") {
        this.dressFella(drawn, body, scale, warmths?.get(body.id));
      }
      const size = body.role === "hero" ? heroSize : friendSize;
      const { x, y } = drawn.sprite.scale;
      drawn.sprite.scale.set(x * size, y * size);
      drawn.stars?.scale.set(scale * size);
      if (worried?.has(body.id) && !this.still.matches) {
        drawn.sprite.rotation = Math.sin(this.time * 24) * 0.14;
      } else if (body.character === "logo") {
        drawn.sprite.rotation = 0;
      }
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
    }
  }

  private dressFella(
    drawn: Drawn,
    { radius, tint }: Body,
    scale: number,
    warm?: Warmth,
  ) {
    const { sprite, pose } = drawn;
    sprite.tint = warm ? tintFor(warm) : tint;
    const moving = !this.still.matches;
    sprite.rotation = pose.fast && moving ? Math.sin(this.time * 16) * 0.3 : 0;

    if (warm && !pose.fast) {
      const { rosy, cold } = this.textures.lilFella;
      sprite.texture = warm.rosy ? rosy : cold;
      const size = radius * 2 * scale;
      const squash = warm.rosy && moving ? Math.sin(this.time * 6) * 0.03 : 0;
      sprite.setSize(size * (1 + squash), size * (1 - squash));
      if (!warm.rosy && moving) {
        sprite.x += Math.sin(this.time * 55) * 2 * scale;
      }
    }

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
