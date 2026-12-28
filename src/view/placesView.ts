import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { CHARACTERS } from "../game/looks";
import {
  campfireArea,
  choicesOn,
  HOLDS,
  lookOf,
  picnicArea,
} from "../game/places";
import type { Choice, HeldId, Places } from "../game/places";
import type { Body, World } from "../sim/world";
import { MAX_SPRITES } from "../sim/world";
import type { SceneTextures } from "../utils/assets";
import type { CharacterTextures } from "./bodySprites";
import { drawBlanket } from "./blanket";
import { Flames } from "./flames";
import { Label } from "./label";

/** The same as the pond, so that one can turn into the other */
const ICE = 0xdce8f8;
const INK = 0x2d2955;
const PALE = 0xf4f4f8;
const DANGER = 0xf0686f;
const WARNING = 0xf9a8a8;
const GOLD = 0xffd36b;
const PEACH = 0xf7b98b;
const LILAC = 0xb7c3f3;
const PINK = 0xf5b5d3;

type Look = {
  name: string;
  texture: Texture;
  tint: number;
  /** Turns red as it's held, as it can't be undone */
  danger?: boolean;
};

type Drawn = {
  base: Sprite;
  /** The part of the background that has filled up so far */
  fill: Sprite;
  mask: Graphics;
  label: Label;
};

type Scene = {
  places: Places;
  world: World;
  hero: Body;
  /** Pixels in a world unit */
  scale: number;
  /** How far the ice has spread over the whole screen, from 0 to 1 */
  freeze: number;
  /** Whether nobody has hold of the hero */
  heroFree: boolean;
  seconds: number;
};

/** Draws the picnic and the campfire, and what can be done at them */
export class PlacesView extends Container {
  /** Goes in front of everyone, unlike the rest */
  readonly labels = new Container({ eventMode: "none" });

  private readonly ice = new Graphics();
  private readonly flames: Flames;
  private readonly blanket = new Graphics();
  private readonly basket: Sprite;
  private readonly choices = new Container();
  private readonly colours = new Graphics();
  private readonly drawn = new Map<HeldId, Drawn>();
  private readonly ring = new Graphics();
  private readonly callout: Label;
  private readonly still = matchMedia("(prefers-reduced-motion: reduce)");
  private blanketSize = "";

  constructor(
    private readonly art: SceneTextures,
    private readonly characters: CharacterTextures,
    private readonly fontFamily: string,
  ) {
    super({ eventMode: "none" });
    this.flames = new Flames(art.flames);
    this.basket = new Sprite({
      texture: art.picnic,
      anchor: 0.5,
      tint: PEACH,
    });
    this.callout = new Label(fontFamily, 26);
    this.choices.addChild(this.colours);
    this.addChild(
      this.ice,
      this.flames,
      this.blanket,
      this.basket,
      this.choices,
    );
    this.labels.addChild(this.ring, this.callout);
  }

  draw(scene: Scene) {
    this.scale.set(scene.scale);
    this.labels.scale.set(scene.scale);
    this.drawCampfire(scene);
    this.drawPicnic(scene);
    this.drawCallout(scene);
  }

  private drawCampfire({ places, world, freeze, seconds }: Scene) {
    const { x, y, radius, fire } = campfireArea(
      world,
      places.campfire.openness,
    );
    const everything = Math.hypot(world.width, world.height);
    const size = radius + (everything - radius) * freeze ** 2;
    this.ice
      .clear()
      .circle(x, y, size * 1.25)
      .fill({ color: 0xffe3b0, alpha: 0.22 })
      .circle(x, y, size)
      .fill(ICE)
      .stroke({ color: INK, width: 5 });
    this.flames.position.set(x, y);
    this.flames.setSize(fire * 2);
    if (!this.still.matches) this.flames.animate(seconds);
  }

  private drawPicnic({ places, world, freeze }: Scene) {
    const { openness, page } = places.picnic;
    const { x, y, width, height } = picnicArea(world, openness);
    const size = `${Math.round(width)} ${Math.round(height)}`;
    if (size !== this.blanketSize) drawBlanket(this.blanket, width, height);
    this.blanketSize = size;
    this.blanket.position.set(x, y);
    this.blanket.visible = freeze === 0;

    // packed away to make room for the choices
    this.basket.visible = freeze === 0 && openness < 1;
    this.basket.position.set(x, y - 8);
    this.basket.setSize(124 * (1 - openness));

    const showing = freeze === 0 && openness > 0.6;
    this.choices.visible = showing;
    for (const { label } of this.drawn.values()) label.visible = false;
    if (!showing) return;
    this.choices.alpha = (openness - 0.6) / 0.4;

    const choices = choicesOn(page, world);
    for (const [id, { base, fill, mask }] of this.drawn) {
      const visible = choices.some((choice) => choice.id === id);
      base.visible = fill.visible = mask.visible = visible;
    }
    this.colours.clear();
    for (const choice of choices) {
      if (choice.id === "colour") this.drawColour(choice, places.tint);
      else this.drawChoice(choice, choice.id, places, world);
    }
  }

  private drawColour({ x, y, radius, tint }: Choice, chosen: number | null) {
    const isChosen = tint === chosen;
    if (isChosen) this.colours.circle(x, y, radius + 8).fill(0xffffff);
    this.colours
      .circle(x, y, radius)
      .fill(tint)
      .stroke({ color: 0x8a3040, width: isChosen ? 5 : 3 });
  }

  private drawChoice(
    { x, y, radius }: Choice,
    id: HeldId,
    places: Places,
    world: World,
  ) {
    const drawn = this.drawn.get(id) ?? this.add(id);
    const { base, fill, mask, label } = drawn;
    const look = this.lookFor(id, places, world);
    const usable = canUse(id, world);
    const progress = usable ? (places.held[id] ?? 0) / HOLDS[id] : 0;
    const size = radius * (places.hovered === id ? 2.4 : 2);

    base.texture = fill.texture = look.texture;
    base.position.set(x, y);
    fill.position.set(x, y);
    base.setSize(size);
    fill.setSize(size);
    base.alpha = usable ? 1 : 0.45;
    // usually fills up with its own colour, so it has to start without it
    base.tint = progress > 0 && !look.danger ? PALE : look.tint;
    fill.tint = look.danger ? DANGER : look.tint === PALE ? GOLD : look.tint;
    fill.visible = progress > 0;
    mask
      .clear()
      .rect(x - size, y + size / 2 - size * progress, size * 2, size)
      .fill(0xffffff);

    label.show(look.name);
    label.alpha = this.choices.alpha;
    label.position.set(x, y + 76);
  }

  private add(id: HeldId) {
    const mask = new Graphics();
    const drawn: Drawn = {
      base: new Sprite({ anchor: 0.5 }),
      fill: new Sprite({ anchor: 0.5, mask }),
      mask,
      label: new Label(this.fontFamily, 19),
    };
    this.choices.addChild(drawn.base, drawn.fill, drawn.mask);
    // on the blanket, so that the dog can go in front of it
    this.addChild(drawn.label);
    this.drawn.set(id, drawn);
    return drawn;
  }

  /** Says what's about to happen, above the dog so that they don't hide it */
  private drawCallout({ places, world, hero, freeze, heroFree }: Scene) {
    const { hovered, held, picnic, visited } = places;
    this.ring.clear();
    this.callout.visible = false;
    if (freeze > 0) return;

    if (heroFree) {
      this.callout.show("Pick me up!");
      this.callout.place(hero.x, hero.y - 80, world.width);
      return;
    }
    if (!hovered) {
      if (visited || picnic.open) return;
      const { x, y, height } = picnicArea(world, 0);
      this.callout.show("Bring the dog over");
      this.callout.place(x, y - height / 2 - 30, world.width);
      return;
    }

    const seconds = held[hovered] ?? 0;
    const { name, danger } = this.lookFor(hovered, places, world);
    const left = Math.ceil(HOLDS[hovered] - seconds);
    const text =
      reasonAgainst(hovered, world) ??
      (danger && seconds > 0 ? `Keep holding... ${left}` : name);
    this.callout.show(text, danger ? WARNING : undefined);
    this.callout.place(hero.x, hero.y - 84, world.width);

    if (hovered !== "play") return;
    const from = -Math.PI / 2;
    const progress = seconds / HOLDS.play;
    this.ring
      .circle(hero.x, hero.y, hero.radius + 10)
      .stroke({ color: INK, width: 10, alpha: 0.2 });
    if (progress === 0) return;
    this.ring
      .beginPath()
      .arc(
        hero.x,
        hero.y,
        hero.radius + 10,
        from,
        from + progress * Math.PI * 2,
      )
      .stroke({ color: GOLD, width: 10, cap: "round" });
  }

  private lookFor(id: HeldId, places: Places, world: World): Look {
    const { art, characters } = this;
    switch (id) {
      case "add":
        return {
          name: "Add",
          texture: characters.lilFella.idle,
          tint: CHARACTERS.lilFella.tint,
        };
      case "lilFella":
      case "logo":
        return {
          name: CHARACTERS[id].name,
          texture: characters[id].idle,
          tint: lookOf(places, id).tint,
        };
      case "shockwave":
        return {
          name: "Shockwave",
          texture: art.shockwave,
          tint: CHARACTERS.lilFella.tint,
        };
      case "shuffle":
        return { name: "Shuffle", texture: art.shuffle, tint: 0xa9e5c3 };
      case "letGo":
        return { name: "Let go", texture: characters.logo.fast, tint: LILAC };
      case "sendHome":
        return { name: "Send home", texture: art.home, tint: PINK };
      case "back":
        return { name: "Back", texture: art.back, tint: PALE };
      case "newest": {
        const newest = world.bodies[world.bodies.length - 1];
        const isFriend = newest.role === "enemy";
        const character = isFriend ? newest.character : "lilFella";
        const tint = isFriend ? newest.tint : CHARACTERS.lilFella.tint;
        return {
          name: "Newest",
          texture: characters[character].idle,
          tint,
          danger: true,
        };
      }
      case "everyone":
        return {
          name: "Everyone",
          texture: art.home,
          tint: PINK,
          danger: true,
        };
      case "play":
        return {
          name: "Play Everybody Warm",
          texture: art.flames[0],
          tint: GOLD,
        };
    }
  }
}

/** Why a choice wouldn't do anything at the moment */
function reasonAgainst(id: HeldId, { bodies }: World) {
  if (id in CHARACTERS && bodies.length >= MAX_SPRITES) {
    return `That's all ${MAX_SPRITES} of us!`;
  }
  if ((id === "newest" || id === "everyone") && bodies.length <= 1) {
    return "Everyone's gone home";
  }
  return null;
}

const canUse = (id: HeldId, world: World) => reasonAgainst(id, world) === null;
