import { expect, it } from "vitest";
import { fitWorld } from "./fitWorld";

it("shows sprites at full size on a desktop", () => {
  expect(fitWorld({ width: 1600, height: 900 })).toEqual({
    width: 1600,
    height: 900,
    scale: 1,
  });
});

it.each([
  [390, 844],
  [844, 390],
  [375, 667],
])("zooms out to make room on a %ix%i phone", (screenWidth, screenHeight) => {
  const { width, height, scale } = fitWorld({
    width: screenWidth,
    height: screenHeight,
  });

  expect(width * height).toBeCloseTo(900_000, 3);
  expect(width * scale).toBeCloseTo(screenWidth, 5);
  expect(height * scale).toBeCloseTo(screenHeight, 5);
});

it("copes with a window that has no size", () => {
  const { width, height, scale } = fitWorld({ width: 0, height: 0 });
  expect([width, height]).toEqual([0, 0]);
  expect(scale).toBeGreaterThan(0);
});
