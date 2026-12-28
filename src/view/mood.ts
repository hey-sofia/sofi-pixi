import type { CharacterId } from "../sim/world";

/** Everything someone can do besides their usual, fast and game poses */
export type Face =
  | "peek"
  | "blink"
  | "yawn"
  | "asleep"
  | "startled"
  | "pant"
  | "scratch"
  | "supersonic";

type Act = { face: Face | null; seconds: number };
/** At least this long, and up to this much longer */
type Wait = [least: number, extra: number];

type Habits = {
  /** What to do after slowing down */
  settling: Act[];
  /** Little things to do every now and then, picked at random */
  fidgets: Act[][];
  between: Wait;
  /** How long to be left in peace before falling asleep */
  bedtime: Wait;
  drowsy: Act[];
  /** What being woken by a bump looks like */
  woken: Act[];
  /** Speed that's supersonic, in world units per tick */
  supersonic: number;
};

const BLINK: Act[] = [{ face: "blink", seconds: 0.16 }];

const HABITS: Record<CharacterId, Habits> = {
  lilFella: {
    settling: [],
    fidgets: [
      [
        { face: "peek", seconds: 0.9 },
        { face: "blink", seconds: 0.16 },
        { face: "peek", seconds: 0.7 },
      ],
    ],
    between: [4, 8],
    bedtime: [14, 14],
    drowsy: [{ face: "yawn", seconds: 1.8 }],
    woken: [{ face: "startled", seconds: 0.8 }],
    // a brisk swipe manages this, but a gentle push doesn't
    supersonic: 30,
  },
  logo: {
    settling: [
      { face: null, seconds: 0.4 },
      { face: "pant", seconds: 2.5 },
    ],
    fidgets: [BLINK, BLINK, BLINK, [{ face: "scratch", seconds: 1.7 }]],
    between: [2, 3],
    bedtime: [20, 10],
    drowsy: [],
    woken: [],
    supersonic: 75,
  },
};

/** How long to be that fast for first, so that a tap to move doesn't count */
const SUPERSONIC_AFTER = 0.05;
/** Kept up for a moment, as it'd be over too quickly to see */
const SUPERSONIC_FOR = 0.3;
/** How long a sleeper who's sent flying is startled for first */
const SURPRISE = 0.25;

/** How long each drawing is shown for, for anything with two of them */
const FRAME_SECONDS: Partial<Record<Face, number>> = {
  asleep: 1.1,
  scratch: 0.13,
  supersonic: 0.08,
};

type Moment = {
  /** In world units per tick */
  speed: number;
  /** Whether they're too busy moving to do anything else */
  busy: boolean;
  /** Whether something knocked into them */
  bumped: boolean;
  /** Whether they're allowed to nod off */
  sleepy: boolean;
};

/** What someone gets up to when they're left alone, or sent flying */
export class Mood {
  private readonly habits: Habits;
  private acts: Act[] = [];
  /** How long the current act has been going on */
  private elapsed = 0;
  /** How long they've been left in peace */
  private peace = 0;
  private bedtime: number;
  private nextFidget: number;
  private asleep = false;
  private wasBusy = false;
  private racing = 0;
  private supersonicFor = 0;

  constructor(
    character: CharacterId,
    private readonly random: () => number,
  ) {
    this.habits = HABITS[character];
    this.bedtime = this.wait(this.habits.bedtime);
    this.nextFidget = this.wait(this.habits.between);
  }

  /** Null for whatever they'd look like otherwise */
  get face(): Face | null {
    const face = this.acts.length > 0 ? this.acts[0].face : null;
    if (face === "startled") return face;
    if (this.supersonicFor > 0) return "supersonic";
    return this.asleep ? "asleep" : face;
  }

  /** Which drawing of the face to show, from 0 */
  frame(drawings: number) {
    const { face } = this;
    const seconds = face && FRAME_SECONDS[face];
    return seconds ? Math.floor(this.elapsed / seconds) % drawings : 0;
  }

  update({ speed, busy, bumped, sleepy }: Moment, seconds: number) {
    this.elapsed += seconds;
    this.race(speed, seconds);
    this.act();
    // being that fast is more of a surprise than being woken up
    const startled = this.acts.length > 0 && this.acts[0].face === "startled";
    if (startled && this.supersonicFor > 0 && this.elapsed >= SURPRISE) {
      this.start([]);
    }

    if (busy || bumped) {
      this.disturb(bumped);
      this.wasBusy = busy;
      return;
    }
    // they may still be getting over being woken up
    if (this.wasBusy && this.acts.length === 0) {
      this.start(this.habits.settling);
    }
    this.wasBusy = false;
    this.peace += seconds;

    if (!sleepy) {
      this.asleep = false;
      const soonest = this.peace + drowsyFor(this.habits) + 1;
      this.bedtime = Math.max(this.bedtime, soonest);
    }
    if (this.asleep || this.acts.length > 0) return;
    if (this.peace >= this.bedtime) {
      this.asleep = true;
      this.elapsed = 0;
    } else if (this.peace >= this.bedtime - drowsyFor(this.habits)) {
      this.start(this.habits.drowsy);
    } else if (this.peace >= this.nextFidget) {
      const { fidgets, between } = this.habits;
      this.start(fidgets[Math.floor(this.random() * fidgets.length)]);
      this.nextFidget = this.peace + this.wait(between);
    }
  }

  private race(speed: number, seconds: number) {
    this.racing = speed > this.habits.supersonic ? this.racing + seconds : 0;
    if (this.racing >= SUPERSONIC_AFTER) this.supersonicFor = SUPERSONIC_FOR;
    else this.supersonicFor = Math.max(this.supersonicFor - seconds, 0);
  }

  /** Moves on from whatever's finished */
  private act() {
    while (this.acts.length > 0 && this.elapsed >= this.acts[0].seconds) {
      this.elapsed -= this.acts[0].seconds;
      this.acts = this.acts.slice(1);
    }
  }

  private disturb(bumped: boolean) {
    const { woken, bedtime, between } = this.habits;
    if (this.asleep && bumped) this.start(woken);
    // they're allowed to finish being startled
    else if (this.face !== "startled") this.acts = [];
    this.asleep = false;
    this.peace = 0;
    this.bedtime = this.wait(bedtime);
    this.nextFidget = this.wait(between);
  }

  private start(acts: Act[]) {
    this.acts = acts;
    this.elapsed = 0;
  }

  private wait([least, extra]: Wait) {
    return least + this.random() * extra;
  }
}

const drowsyFor = ({ drowsy }: Habits) =>
  drowsy.reduce((total, { seconds }) => total + seconds, 0);
