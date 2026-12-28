import { LEVELS } from "./campfire";
import type { CampfireGame } from "./campfire";

/** Fastest times in seconds, or null for anything that's not been won yet */
export type Bests = { rounds: (number | null)[]; total: number | null };
export type Result = { time: number; previous: number | null };
export type Win = {
  round: Result;
  /** Only after the last round */
  total: Result | null;
};

export const noBests = (): Bests => ({
  rounds: LEVELS.map(() => null),
  total: null,
});

/** As precise as the times shown, so that a new best always looks faster */
const tenths = (seconds: number) => Math.round(seconds * 10) / 10;

export const isNewBest = ({ time, previous }: Result) =>
  previous !== null && time < previous;

const faster = ({ time, previous }: Result) =>
  previous === null ? time : Math.min(time, previous);

/** Call once a round has been won */
export function recordWin(
  bests: Bests,
  { phase, level, seconds, total }: CampfireGame,
): { bests: Bests; win: Win } {
  const win: Win = {
    round: { time: tenths(seconds), previous: bests.rounds[level] },
    total:
      phase === "finished"
        ? { time: tenths(total), previous: bests.total }
        : null,
  };
  return {
    bests: {
      rounds: bests.rounds.map((best, i) =>
        i === level ? faster(win.round) : best,
      ),
      total: win.total ? faster(win.total) : bests.total,
    },
    win,
  };
}
