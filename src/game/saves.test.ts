import { describe, expect, it } from "vitest";
import { MAX_SPRITES } from "../sim/world";
import { isNewBest, noBests, recordWin } from "./bests";
import type { CampfireGame } from "./campfire";
import { newGame } from "./newGame";
import { readBests, readFriends } from "./saves";

const won = (changes: Partial<CampfireGame>): CampfireGame => ({
  level: 0,
  phase: "cleared",
  fellas: new Map(),
  held: 3,
  seconds: 30,
  total: 30,
  ...changes,
});
/** What comes back after being saved */
const reload = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe("best times", () => {
  it("keeps the first time without calling it a new best", () => {
    const { bests, win } = recordWin(noBests(), won({ seconds: 30.12 }));
    expect(bests).toEqual({ rounds: [30.1, null, null, null], total: null });
    expect(isNewBest(win.round)).toBe(false);
  });

  it("only replaces a time with a faster one", () => {
    const { bests } = recordWin(noBests(), won({ seconds: 30 }));
    const slower = recordWin(bests, won({ seconds: 31 }));
    expect(slower.bests).toEqual(bests);
    expect(isNewBest(slower.win.round)).toBe(false);

    const faster = recordWin(bests, won({ seconds: 29 }));
    expect(faster.bests.rounds[0]).toBe(29);
    expect(isNewBest(faster.win.round)).toBe(true);
  });

  it("doesn't count a time that would look the same", () => {
    const { bests } = recordWin(noBests(), won({ seconds: 30.04 }));
    const { win } = recordWin(bests, won({ seconds: 29.96 }));
    expect(isNewBest(win.round)).toBe(false);
  });

  it("times the whole game after the last round", () => {
    const last = won({ phase: "finished", level: 3, seconds: 40, total: 150 });
    const { bests } = recordWin(noBests(), last);
    expect(bests).toEqual({ rounds: [null, null, null, 40], total: 150 });
  });

  it("can be saved and read again", () => {
    const { bests } = recordWin(noBests(), won({}));
    expect(readBests(reload(bests))).toEqual(bests);
  });

  it.each([
    null,
    "fast",
    {},
    { rounds: [1], total: null },
    { rounds: [1, 2, 3, -4], total: null },
    { rounds: [1, 2, 3, "4"], total: null },
    { rounds: [1, 2, 3, 4] },
  ])("ignores %j", (saved) => {
    expect(readBests(saved)).toBeNull();
  });
});

describe("friends", () => {
  const friends = [
    { character: "logo" as const, tint: 0xf5b5d3 },
    { character: "lilFella" as const, tint: 0 },
  ];

  it("come back in the same order", () => {
    const looks = readFriends(reload(friends))!;
    const { bodies } = newGame({
      width: 1200,
      height: 750,
      sprites: looks.length + 1,
      looks,
      random: () => 0.4,
    });
    expect(bodies.slice(1)).toMatchObject(friends);
  });

  it("leaves out anyone it doesn't recognise", () => {
    const strangers = [
      null,
      { character: "toString", tint: 1 },
      { character: "logo", tint: -1 },
      { character: "logo", tint: 0x1000000 },
      { character: "logo" },
    ];
    expect(readFriends([...strangers, ...friends])).toEqual(friends);
  });

  it("leaves room for the hero", () => {
    const crowd = Array.from({ length: 80 }, () => friends[0]);
    expect(readFriends(crowd)).toHaveLength(MAX_SPRITES - 1);
  });

  it.each([null, {}, "lilFella", []])("ignores %j", (saved) => {
    expect(readFriends(saved)).toBeNull();
  });
});
