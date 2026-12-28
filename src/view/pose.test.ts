import { describe, expect, it } from "vitest";
import type { Body, CharacterId } from "../sim/world";
import { Pose } from "./pose";

/** Moves a body by each of `steps`, one per frame of `ticks` */
function moved(character: CharacterId, steps: number[], ticks = 1) {
  const body = { character, x: 500, y: 500 } as Body;
  const pose = new Pose();
  pose.update(body, ticks);
  for (const step of steps) {
    body.x += step;
    pose.update(body, ticks);
  }
  return pose;
}

describe("Pose", () => {
  it("starts off slow, wherever the body is", () => {
    expect(moved("logo", []).fast).toBe(false);
  });

  it("goes fast when moving fast, and stops when slow again", () => {
    expect(moved("lilFella", [20]).fast).toBe(true);
    expect(moved("lilFella", [20, 1]).fast).toBe(false);
  });

  it("doesn't flicker at a speed between the two limits", () => {
    expect(moved("logo", [4]).fast).toBe(false);
    expect(moved("logo", [20, 4]).fast).toBe(true);
  });

  it("goes by speed, however long the frame was", () => {
    expect(moved("logo", [10], 4).fast).toBe(false);
    expect(moved("logo", [5], 0.5).fast).toBe(true);
  });

  it("faces the way the body is going, and stays that way at rest", () => {
    expect(moved("logo", [10]).facingRight).toBe(true);
    expect(moved("logo", [10, 0, 0]).facingRight).toBe(true);
    expect(moved("logo", [10, -10]).facingRight).toBe(false);
  });
});
