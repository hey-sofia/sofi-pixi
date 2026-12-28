import { describe, expect, it } from "vitest";
import type { CharacterId } from "../sim/world";
import { Mood } from "./mood";

const FRAME = 1 / 60;
const CALM = { speed: 0, busy: false, bumped: false, sleepy: true };
const BUMP = { ...CALM, bumped: true };
const MOVING = { ...CALM, speed: 20, busy: true };

const moodOf = (character: CharacterId) => new Mood(character, () => 0.5);

/** Everything they did over a number of seconds, in order */
function watch(mood: Mood, seconds: number, moment = CALM) {
  const seen: Mood["face"][] = [];
  for (let i = 0; i < Math.round(seconds / FRAME); i++) {
    mood.update(moment, FRAME);
    if (seen.length === 0 || seen[seen.length - 1] !== mood.face) {
      seen.push(mood.face);
    }
  }
  return seen;
}

describe("a lil fella's mood", () => {
  it("peeks now and then, yawns, and then falls asleep", () => {
    const seen = watch(moodOf("lilFella"), 60);
    expect(seen.slice(0, 5)).toEqual([null, "peek", "blink", "peek", null]);
    expect(seen.slice(-2)).toEqual(["yawn", "asleep"]);
  });

  it("wakes up with a start when bumped, just the once", () => {
    const mood = moodOf("lilFella");
    watch(mood, 60);
    expect(watch(mood, FRAME, BUMP)).toEqual(["startled"]);
    expect(watch(mood, 0.3, { ...BUMP, busy: true })).toEqual(["startled"]);
    expect(watch(mood, 2)).toEqual(["startled", null]);
    expect(watch(mood, FRAME, BUMP)).toEqual([null]);
  });

  it("stays awake while being bumped into", () => {
    const mood = moodOf("lilFella");
    for (let i = 0; i < 20; i++) {
      expect(watch(mood, 10)).not.toContain("asleep");
      watch(mood, FRAME, BUMP);
    }
  });

  it("doesn't yawn or sleep when it isn't allowed to", () => {
    const seen = watch(moodOf("lilFella"), 90, { ...CALM, sleepy: false });
    expect(seen).not.toContain("yawn");
    expect(seen).not.toContain("asleep");
  });
});

describe("the dog's mood", () => {
  it("pants after stopping", () => {
    const mood = moodOf("logo");
    expect(watch(mood, 1, MOVING)).toEqual([null]);
    expect(watch(mood, 1)).toEqual([null, "pant"]);
  });

  it("wakes up straight away when moved", () => {
    const mood = moodOf("logo");
    expect(watch(mood, 60).pop()).toBe("asleep");
    expect(watch(mood, FRAME, MOVING)).toEqual([null]);
  });
});

describe("supersonic", () => {
  it.each(["lilFella", "logo"] as const)(
    "is only for the fastest: %s",
    (id) => {
      const mood = moodOf(id);
      expect(watch(mood, 0.5, { ...MOVING, speed: 25 })).toEqual([null]);
      expect(watch(mood, 0.5, { ...MOVING, speed: 80 })).toEqual([
        null,
        "supersonic",
      ]);
      // long enough to be seen
      expect(watch(mood, 0.2, MOVING)).toEqual(["supersonic"]);
      expect(watch(mood, 0.2, MOVING)).toEqual(["supersonic", null]);
    },
  );

  it("takes over from being startled, after a moment", () => {
    const mood = moodOf("lilFella");
    watch(mood, 60);
    watch(mood, FRAME, BUMP);
    const flying = { ...MOVING, speed: 60 };
    expect(watch(mood, 0.2, flying)).toEqual(["startled"]);
    expect(watch(mood, 0.3, flying)).toEqual(["startled", "supersonic"]);
    expect(watch(mood, 1, MOVING)).toEqual(["supersonic", null]);
  });

  it("isn't for a single jump, like tapping to move", () => {
    const mood = moodOf("logo");
    watch(mood, FRAME, { ...MOVING, speed: 300 });
    expect(watch(mood, 0.5, MOVING)).toEqual([null]);
  });

  it("swaps between its drawings", () => {
    const mood = moodOf("lilFella");
    const frames = new Set<number>();
    for (let i = 0; i < 30; i++) {
      mood.update({ ...MOVING, speed: 80 }, FRAME);
      frames.add(mood.frame(2));
    }
    expect([...frames]).toEqual([0, 1]);
  });
});
