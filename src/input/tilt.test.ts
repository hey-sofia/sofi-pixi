import { describe, expect, it } from "vitest";
import { downFrom, slopeBetween } from "./tilt";
import type { Turn } from "./tilt";

const slope = (level: Turn, now: Turn, screenAngle = 0) =>
  slopeBetween(downFrom(level), downFrom(now), screenAngle);

describe("slopeBetween", () => {
  const holds = [
    ["flat on a table", 0],
    ["in a hand", 45],
    ["upright", 90],
    ["lying down in bed", 130],
  ] as const;

  it.each(holds)("is flat however it's held to begin with: %s", (_, beta) => {
    const level = { beta, gamma: 0 };
    expect(slope(level, level)).toEqual({ x: 0, y: 0 });
    // a wobbly hand
    expect(slope(level, { beta: beta + 2, gamma: 1 })).toEqual({ x: 0, y: 0 });
  });

  it.each(holds)("goes the way it's tipped, just as steeply: %s", (_, beta) => {
    const level = { beta, gamma: 0 };
    const nearer = slope(level, { beta: beta + 15, gamma: 0 });
    const further = slope(level, { beta: beta - 15, gamma: 0 });
    expect(nearer.x).toBeCloseTo(0);
    expect(nearer.y).toBeCloseTo(0.52, 1);
    expect(further.y).toBeCloseTo(-nearer.y);
  });

  it("goes sideways, and never gets too steep", () => {
    const level = { beta: 40, gamma: 0 };
    expect(slope(level, { beta: 40, gamma: 20 }).x).toBeGreaterThan(0.3);
    expect(slope(level, { beta: 40, gamma: -20 }).x).toBeLessThan(-0.3);
    const { x, y } = slope(level, { beta: 40, gamma: 80 });
    expect(Math.hypot(x, y)).toBeCloseTo(1);
  });

  it("follows the page when the phone is on its side", () => {
    // turned anticlockwise, so that the device's left side is at the bottom
    const level = { beta: 0, gamma: -40 };
    const nearer = slope(level, { beta: 0, gamma: -60 }, 90);
    expect(nearer.x).toBeCloseTo(0);
    expect(nearer.y).toBeGreaterThan(0.5);
    // the device's bottom edge is on the right
    expect(slope(level, { beta: 25, gamma: -40 }, 90).x).toBeGreaterThan(0.5);

    // and the other way round
    const other = { beta: 0, gamma: 40 };
    expect(slope(other, { beta: 0, gamma: 60 }, 270).y).toBeGreaterThan(0.5);
  });
});
