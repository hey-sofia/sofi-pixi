import { Color, Container, Graphics, Sprite, Texture } from "pixi.js";
import type { Warmth } from "../game/campfire";
import { TICKS_PER_SECOND } from "../sim/step";
import type { Body, World } from "../sim/world";
import { tweenColor } from "../types/ui/colors";
import { Mood } from "./mood";
import type { Face } from "./mood";
import { Pose } from "./pose";

type Poses = {
  idle: Texture;
  fast: Texture;
  /** Two drawings for anything that's animated */
  faces: Partial<Record<Face, Texture[]>>;
};
/** The dog has stopped once they're slower than this, per tick */
const STOPPED = 0.5;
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
  /** Ids of everyone who's just been knocked into */
  bumped?: ReadonlySet<string>;
  /** Whether everyone's on a slope, which keeps them awake */
  sloping?: boolean;
  /** Ids of everyone who's about to be sent home */
  worried?: ReadonlySet<string>;
  /** Shrinks the hero, so that they don't cover up what's underneath */
  heroSize?: number;
  /** Shrinks everyone else, as they come and go */
  friendSize?: number;
};
type Drawn = { sprite: Sprite; pose: Pose; mood: Mood; stars?: Container };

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
      bumped,
      sloping = false,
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
      const { pose, mood } = drawn;
      pose.update(body, seconds * TICKS_PER_SECOND);
      const isHero = body.role === "hero";
      mood.update(
        {
          speed: pose.speed,
          // friends are always drifting about, so that doesn't keep them busy
          busy: isHero ? pose.speed > STOPPED : pose.fast,
          bumped: !isHero && (sloping || !!bumped?.has(body.id)),
          // nobody nods off during a game
          sleepy: !warmths,
        },
        seconds,
      );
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
    const { sprite, pose, mood } = drawn;
    const { idle, fast, faces } = this.textures[body.character];
    const drawings = mood.face && faces[mood.face];
    const frame = this.still.matches ? 0 : mood.frame(drawings?.length ?? 1);
    sprite.texture = drawings?.[frame] ?? (pose.fast ? fast : idle);
    sprite.rotation = 0;
    sprite.position.set(body.x * scale, body.y * scale);
    sprite.setSize(body.radius * 2 * scale);

    const flying = mood.face === "supersonic" && body.role === "enemy";
    if (body.character === "logo" || flying) {
      // everyone is drawn facing left
      const width = Math.abs(sprite.scale.x);
      // the Zs would be back to front if they slept facing right
      const flipped = pose.facingRight && mood.face !== "asleep";
      sprite.scale.x = flipped ? -width : width;
    }
    // points the way they're going, without ever being upside down
    if (flying) {
      const { heading } = pose;
      sprite.rotation = pose.facingRight
        ? Math.asin(Math.sin(heading))
        : -Math.asin(Math.sin(heading));
    }
  }

  private dressFella(
    drawn: Drawn,
    { radius, tint }: Body,
    scale: number,
    warm?: Warmth,
  ) {
    const { sprite, pose, mood } = drawn;
    sprite.tint = warm ? tintFor(warm) : tint;
    const moving = !this.still.matches;
    // these are clearer without the usual wobble and stars
    const dazed =
      pose.fast && mood.face !== "supersonic" && mood.face !== "startled";
    if (dazed && moving) sprite.rotation = Math.sin(this.time * 16) * 0.3;

    if (warm && !pose.fast && mood.face !== "supersonic") {
      const { rosy, cold } = this.textures.lilFella;
      sprite.texture = warm.rosy ? rosy : cold;
      const size = radius * 2 * scale;
      const squash = warm.rosy && moving ? Math.sin(this.time * 6) * 0.03 : 0;
      sprite.setSize(size * (1 + squash), size * (1 - squash));
      if (!warm.rosy && moving) {
        sprite.x += Math.sin(this.time * 55) * 2 * scale;
      }
    }

    if (dazed && !drawn.stars) {
      drawn.stars = this.stage.addChild(drawStars());
    }
    if (!drawn.stars) return;
    drawn.stars.visible = dazed;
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
    const mood = new Mood(character, Math.random);
    const drawn: Drawn = { sprite, pose: new Pose(), mood };
    this.drawn.set(id, drawn);
    this.stage.addChild(sprite);
    return drawn;
  }
}
