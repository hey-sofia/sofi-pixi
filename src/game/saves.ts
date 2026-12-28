import { MAX_SPRITES } from "../sim/world";
import type { Bests } from "./bests";
import { LEVELS } from "./campfire";
import { CHARACTERS } from "./looks";
import type { Look } from "./looks";

/*
 * Saves can be from an older version, or have been edited by hand, so nothing
 * about them is trusted. Each of these returns null if there's nothing usable.
 */

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null;

const isTime = (value: unknown): value is number | null =>
  value === null ||
  (typeof value === "number" && Number.isFinite(value) && value > 0);

const isLook = (value: unknown): value is Look =>
  isObject(value) &&
  Object.keys(CHARACTERS).includes(String(value.character)) &&
  Number.isInteger(value.tint) &&
  Number(value.tint) >= 0 &&
  Number(value.tint) <= 0xffffff;

export function readFriends(saved: unknown): Look[] | null {
  if (!Array.isArray(saved)) return null;
  const friends = saved
    .filter(isLook)
    .slice(0, MAX_SPRITES - 1)
    .map(({ character, tint }) => ({ character, tint }));
  return friends.length > 0 ? friends : null;
}

export function readBests(saved: unknown): Bests | null {
  if (!isObject(saved)) return null;
  const { rounds, total } = saved;
  // times don't mean anything once the rounds have changed
  if (!Array.isArray(rounds) || rounds.length !== LEVELS.length) return null;
  return rounds.every(isTime) && isTime(total) ? { rounds, total } : null;
}
