import { RADIUS } from "../sim/commands";
import type { CharacterId, Solid, Vec } from "../sim/world";
import { CHARACTERS, COLOURS } from "./looks";

/**
 * The places in the sandbox that open up when the hero comes over: a picnic
 * with everything there is to do, a campfire that starts a game, and an easel
 * that goes to another one. Holding the hero over a choice picks it, for longer
 * the harder it is to undo.
 */

/** Seconds to hold each choice for. Colours are picked straight away. */
export const HOLDS = {
  add: 0.35,
  sendHome: 0.35,
  back: 0.35,
  lilFella: 0.5,
  logo: 0.5,
  shockwave: 0.5,
  shuffle: 0.5,
  tilt: 0.5,
  letGo: 1,
  play: 1.5,
  pullFaces: 1.5,
  newest: 1.5,
  everyone: 3,
};
export type HeldId = keyof typeof HOLDS;
/** Choices that do something outside of the menu */
export type Action = Exclude<HeldId, "add" | "sendHome" | "back">;

export type Choice = Vec & { radius: number } & (
    { id: HeldId; tint?: undefined } | { id: "colour"; tint: number }
  );
type Page = "main" | "add" | "sendHome";
/** How much world there is */
export type Size = {
  width: number;
  height: number;
  /** Room to leave below the open picnic, for a finger to go underneath it */
  lift?: number;
  /** Whether it's on something that can be tipped */
  canTilt?: boolean;
};

type Place = {
  open: boolean;
  /** From 0 to 1, as it takes a moment to open and close */
  openness: number;
  /** Seconds since the hero came to it, or went away from it */
  waited: number;
};

export type Places = {
  picnic: Place & { page: Page };
  campfire: Place;
  /** `drawn` is how long it's been drawing for, in seconds */
  easel: Place & { drawn: number };
  /** The colour picked for new friends, or `null` for each one's own */
  tint: number | null;
  /** The choice underneath the hero */
  hovered: HeldId | null;
  /** How long each choice has been held for, in seconds */
  held: Partial<Record<HeldId, number>>;
  /** A choice that can't be held yet, so that nothing is picked by accident */
  blocked: { id: HeldId | null; at: Vec; untilLeft: boolean } | null;
  /** Whether the hero has been to the picnic, and so needs no more hints */
  visited: boolean;
  /** Whether tipping the screen slides everyone about */
  tilting: boolean;
};

/** Seconds that each place takes to open, or close */
const UNROLLING = 0.5;
const SPREADING = 0.25;
const GROWING = 0.25;
const OPEN_AFTER = 0.1;
const CLOSE_AFTER = 0.6;
/** How far outside a place the hero can be to open it, and to keep it open */
const REACH = 20;
const KEEP = 60;
/** How far to move over a choice that has just appeared, before it counts */
const UNBLOCK = 30;
/** How many times faster a choice empties than it fills */
const DRAIN = 2;
/** Gap between the picnic and the bottom of the screen */
const MARGIN = 18;
const SLOTS = 5;
/** Height of the blanket, and of any more rows of choices on it */
const HEIGHT = 186;
const ROW = 140;
const MAX_SLOT = 135;
/** Width of the rolled-up blanket */
const ROLLED = 260;
/** Size of the easel's drawings, which have a little room around them */
const EASEL = { width: 184, height: 184 * (540 / 420) };
/** Where its ledge ends, as a part of its width either side of the middle */
const LEDGE = 0.43;
/** Where the top of its paper is, as a part of its height */
const PAPER = 0.19;
/** When each line of the face is finished, in seconds */
const LINES = [0.2, 0.5, 0.85, 1.05, 1.4];

const PAGES: Record<Page, [HeldId, number][]> = {
  main: [
    ["add", 0],
    ["shockwave", 1],
    ["shuffle", 2],
    ["letGo", 3],
    ["sendHome", 4],
  ],
  add: [
    ["back", 0],
    ["lilFella", 1],
    ["logo", 2],
  ],
  sendHome: [
    ["back", 0],
    ["newest", 2],
    ["everyone", 4],
  ],
};

const newPlace = (): Place => ({ open: false, openness: 0, waited: 0 });

export const newPlaces = (): Places => ({
  picnic: { ...newPlace(), page: "main" },
  campfire: newPlace(),
  easel: { ...newPlace(), drawn: 0 },
  tint: null,
  hovered: null,
  held: {},
  blocked: null,
  visited: false,
  tilting: false,
});

/** Closes everything, but remembers what the player has picked */
export function closePlaces(places: Places) {
  const { tint, visited, tilting } = places;
  Object.assign(places, newPlaces(), { tint, visited, tilting });
}

const mix = (from: number, to: number, t: number) => from + (to - from) * t;
/** Slows down towards the end */
const ease = (t: number) => 1 - (1 - t) ** 3;

/** The main page when there's tilt as well, in one row or split into two */
const WITH_TILT: HeldId[] = [
  "add",
  "shockwave",
  "shuffle",
  "tilt",
  "letGo",
  "sendHome",
];
const fitsInOneRow = ({ width }: Size) =>
  width - 40 >= MAX_SLOT * (WITH_TILT.length + 0.3);
const slotsOn = (size: Size) =>
  size.canTilt && fitsInOneRow(size) ? WITH_TILT.length : SLOTS;
const isTall = (size: Size) => !!size.canTilt && !fitsInOneRow(size);

const slotWidth = (size: Size) =>
  Math.min(MAX_SLOT, (size.width - 40) / (slotsOn(size) + 0.3));

/** The blanket, measured from its middle */
export function picnicArea(size: Size, openness: number) {
  const t = ease(openness);
  const width = mix(ROLLED, slotWidth(size) * (slotsOn(size) + 0.3), t);
  const height = HEIGHT + (isTall(size) ? ROW * t : 0);
  return {
    x: size.width / 2,
    y: size.height - MARGIN - (size.lift ?? 0) * t - height / 2,
    width,
    height,
    /** How much of the ends is still rolled up, from 1 to 0 */
    rolledUp: 1 - t,
  };
}

/**
 * A window onto the pond that the game is played on, with a small version of
 * its campfire. It spreads out to meet the hero.
 */
export function campfireArea({ width }: Size, openness: number) {
  const t = ease(openness);
  return {
    x: width - mix(95, 160, t),
    y: mix(97, 150, t),
    radius: mix(120, 235, t),
    slush: mix(88, 150, t),
    fire: mix(52, 66, t),
  };
}

/** Whether the open picnic needs the corner that the easel is in */
const isInTheWay = (size: Size) => {
  const picnic = picnicArea(size, 1);
  const { x, width } = easelArea(size, 1);
  return picnic.x - picnic.width / 2 < x + width * LEDGE;
};

/** The easel in the bottom left corner, which grows to meet the hero */
export function easelArea(size: Size, openness: number) {
  // it has to fit beside the picnic, however narrow the screen is
  const beside = (size.width - ROLLED) / 2;
  const small = Math.min(1, (beside * 0.95) / EASEL.width);
  const scale = small * mix(1, 1.25, ease(openness));
  const width = EASEL.width * scale;
  const height = EASEL.height * scale;
  return {
    x: EASEL.width * small * 0.55,
    y: size.height - 8 - height / 2,
    width,
    height,
  };
}

/** How much of the easel is packed away to make room, from 0 to 1 */
export const easelPacked = ({ picnic }: Places, size: Size) =>
  isInTheWay(size) ? Math.min(picnic.openness * 2, 1) : 0;

/** How many lines of the face have been drawn */
export const linesDrawn = ({ easel }: Places) =>
  LINES.filter((time) => easel.drawn >= time).length;

/** The choices on the blanket once it's open */
export function choicesOn(page: Page, size: Size): Choice[] {
  const slot = slotWidth(size);
  const { x, y, height } = picnicArea(size, 1);
  const at = (i: number) => x + (i - (SLOTS - 1) / 2) * slot;
  const radius = Math.min(46, slot * 0.4);
  if (page === "main" && size.canTilt) {
    const columns = isTall(size) ? WITH_TILT.length / 2 : WITH_TILT.length;
    const gap = (slot * slotsOn(size)) / columns;
    return WITH_TILT.map((id, i) => ({
      id,
      x: x + ((i % columns) - (columns - 1) / 2) * gap,
      y: y - height / 2 + 74 + Math.floor(i / columns) * ROW,
      radius,
    }));
  }

  // a single row goes across the middle of a tall blanket
  const top = y - HEIGHT / 2;
  const choices: Choice[] = PAGES[page].map(([id, i]) => ({
    id,
    x: at(i),
    y: top + 74,
    radius,
  }));
  if (page !== "add") return choices;

  const gap = slot * 0.6;
  const colours: Choice[] = COLOURS.map(({ tint }, i) => ({
    id: "colour",
    tint,
    x: at(3.5) + ((i % 3) - 1) * gap,
    y: top + 58 + Math.floor(i / 3) * 70,
    radius: Math.min(27, gap * 0.36),
  }));
  return [...choices, ...colours];
}

/** What enemies bounce off, so that they never cover up a place */
export function solidPlaces(places: Places, size: Size): Solid[] {
  const picnic = picnicArea(size, places.picnic.openness);
  const { x, y, radius } = campfireArea(size, places.campfire.openness);
  const easel = easelArea(size, places.easel.openness);
  const corner = 14;
  // carries on below the screen, so that everyone is pushed up and out
  const height = size.height;
  const beyond = size.width;
  const box = (left: number, right: number, top: number): Solid => ({
    x: (left + right) / 2,
    y: top + height / 2,
    halfWidth: (right - left) / 2 - corner,
    halfHeight: height / 2 - corner,
    radius: corner,
  });

  // nobody fits in a narrow gap at the side, so leave them no way into it
  const isNarrow = (gap: number) => gap < RADIUS * 2;
  const top = picnic.y - picnic.height / 2;
  const left = picnic.x - picnic.width / 2;
  const right = picnic.x + picnic.width / 2;
  const easelTop = easel.y - easel.height / 2;
  const ledge = easel.x + easel.width * LEDGE;
  const isEaselOut = easelPacked(places, size) === 0;
  const isJoined = isEaselOut && isNarrow(left - ledge);

  const solids = [
    // carries on past the corner of the screen, so that nobody who's behind the
    // fire gets pushed into the corner and stuck there
    {
      x: x + beyond,
      y: y - beyond,
      halfWidth: beyond,
      halfHeight: beyond,
      radius,
    },
    box(
      isJoined || isNarrow(left) ? -beyond : left,
      isNarrow(left) ? size.width + beyond : right,
      // flat all the way along, as a crowd can't settle on a step
      isJoined ? Math.min(top, easelTop + easel.height * PAPER) : top,
    ),
  ];
  if (isEaselOut && !isJoined) solids.push(box(-beyond, ledge, easelTop));
  return solids;
}

/** Opens or closes a place once the hero has been near, or away, for a bit */
function visit(place: Place, near: boolean, seconds: number, duration: number) {
  place.waited = near === place.open ? 0 : place.waited + seconds;
  if (place.waited > (place.open ? CLOSE_AFTER : OPEN_AFTER)) {
    place.open = near;
    place.waited = 0;
  }
  const change = seconds / duration;
  place.openness = Math.min(
    Math.max(place.openness + (place.open ? change : -change), 0),
    1,
  );
}

const distance = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

/** The nearest choice that the hero is over, if there is one */
function choiceAt(places: Places, size: Size, hero: Vec): Choice | null {
  const { picnic, campfire, easel } = places;
  if (easel.open && easel.openness === 1) {
    const { x, y, width, height } = easelArea(size, 1);
    if (isOver({ x, y, width, height }, hero, 0)) {
      return { id: "pullFaces", x, y, radius: width / 2 };
    }
  }
  if (campfire.open && campfire.openness === 1) {
    const { x, y, slush } = campfireArea(size, 1);
    const choice: Choice = { id: "play", x, y, radius: slush };
    if (distance(choice, hero) < slush) return choice;
  }
  if (!picnic.open || picnic.openness < 1) return null;
  let nearest: Choice | null = null;
  let least = Infinity;
  for (const choice of choicesOn(picnic.page, size)) {
    const away = distance(choice, hero);
    if (away < choice.radius + 24 && away < least) {
      nearest = choice;
      least = away;
    }
  }
  return nearest;
}

type Visitor = {
  /** Where the hero is, or `null` if nobody has hold of them */
  hero: Vec | null;
  /** Whether the player is there, and hasn't just left the hero behind */
  steering: boolean;
};

/**
 * Moves the places on.
 * @returns what the player has just picked, if it does something outside of
 * the menu
 */
export function updatePlaces(
  places: Places,
  size: Size,
  { hero, steering }: Visitor,
  seconds: number,
): Action | null {
  const { picnic, campfire, easel } = places;
  const wasOpen = picnic.open;

  visit(
    picnic,
    hero !== null && nearPicnic(picnic, size, hero),
    seconds,
    UNROLLING,
  );
  visit(
    campfire,
    hero !== null && nearCampfire(campfire, size, hero),
    seconds,
    SPREADING,
  );
  visit(
    easel,
    hero !== null && nearEasel(places, size, hero),
    seconds,
    GROWING,
  );
  if (easel.open) easel.drawn += seconds;
  else if (easel.openness === 0) easel.drawn = 0;
  if (picnic.open) places.visited = true;
  if (picnic.openness === 0) picnic.page = "main";
  // wherever the hero stops as the blanket unrolls wasn't picked on purpose
  if (hero && ((picnic.open && !wasOpen) || isOpening(picnic))) {
    places.blocked = { id: null, at: { ...hero }, untilLeft: false };
  }

  const choice = hero && choiceAt(places, size, hero);
  const id = choice && choice.id !== "colour" ? choice.id : null;
  places.hovered = id;
  if (choice?.id === "colour") places.tint = choice.tint;

  if (hero && isBlocked(places, id, hero)) {
    drain(places, null, seconds);
    return null;
  }
  const holding = steering ? id : null;
  drain(places, holding, seconds);
  if (!holding || !hero) return null;

  const held = (places.held[holding] ?? 0) + seconds;
  places.held[holding] = held;
  if (held < HOLDS[holding]) return null;

  delete places.held[holding];
  if (holding === "add" || holding === "sendHome" || holding === "back") {
    picnic.page = holding === "back" ? "main" : holding;
    places.held = {};
    places.blocked = { id: null, at: { ...hero }, untilLeft: false };
    return null;
  }
  // more friends keep coming, but everything else happens once
  if (!(holding in CHARACTERS)) {
    places.blocked = { id: holding, at: { ...hero }, untilLeft: true };
  }
  return holding;
}

const isOpening = ({ open, openness }: Place) => open && openness < 1;

/** Whether the hero is on the open blanket */
export function onPicnic({ picnic }: Places, size: Size, hero: Vec) {
  const { x, y, width, height } = picnicArea(size, picnic.openness);
  return (
    picnic.open &&
    Math.abs(hero.x - x) < width / 2 &&
    hero.y > y - height / 2 - REACH
  );
}

function nearPicnic({ open, openness }: Place, size: Size, hero: Vec) {
  const { x, y, width, height } = picnicArea(size, openness);
  const extra = open ? KEEP : REACH;
  return (
    Math.abs(hero.x - x) < width / 2 + extra &&
    // anywhere underneath counts, as there's nothing else there
    hero.y > y - height / 2 - extra
  );
}

function nearCampfire({ open, openness }: Place, size: Size, hero: Vec) {
  const area = campfireArea(size, openness);
  return distance(area, hero) < area.radius + (open ? KEEP : REACH);
}

/** Whether the hero is over something that reaches the bottom of the screen */
const isOver = (
  { x, y, width, height }: Vec & { width: number; height: number },
  hero: Vec,
  extra: number,
) =>
  Math.abs(hero.x - x) < width / 2 + extra && hero.y > y - height / 2 - extra;

function nearEasel(places: Places, size: Size, hero: Vec) {
  // the picnic comes first when they're close together
  if (places.picnic.open || easelPacked(places, size) > 0) return false;
  const { open, openness } = places.easel;
  return isOver(easelArea(size, openness), hero, open ? KEEP : REACH);
}

function isBlocked(places: Places, id: HeldId | null, hero: Vec) {
  const { blocked } = places;
  if (!blocked) return false;
  const free = blocked.untilLeft
    ? id !== blocked.id
    : distance(blocked.at, hero) > UNBLOCK;
  if (free) places.blocked = null;
  return !free;
}

function drain(places: Places, except: HeldId | null, seconds: number) {
  for (const id of Object.keys(places.held) as HeldId[]) {
    if (id === except) continue;
    const left = places.held[id]! - seconds * DRAIN;
    if (left > 0) places.held[id] = left;
    else delete places.held[id];
  }
}

/** The look of a new friend picked at the picnic */
export const lookOf = (places: Places, character: CharacterId) => ({
  character,
  tint: places.tint ?? CHARACTERS[character].tint,
});
