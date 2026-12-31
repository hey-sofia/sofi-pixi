import { describe, expect, it } from "vitest";
import { step } from "../sim/step";
import type { Vec } from "../sim/world";
import { CHARACTERS, COLOURS } from "./looks";
import { newGame } from "./newGame";
import {
  campfireArea,
  choicesOn,
  closePlaces,
  easelArea,
  easelPacked,
  HOLDS,
  linesDrawn,
  lookOf,
  newPlaces,
  picnicArea,
  solidPlaces,
  updatePlaces,
} from "./places";
import type { Action, HeldId, Places, Size } from "./places";

const SIZE = { width: 1280, height: 800 };
const PHONE = { width: 645, height: 1395 };
const LANDSCAPE = { width: 1395, height: 645 };
const FAR = { x: 300, y: 300 };
const FRAME = 1 / 60;

/** Keeps the hero somewhere, and returns everything picked along the way */
function stay(
  places: Places,
  hero: Vec | null,
  seconds: number,
  { size = SIZE, steering = true } = {},
) {
  const picked: Action[] = [];
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    const action = updatePlaces(places, size, { hero, steering }, FRAME);
    if (action) picked.push(action);
  }
  return picked;
}

const find = (places: Places, id: HeldId, size = SIZE) =>
  choicesOn(places.picnic.page, size).find((choice) => choice.id === id)!;

/** Opens the picnic, by coming to the top of it between two choices */
function visitPicnic(size = SIZE) {
  const places = newPlaces();
  const { x, y, height } = picnicArea(size, 0);
  stay(places, { x: x + 60, y: y - height / 2 }, 0.8, { size });
  return places;
}

describe("picnic", () => {
  it("opens when the hero comes over, and closes after they've gone", () => {
    const places = visitPicnic();
    expect(places.picnic).toMatchObject({ open: true, openness: 1 });
    stay(places, FAR, 0.3);
    expect(places.picnic.open).toBe(true);
    stay(places, FAR, 1);
    expect(places.picnic).toMatchObject({ open: false, openness: 0 });
  });

  it("stays closed when the hero rushes past", () => {
    const places = newPlaces();
    stay(places, picnicArea(SIZE, 0), 0.05);
    stay(places, FAR, 0.5);
    expect(places.picnic.openness).toBe(0);
  });

  it("picks nothing if the hero stops where they came in", () => {
    const places = newPlaces();
    expect(stay(places, find(places, "shuffle"), 5)).toEqual([]);
    expect(places.picnic).toMatchObject({ open: true, page: "main" });
  });

  it.each(["shockwave", "shuffle", "letGo"] as const)(
    "picks %s once it's been held for long enough",
    (id) => {
      const places = visitPicnic();
      const choice = find(places, id);
      expect(stay(places, choice, HOLDS[id] - 0.1)).toEqual([]);
      expect(stay(places, choice, 0.2)).toEqual([id]);
      // only once, until the hero comes back to it
      expect(stay(places, choice, 5)).toEqual([]);
      stay(places, find(places, "add"), 0.1);
      expect(stay(places, choice, HOLDS[id] + 0.1)).toEqual([id]);
    },
  );

  it("drains a choice once the hero moves off it", () => {
    const places = visitPicnic();
    stay(places, find(places, "letGo"), 0.8);
    expect(places.held.letGo).toBeCloseTo(0.8);
    stay(places, find(places, "add"), 0.2);
    expect(places.held.letGo).toBeCloseTo(0.4);
  });

  it("doesn't pick anything if the player has left the hero there", () => {
    const places = visitPicnic();
    const away = { steering: false };
    expect(stay(places, find(places, "letGo"), 5, away)).toEqual([]);
    expect(places.picnic.open).toBe(true);
  });

  it("adds friends in the chosen colour for as long as it's held", () => {
    const places = visitPicnic();
    stay(places, find(places, "add"), 0.5);
    expect(places.picnic.page).toBe("add");
    expect(lookOf(places, "logo").tint).toBe(CHARACTERS.logo.tint);

    const mint = COLOURS[3].tint;
    const colours = choicesOn("add", SIZE);
    stay(
      places,
      colours.find(({ tint }) => tint === mint)!,
      0.05,
    );
    const picked = stay(places, find(places, "logo"), 1.6);
    expect(picked).toEqual(["logo", "logo", "logo"]);
    expect(lookOf(places, "logo")).toEqual({ character: "logo", tint: mint });
  });

  it("doesn't go straight back when a page appears under the hero", () => {
    const places = visitPicnic();
    stay(places, find(places, "add"), 5);
    expect(places.picnic.page).toBe("add");
  });

  it("takes three seconds to send everyone home", () => {
    const places = visitPicnic();
    stay(places, find(places, "sendHome"), 0.5);
    stay(places, find(places, "newest"), 0.1);
    const everyone = find(places, "everyone");
    expect(stay(places, everyone, 2.9)).toEqual([]);
    expect(stay(places, everyone, 0.2)).toEqual(["everyone"]);
  });

  it("slides up as it opens, to leave room for a finger", () => {
    const touch = { ...PHONE, lift: 100 };
    expect(picnicArea(touch, 0)).toEqual(picnicArea(PHONE, 0));
    expect(picnicArea(touch, 1).y).toBe(picnicArea(PHONE, 1).y - 100);
  });

  it("only has tilt on something that can be tipped", () => {
    const ids = (size: Size) => choicesOn("main", size).map(({ id }) => id);
    expect(ids(PHONE)).not.toContain("tilt");
    expect(ids({ ...PHONE, canTilt: true })).toContain("tilt");
  });

  it("closes when the hero is let go, and remembers the colour", () => {
    const places = visitPicnic();
    places.tint = COLOURS[2].tint;
    stay(places, null, 1);
    expect(places.picnic.open).toBe(false);
    closePlaces(places);
    expect(places.tint).toBe(COLOURS[2].tint);
  });

  it.each([
    ["phone", PHONE],
    ["desktop", SIZE],
    ["phone with tilt", { ...PHONE, canTilt: true }],
    ["phone with tilt, on its side", { ...LANDSCAPE, canTilt: true }],
  ])("fits every choice on the blanket without overlaps: %s", (_, size) => {
    const { x, y, width, height } = picnicArea(size, 1);
    expect(width).toBeLessThanOrEqual(size.width - 20);
    for (const page of ["main", "add", "sendHome"] as const) {
      const choices = choicesOn(page, size);
      for (const a of choices) {
        expect(Math.abs(a.x - x) + a.radius).toBeLessThan(width / 2);
        expect(Math.abs(a.y - y) + a.radius).toBeLessThan(height / 2);
        for (const b of choices) {
          if (a === b) continue;
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(
            a.radius + b.radius,
          );
        }
      }
    }
  });
});

describe("campfire", () => {
  it("starts a game once the hero has been held beside the fire, but not on the ice", () => {
    const places = newPlaces();
    const { x, y } = campfireArea(SIZE, 1);
    stay(places, { x: x - 60, y }, 0.3);
    stay(places, { x: x - 220, y }, 1);
    expect(stay(places, { x: x - 220, y }, 3)).toEqual([]);
    expect(places.campfire.open).toBe(true);
    expect(stay(places, { x: x - 100, y }, HOLDS.play - 0.1)).toEqual([]);
    expect(stay(places, { x: x - 100, y }, 0.2)).toEqual(["play"]);
  });
});

describe("easel", () => {
  /** By its legs, so that the dog doesn't cover up the face */
  const legs = (size: Size) => ({
    x: easelArea(size, 0).x,
    y: size.height - 60,
  });

  it.each([
    ["phone", PHONE],
    ["desktop", SIZE],
    ["phone on its side", LANDSCAPE],
  ])("draws a face, and then goes to the game: %s", (_, size) => {
    const places = newPlaces();
    expect(linesDrawn(places)).toBe(0);
    // it opens first, and the hold only starts after that
    expect(stay(places, legs(size), HOLDS.pullFaces + 0.2, { size })).toEqual(
      [],
    );
    expect(linesDrawn(places)).toBe(5);
    expect(places.picnic.open).toBe(false);
    expect(stay(places, legs(size), 0.3, { size })).toEqual(["pullFaces"]);
    // only once, for anyone who comes back to the page as they left it
    expect(stay(places, legs(size), 5, { size })).toEqual([]);
  });

  it("starts again with a blank character once the hero has gone", () => {
    const places = newPlaces();
    stay(places, legs(SIZE), 0.8);
    stay(places, FAR, 1.5);
    expect(places.easel).toMatchObject({ open: false, openness: 0, drawn: 0 });
    expect(linesDrawn(places)).toBe(0);
  });

  it("doesn't go anywhere if the player has left the hero there", () => {
    const away = { steering: false };
    expect(stay(newPlaces(), legs(SIZE), 5, away)).toEqual([]);
  });

  it("only packs away for the picnic if there's no room for both", () => {
    expect(easelPacked(visitPicnic(PHONE), PHONE)).toBe(1);
    expect(easelPacked(visitPicnic(SIZE), SIZE)).toBe(0);
  });

  it.each([
    ["narrow", { width: 500, height: 1800 }],
    ["phone", PHONE],
    ["desktop", SIZE],
  ])("fits beside the picnic: %s", (_, size) => {
    const { x, width } = easelArea(size, 0);
    const picnic = picnicArea(size, 0);
    // its drawings have some empty space at the sides
    expect(x - width * 0.43).toBeGreaterThan(0);
    expect(x + width * 0.43).toBeLessThan(picnic.x - picnic.width / 2);
  });

  it.each([
    ["phone", PHONE],
    ["desktop", SIZE],
    ["phone on its side", LANDSCAPE],
    ["narrow", { width: 500, height: 1800 }],
    ["tablet", { width: 820, height: 1180 }],
  ])("lets go of anyone who starts behind it or the picnic: %s", (_, size) => {
    for (let x = 50; x <= size.width - 50; x += 30) {
      for (let up = 50; up <= 290; up += 40) {
        const world = newGame({ ...size, sprites: 2, random: () => 0.4 });
        const fella = world.bodies[1];
        Object.assign(fella, { x, y: size.height - up });
        world.solids = solidPlaces(newPlaces(), size);
        step(world, [], 60);
        const covered = [easelArea(size, 0), picnicArea(size, 0)].filter(
          (area) =>
            Math.abs(fella.x - area.x) < area.width * 0.43 &&
            fella.y > area.y - area.height * 0.3,
        );
        expect({ x, up, covered }).toEqual({ x, up, covered: [] });
      }
    }
  });
});

describe("solid places", () => {
  it.each([
    [6, { x: 0, y: 1 }],
    [6, { x: 1, y: -1 }],
    [50, { x: 0, y: 1 }],
    [50, { x: -1, y: 0 }],
  ])("lets %i settle down in a pile, sliding towards %o", (sprites, way) => {
    const world = newGame({ ...PHONE, sprites, random: () => 0.4 });
    world.solids = solidPlaces(newPlaces(), PHONE);
    const long = Math.hypot(way.x, way.y);
    const slope = { x: way.x / long, y: way.y / long };
    step(world, [{ type: "tilt", slope }], 900);

    const before = world.bodies.map(({ x, y }) => ({ x, y }));
    step(world, [], 30);
    world.bodies.slice(1).forEach(({ x, y }, i) => {
      const from = before[i + 1];
      expect(Math.hypot(x - from.x, y - from.y)).toBeLessThan(6);
      expect(x).toBeGreaterThanOrEqual(50);
      expect(x).toBeLessThanOrEqual(PHONE.width - 50);
      expect(y).toBeGreaterThanOrEqual(50);
      expect(y).toBeLessThanOrEqual(PHONE.height - 50);
    });
  });

  it.each([
    ["phone", PHONE],
    ["desktop", SIZE],
  ])("leaves everything closed when the page opens: %s", (_, size) => {
    const random = () => 0.4;
    const [hero] = newGame({ ...size, sprites: 6, random }).bodies;
    const places = newPlaces();
    stay(places, hero, 1, { size });
    expect(places).toEqual(newPlaces());
  });

  it.each([
    ["phone", PHONE],
    ["desktop", SIZE],
  ])("keeps a full house on screen and off the picnic: %s", (_, size) => {
    const random = () => 0.4;
    const world = newGame({ ...size, sprites: 50, random });
    const places = newPlaces();
    const hero = picnicArea(size, 0);
    for (let i = 0; i < 600; i++) {
      updatePlaces(places, size, { hero, steering: true }, FRAME);
      world.solids = solidPlaces(places, size);
      step(world, i === 100 ? [{ type: "shuffle", angle: 1 }] : []);
    }
    const { x, y, width, height } = picnicArea(size, 1);
    for (const body of world.bodies.slice(1)) {
      expect(body.x).toBeGreaterThanOrEqual(body.radius);
      expect(body.x).toBeLessThanOrEqual(size.width - body.radius);
      expect(body.y).toBeGreaterThanOrEqual(body.radius);
      expect(body.y).toBeLessThanOrEqual(size.height - body.radius);
      // allowing for a bit of squashing in the crush
      const covers =
        Math.abs(body.x - x) < width / 2 && body.y > y - height / 2;
      expect(covers).toBe(false);
    }
  });

  it.each([
    ["phone", PHONE],
    ["desktop", SIZE],
  ])("lets go of anyone who starts behind the campfire: %s", (_, size) => {
    for (const x of [50, 70, 95, 120, 160]) {
      for (const y of [50, 70, 97, 120, 160]) {
        const world = newGame({ ...size, sprites: 2, random: () => 0.4 });
        const fella = world.bodies[1];
        Object.assign(fella, { x: size.width - x, y });
        world.solids = solidPlaces(newPlaces(), size);
        step(world, [], 60);
        const fire = campfireArea(size, 0);
        const gap = Math.hypot(fella.x - fire.x, fella.y - fire.y);
        expect(gap).toBeGreaterThan(fire.radius + fella.radius - 1);
      }
    }
  });
});
