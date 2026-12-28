/** Enough room for a full set of sprites to move around in, in world units */
const MIN_AREA = 900_000;

type Size = { width: number; height: number };

/**
 * Works out how much world to show on a screen. Small screens are zoomed out
 * so that they still have enough room.
 * @returns the size of the world, and how many pixels a world unit takes up
 */
export function fitWorld({ width, height }: Size): Size & { scale: number } {
  // a minimised window can have no size at all
  const area = Math.max(width * height, 1);
  const scale = Math.min(1, Math.sqrt(area / MIN_AREA));
  return { width: width / scale, height: height / scale, scale };
}
