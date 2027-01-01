import {
  clash,
  isAnimal,
  isComplete,
  outfitsFor,
  wardrobeFor,
} from "./accessories.js";
import { ANIMALS, drawAnimal, someMixtures } from "./animals.js";
import { decode, encode, FACE_SCALE } from "./format.js";
import { brush, soften } from "./lines.js";
import {
  areAlike,
  faultsIn,
  isOneEyed,
  isUntidy,
  matchEyes,
  moodOf,
  nextFrom,
  nextStrokes,
  partsOf,
  resample,
  smooth,
  unpack,
} from "./match.js";
import { propsFor } from "./props.js";
import { pickShape } from "./shapes.js";
import { freeSpot, halfOf, isOn, reachOfThing, sized, thingAt } from "./things.js";
import { Tray } from "./tray.js";
import { canDraw, knowMeanings, knowThings, labelOf, suggest, understand, withArticle } from "./words.js";

const TINTS = [0xe4d779, 0xb7c3f3, 0xf5b5d3, 0xa9e5c3, 0xf7b98b, 0xf4f4f8];
const INK = 0x595f0b;
/** Everything below is measured in body radiuses, unless it says otherwise */
const INK_WIDTH = 0.061;
/** For the edge of the body, to go with the things that they've asked for */
const EDGE_WIDTH = 0.052;
const EDGE = 0.92;
const PEN_SPEED = 3.2;
/** Seconds */
const PEN_LIFT = 0.13;
/** Long enough to dot an eye or say "hold on" */
const PATIENCE = 1.8;
/** How long before it starts to warn that it's about to have a go */
const GRACE = 0.3;
/** How long to wait for the model before copying a doodle */
const MAX_PATIENCE = 4;
/** Extra time before the pen's go, to put something they asked for where it belongs */
const DRAG_TIME = 3;
/** Any more and there's no face left. The player can go further, with the tray. */
const MAX_WORN = 3;
/** And any more props than this would steal the show */
const MAX_PROPS = 2;
/** How often the pen adds one instead of something to wear, depending on which it did last */
const PROP_CHANCE = { outfit: 0.7, prop: 0.35 };
const PROP_SIZE = 0.9;
/** A tap turns something by this much, and dragging sticks when it's nearly straight */
const TURN = Math.PI / 6;
const STICKY = 0.07;
const MAX_CROWD = 30;
/** Extra time before the pen adds a prop to a face it's just finished, in case the player has other ideas */
const ENCORE_TIME = 0.8;
/** How many there are to choose from */
const MIXTURES = 12;

const canvas = document.querySelector("#stage");
const ctx = canvas.getContext("2d");
const hint = document.querySelector("#hint");
const menu = document.querySelector("#menu");
const [undoButton, redoButton, swapButton, outButton, anotherButton, againButton, sourceButton, modelButton, linesButton, waitButton, dressButton, doneButton] =
  ["undo", "redo", "swap", "out", "another", "again", "source", "model", "lines", "wait", "dress", "done"].map((id) =>
    document.querySelector(`#${id}`),
  );

/** Players can only ask for things with ?ask on the end of the address */
const isAskable = new URLSearchParams(location.search).has("ask");
const askButton = document.querySelector("#ask");
const drawButton = document.querySelector("#draw");
const surpriseButton = document.querySelector("#surprise");
const modelName = document.querySelector("#model-name");
const handles = document.querySelector("#handles");
const [turnButton, otherButton, binButton] = ["#turn", "#other", "#bin"].map((id) => handles.querySelector(id));
const asking = document.querySelector("#asking");
const [wordBox, reply, ideaRow] = ["#word", "#reply", "#ideas"].map((id) => asking.querySelector(id));

/** On sofi-pixi it has a folder to itself, but serve.mjs puts it at the top */
const isOnSite = location.pathname !== "/";
document.querySelector("#home").hidden = !isOnSite;
// these are only for comparing ways of doing things
sourceButton.hidden = linesButton.hidden = isOnSite;

/** Tells serve.mjs what happened, so that nothing's recorded on the site */
const visit = Math.random().toString(36).slice(2, 8);
function report(event, details = {}) {
  if (isOnSite) return;
  fetch("log", {
    method: "POST",
    body: JSON.stringify({ visit, event, ...details }),
    keepalive: true,
  }).catch(() => {});
}
const rounded = (strokes) =>
  strokes.map((stroke) => stroke.map((point) => point.map((n) => +n.toFixed(2))));

// ---- drawing ----

const multiply = (a, b) =>
  [16, 8, 0]
    .map((s) => Math.round((((a >> s) & 255) * ((b >> s) & 255)) / 255))
    .join();

function trace(points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  // a line with no length isn't drawn at all, which would lose any dots
  ctx.lineTo(points[0][0] + 0.001, points[0][1]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.stroke();
}

const boxOf = (stroke) => {
  const xs = stroke.map(([x]) => x), ys = stroke.map(([, y]) => y);
  const l = Math.min(...xs), r = Math.max(...xs);
  const t = Math.min(...ys), b = Math.max(...ys);
  return { l, r, t, b, w: r - l, h: b - t, cx: (l + r) / 2, cy: (t + b) / 2 };
};

/** How each stroke moves once they're alive, or null if it doesn't */
function findFeatures(strokes) {
  const boxes = strokes.map(boxOf);
  const parts = partsOf(strokes);
  const eyes = boxes.filter((_, i) => parts[i] === "eye");
  const mouths = boxes.filter((_, i) => parts[i] === "mouth");
  const isDot = ({ w, h }) => Math.max(w, h) < 0.13;
  return boxes.map((box, i) => {
    const { cx, cy } = box;
    if (parts[i] === "eye") return { kind: "eye", cx, cy, isDot: isDot(box) };
    if (parts[i] === "pupil") {
      // pupils close along with the eye they're in
      const eye = eyes.find(({ l, r }) => cx > l && cx < r);
      return eye ? { kind: "eye", cx, cy: eye.cy, isDot: false } : null;
    }
    if (parts[i] !== "mouth") return null;
    const [first, last] = [strokes[i][0], strokes[i].at(-1)];
    const isLoop = Math.hypot(first[0] - last[0], first[1] - last[1]) < box.w * 0.35;
    const top = Math.min(...mouths.map(({ t }) => t));
    const bottom = Math.max(...mouths.map(({ b }) => b));
    // lips and teeth have to move together
    const isLine = mouths.length === 1 && !isLoop && !isDot(box);
    return { kind: "mouth", cx, cy: (top + bottom) / 2, isDot: isDot(box), isLine };
  });
}

const blink = (stroke, { cx, cy, isDot }) =>
  // squashing a dot would only leave a dot
  isDot
    ? [[cx - 0.09, cy], [cx, cy + 0.015], [cx + 0.09, cy]]
    : stroke.map(([x, y]) => [x, cy + (y - cy) * 0.08]);

/** A mouth that's open by some amount from 0 to 1 */
function speak(stroke, { cx, cy, isDot, isLine }, open) {
  if (open < 0.03) return stroke;
  if (isDot) {
    const size = 0.1 * open;
    const mouth = Array.from({ length: 17 }, (_, i) => {
      const angle = (i * Math.PI) / 8;
      return [cx + size * 0.8 * Math.cos(angle), cy + size * Math.sin(angle)];
    });
    return Object.assign(mouth, { paint: "ink" });
  }
  if (!isLine) return stroke.map(([x, y]) => [x, cy + (y - cy) * (1 - 0.55 * open)]);
  // the line's the top lip, and the bottom one drops away from it
  const { l, w } = boxOf(stroke);
  const drop = Math.min(w * 0.45, 0.26) * open;
  // a straight line needs more points before it can bend
  const upper = resample(stroke, 16);
  const lower = upper.map(([x, y]) => [x, y + drop * Math.sin((Math.PI * (x - l)) / w)]);
  return Object.assign([...upper, ...lower.reverse()], { paint: "ink", isLips: true });
}

const calm = matchMedia("(prefers-reduced-motion: reduce)");
/** Whether lines get bolder and fainter */
let isVaried = true;
/** Lines that have been worked out already */
const brushes = new WeakMap();
/** The same for the edges of bodies */
const edges = new WeakMap();

class Fella {
  strokes = [];
  /** Null until they're alive */
  features = null;
  age = 0;
  pop = 0;
  /** The same, for each prop by its id */
  pops = new Map();
  /** What they had when they last woke up, so that only what's new wobbles */
  known = [];
  blinkIn = 1;
  talkIn = 1.2;
  talkFor = 0.9;
  /** Seconds left of being surprised */
  gasp = 0;
  vx = 0;
  vy = 0;

  constructor(tint, shape) {
    Object.assign(this, { tint, shape, x: 0, y: 0, radius: 1 });
  }

  get colours() {
    return { body: `rgb(${multiply(this.tint, 0xffffff)})`, ink: `rgb(${multiply(this.tint, INK)})` };
  }

  /** Which part of the face each stroke is, or null for anything they're wearing */
  get parts() {
    const { strokes } = this;
    if (this.sorted?.strokes !== strokes || this.sorted.count !== strokes.length) {
      const found = partsOf(strokes.filter(({ worn }) => !worn));
      const parts = strokes.map(({ worn }) => (worn ? null : found.shift()));
      this.sorted = { strokes, count: strokes.length, parts };
    }
    return this.sorted.parts;
  }

  /** The same, for one that's still being drawn */
  partOf({ whole }) {
    return whole ? partsOf([...this.strokes.filter(({ worn }) => !worn), whole]).at(-1) : null;
  }

  /** Changes what they've got, without interrupting them if their face is the same */
  put(strokes) {
    const face = (all) => all.filter(({ worn }) => !worn);
    const [before, after] = [face(this.strokes), face(strokes)];
    const isSame = this.features && before.length === after.length && before.every((stroke, i) => stroke === after[i]);
    const found = isSame ? this.features.filter((_, i) => !this.strokes[i].worn) : null;
    this.strokes = strokes;
    this.features = found && strokes.map(({ worn }) => (worn ? null : found.shift()));
  }

  awaken() {
    const { known } = this;
    this.known = this.strokes;
    const own = (all) => all.filter(({ thing }) => !thing);
    const [before, after] = [own(known), own(this.strokes)];
    if (this.features && before.length === after.length && before.every((stroke, i) => stroke === after[i])) {
      // it's only the props that are different
      for (const stroke of this.strokes) {
        if (stroke.thing && !known.includes(stroke)) this.pops.set(stroke.thing, 1);
      }
      return;
    }
    // glasses would look like eyes
    const found = findFeatures(this.strokes.filter(({ worn }) => !worn));
    this.features = this.strokes.map(({ worn }) => (worn ? null : found.shift()));
    this.pop = 1;
    this.blinkIn = 1;
    this.talkIn = 0.6;
  }

  /** How open their mouth is, from 0 to 1 */
  get open() {
    if (this.gasp > 0) return Math.min(this.gasp * 6, 1);
    if (calm.matches || this.talkIn > 0) return 0;
    const spoken = -this.talkIn;
    const fade = Math.min(spoken * 8, (this.talkFor - spoken) * 8, 1);
    return Math.max(fade, 0) * Math.abs(Math.sin(spoken * 10)) * (0.7 + 0.3 * Math.sin(spoken * 23));
  }

  update(seconds) {
    this.age += seconds;
    this.pop = Math.max(this.pop - seconds * 1.6, 0);
    for (const [id, pop] of this.pops) {
      if (pop > seconds * 2.4) this.pops.set(id, pop - seconds * 2.4);
      else this.pops.delete(id);
    }
    this.blinkIn -= seconds;
    if (this.blinkIn < -0.14) this.blinkIn = 1.5 + Math.random() * 3;
    this.gasp = Math.max(this.gasp - seconds, 0);
    this.talkIn -= seconds;
    if (this.talkIn < -this.talkFor) {
      this.talkIn = 2.5 + Math.random() * 5;
      this.talkFor = 0.6 + Math.random() * 1.1;
    }
  }

  draw(extra = []) {
    const wobbleOf = (pop) => (calm.matches ? 0 : Math.sin(pop * 18) * pop * 0.13);
    const wobble = wobbleOf(this.pop);
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.radius * (1 + wobble), this.radius * (1 - wobble));
    const { body, ink } = this.colours;
    ctx.strokeStyle = ink;
    ctx.lineWidth = INK_WIDTH;
    ctx.lineCap = ctx.lineJoin = "round";
    const { open } = this;
    const all = [...this.strokes, ...extra];
    const show = (stroke, i) => {
      const pop = stroke.round ? this.pops.get(stroke.thing) : 0;
      if (!pop) return paintOne(stroke, i);
      const { x, y } = stroke.round;
      const by = wobbleOf(pop) * 0.7;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1 + by, 1 - by);
      ctx.translate(-x, -y);
      paintOne(stroke, i);
      ctx.restore();
    };
    const paintOne = (stroke, i) => {
      if (stroke.inside && this.strokes.filter(({ thing }) => thing === stroke.thing).length === stroke.count) {
        for (const { colour, path } of stroke.inside) {
          ctx.fillStyle = colour ?? body;
          ctx.fill(path);
        }
      }
      if (stroke.colour) {
        ctx.save();
        Object.assign(ctx, { strokeStyle: stroke.colour, lineWidth: stroke.pen, lineCap: "butt" });
        trace(stroke);
        ctx.restore();
        return;
      }
      const feature = this.features?.[i];
      let points = stroke;
      if (feature?.kind === "eye" && this.blinkIn < 0) points = blink(stroke, feature);
      if (feature?.kind === "mouth") points = speak(stroke, feature, open);
      const paint = points.paint ?? stroke.paint;
      if (paint) {
        ctx.fillStyle = { ink: ctx.strokeStyle, body }[paint] ?? paint;
        ctx.beginPath();
        for (const point of points) ctx.lineTo(...point);
        ctx.fill();
      }
      if (!isVaried) {
        ctx.lineWidth = stroke.pen ?? INK_WIDTH;
        return trace(points);
      }
      const isWet = i >= this.strokes.length;
      const isWorn = Boolean(stroke.worn);
      const part = isWorn ? null : isWet ? this.partOf(stroke) : this.parts[i];
      // most lines stay the same from one frame to the next
      const isStill = !isWet && points === stroke;
      let brushed = isStill ? brushes.get(stroke) : null;
      if (brushed?.part !== part) {
        brushed = { part, path: new Path2D() };
        brush(brushed.path, points, stroke.pen ?? INK_WIDTH, {
          part,
          whole: isWet ? stroke.whole : points,
          isLips: points.isLips,
          isWorn,
        });
        if (isStill) brushes.set(stroke, brushed);
      }
      ctx.fillStyle = ink;
      ctx.fill(brushed.path);
    };
    // legs and so on are tucked behind the body
    all.forEach((stroke, i) => stroke.behind && show(stroke, i));
    ctx.fillStyle = body;
    ctx.beginPath();
    for (const point of this.shape.path) ctx.lineTo(...point);
    ctx.fill();
    if (isVaried) {
      if (!edges.has(this.shape)) {
        const edge = new Path2D();
        brush(edge, this.shape.path, EDGE_WIDTH, { isWorn: true });
        edges.set(this.shape, edge);
      }
      ctx.fillStyle = ink;
      ctx.fill(edges.get(this.shape));
    } else {
      ctx.lineWidth = EDGE_WIDTH;
      trace(this.shape.path);
    }
    all.forEach((stroke, i) => stroke.behind || show(stroke, i));
    ctx.restore();
  }
}

/** Draws strokes onto a fella one after another, like a hand would */
class Pen {
  current = [];
  travelled = 0;
  lift = PEN_LIFT;

  constructor(fella, strokes) {
    this.fella = fella;
    this.queue = strokes;
  }

  get done() {
    return this.queue.length === 0;
  }

  update(seconds) {
    if (this.done) return;
    if (this.lift > 0) {
      this.lift -= seconds;
      return;
    }
    const [stroke] = this.queue;
    // there's a lot to draw, so be quick about it
    this.travelled += seconds * PEN_SPEED * (stroke.colour ? 3 : stroke.behind ? 2.2 : 1);
    this.current = [stroke[0]];
    let left = this.travelled;
    for (let i = 1; i < stroke.length; i++) {
      const [ax, ay] = stroke[i - 1], [bx, by] = stroke[i];
      const length = Math.hypot(bx - ax, by - ay);
      if (length > left) {
        const t = left / length;
        this.current.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
        return;
      }
      left -= length;
      this.current.push(stroke[i]);
    }
    this.fella.strokes.push(stroke);
    this.queue.shift();
    this.current = [];
    this.travelled = 0;
    this.lift = PEN_LIFT;
  }

  /** What's been drawn of the current stroke */
  get wet() {
    const [whole] = this.queue;
    const { worn, behind, thing, pen, colour, round } = whole ?? {};
    return Object.assign([...this.current], { worn, behind, thing, pen, colour, round, whole });
  }
}

// ---- the game ----

let faces = [];
let width = 0, height = 0;
/** Fellas that are out and about */
const crowd = [];
/**
 * draw: waiting for ink, or for more of it
 * finishing: the pen's drawing
 * roam: nobody's being drawn
 */
let phase = "loading";
let blank = null;
let pen = null;
let drawing = null;
let idle = 0;
/** Whether it's the pen's go */
let owed = false;
/** Whether the player's asked it to wait */
let held = false;
/** Whether the player's asked for the tray, whatever the face looks like */
let dressing = false;
/** Whether the player's put the tray away, to get on with drawing */
let tucked = false;
/** Whether the pen's having another go straight after finishing a face, to add a prop */
let isEncore = false;
/** Whether the player's undone a nose, so doesn't want one */
let noseless = false;
/** Whether the pen's only after a nose */
let isNosing = false;
/** Something they've asked for that isn't ready yet */
let wanted = null;
let lastWanted = 0;
/** What else they asked for at the same time, and anything that couldn't be worked out */
let wishes = [];
let missed = [];
/** Props that the pen might add next, best first, or none if it isn't going to */
let props = [];
let recentProps = [];
/** What to try if they'd rather have a different one */
let spares = [];
/** The thing that has buttons beside it */
let selected = null;
/** The layers before something was taken off to make room for what the pen's drawing now */
let pulled = null;
/** Whether the player's undone a prop, so doesn't want one */
let propless = false;
let lastExtra = "outfit";
/** The thing that's being moved, how it's held, and the layers before that */
let dragging = null;

/**
 * Everything on the fella, from the bottom up. Each layer is either a line of
 * their face (`ink`, and who it's `by`), something they're wearing (`piece`), or
 * something the player asked for (`thing`).
 * Never changed in place, so that undo can hang on to old ones.
 */
let layers = [];
let past = [];
let future = [];
/** The kind that's being flicked through, as that all counts as one step */
let flicking = null;

const lineOf = (ink, by) => ({ ink, by, strokes: [soften(smooth(ink))] });
const pieceOf = (piece) => ({ piece, strokes: piece.strokes.map(smooth) });
const inkOf = (all) => all.flatMap(({ ink }) => (ink ? [ink] : []));
const thingsIn = (all) => all.flatMap(({ thing }) => thing ?? []);
const wornIn = (all) => all.flatMap(({ piece }) => (piece ? [piece] : []));

/** What the pen's drawing, and what else it could have been */
let offers = [];
let offer = 0;
/** What else each of the pen's lines could have been, for when the player goes back to it */
let lineOffers = [];
/** Whether the player can ask for a different one */
let swap = false;
/** Names of the last few things offered, so that they don't come straight back */
let recent = [];
/** One of each, and some mixtures, drawn for this fella */
let animals = [];
/** The ink that the tray was last filled for */
let stocked = null;
let made = 0;
let undone = 0;
let flicks = 0;
let lastTint = -1;
/** The last few kinds of body, so that they don't come straight back */
let lastShapes = [];
const hand = { x: 0, y: 0, vx: 0, vy: 0, on: false };

const tray = new Tray(document.querySelector("#tray"), wear, explain);
/** These match style.css */
const narrow = matchMedia("(width < 48rem)");
/** Where the tray only opens when it's asked for */
const compact = matchMedia("(width < 48rem), (height < 34rem)");
const roomy = matchMedia("(width >= 80rem)");
const beside = matchMedia("(height < 34rem) and (width >= 34rem)");

function showButtons() {
  const isDrawable = blank !== null;
  undoButton.disabled = !isDrawable || (past.length === 0 && phase !== "finishing");
  redoButton.disabled = !isDrawable || future.length === 0;
  outButton.hidden = !isDrawable || inkOf(layers).length === 0 || (compact.matches && tray.isOpen);
  // on a small screen, dressing up is a thing of its own
  const isAway = compact.matches && tray.isOpen;
  swapButton.hidden = !isDrawable || !swap || isAway;
  doneButton.hidden = !isDrawable || !isAway;
  drawButton.hidden = compact.matches;
  anotherButton.hidden = phase !== "roam";
  waitButton.hidden = !isDrawable || phase !== "draw" || inkOf(layers).length === 0 || !(owed || held) || isAway;
  waitButton.textContent = held ? "I'm done" : "Hold on";
  dressButton.hidden = !isDrawable || tray.isOpen || inkOf(layers).length < 2;
  againButton.disabled = !isDrawable || layers.length === 0;
  // the tray gets out of the way of a line
  tray.fade(Boolean(drawing || dragging));
  askButton.hidden = !isAskable || !isDrawable || !hasArtist;
  modelButton.hidden = !isMakingUp || isOnSite;
  modelName.hidden = modelButton.hidden || model !== "doodles" || !modelName.textContent;
}

/** What's left of the page */
function room() {
  const top = roomy.matches || beside.matches ? 80 : 120;
  let right = width, bottom = height - 24;
  if (tray.isOpen && beside.matches) right = tray.left;
  else if (tray.isOpen) bottom = tray.top - 12;
  // always enough for two rows of buttons, so that nobody shrinks when there are more
  else if (narrow.matches && !beside.matches) bottom = height - 154;
  else if (!dressButton.hidden && !beside.matches) bottom = dressButton.offsetTop - 12;
  return { top, right, bottom };
}

/** How big the fella can be, if everything on and around them goes this far across and up */
function radiusFor(across, up) {
  const { top, right, bottom } = room();
  const tall = bottom - top;
  return Math.min(
    Math.min(right * 0.33, tall * 0.36, 240) * blank.shape.size,
    (right / 2 - 8) / (across || 1),
    tall / 2 / (up || 1),
  );
}

/** Where the fella goes, and how big they are, to fit in there */
function spot() {
  const { top, right, bottom } = room();
  // ears, legs and tall hats need more room
  let across = 0, up = 0;
  for (const stroke of [blank.shape.path, ...blank.strokes, ...(pen?.queue ?? [])]) {
    if (stroke.round) {
      // however it's turned, so that turning it doesn't move everything else
      const { x, y, reach } = stroke.round;
      across = Math.max(across, Math.abs(x) + reach);
      up = Math.max(up, Math.abs(y) + reach);
      continue;
    }
    for (const [x, y] of stroke) {
      across = Math.max(across, Math.abs(x));
      up = Math.max(up, Math.abs(y));
    }
  }
  return { x: right / 2, y: (top + bottom) / 2, radius: Math.max(radiusFor(across, up), 20) };
}

function layOut() {
  const ratio = Math.min(devicePixelRatio, 2);
  width = innerWidth;
  height = innerHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function newBlank() {
  lastTint = (lastTint + 1 + Math.floor(Math.random() * (TINTS.length - 1))) % TINTS.length;
  const shape = pickShape(lastShapes);
  lastShapes = [...lastShapes, shape.name].slice(-10);
  blank = new Fella(TINTS[lastTint], shape);
  animals = [...ANIMALS.map((name) => drawAnimal(name)), ...someMixtures(MIXTURES)];
  layers = [];
  past = [];
  future = [];
  lineOffers = [];
  stocked = null;
  tray.worn = [];
  tray.kind = null;
  held = dressing = noseless = propless = false;
  tucked = compact.matches;
  props = [];
  spares = [];
  selected = pulled = null;
  forget();
  undone = flicks = 0;
  sources = [];
  thinking = [];
  drawing = null;
  settle();
  Object.assign(blank, spot());
}

/** Moves on to a new set of layers, that can be undone */
function commit(next, kind = null) {
  if (kind === null || kind !== flicking) past.push(pulled ?? layers);
  pulled = null;
  flicking = kind;
  future = [];
  layers = next;
}

/** Puts the layers onto the fella */
function dress() {
  blank.put(layers.flatMap(({ strokes }) => strokes));
}

const start = () =>
  "Draw one line, then it's my turn";

/** Not everyone's idea of a face is easy to recognise, so they can ask for the tray too */
function isDressable() {
  const ink = inkOf(layers);
  return wornIn(layers).length > 0 || isComplete(ink) || (dressing && ink.length > 0);
}

const yourTurn = () => {
  if (layers.length === 0) return start();
  if (!isDressable()) return "Your turn";
  if (compact.matches) return tucked ? "Draw more or dress up" : "Dress them up";
  return tucked ? "Your turn" : "Draw more or dress up";
};

/** Waits for the player, with everything up to date */
function settle(text) {
  // whatever was being drawn in its place never got finished
  if (pulled) layers = pulled;
  pulled = null;
  text ??= yourTurn();
  phase = "draw";
  pen = null;
  owed = isEncore = false;
  idle = 0;
  dress();
  hint.textContent = text;

  const ink = inkOf(layers), worn = wornIn(layers);
  const isReady = isDressable();
  if (isReady) {
    if (!stocked || stocked.length !== ink.length || stocked.some((line, i) => line !== ink[i])) {
      tray.fill(wardrobeFor(ink, animals, blank.shape), {
        shape: blank.shape,
        colours: blank.colours,
        ink,
      });
      stocked = ink;
    }
    tray.wear(worn);
    // they're alive until there's more to draw
    blank.awaken();
  }
  tray.open(isReady && !tucked);
  showButtons();
}

function reveal(pieces) {
  const animal = pieces.find(isAnimal);
  if (!animal) return null;
  const { name, halves } = animal;
  if (halves) return `It's half ${halves.join(", half ")}!`;
  return `It's ${/^[aeiou]/.test(name) ? "an" : "a"} ${name}!`;
}

// ---- the model ----

const artist = new Worker("artist-worker.js", { type: "module" });
let hasArtist = false;
/** Whether the pen makes lines up, rather than copying them from doodles */
let isMakingUp = true;
/** The bigger model knows words too, but the smaller one's quicker */
let model = "doodles";
/** What the model's come up with for the latest ink */
let ideas = { id: 0, ink: [], finishes: [], isDone: true };
/** For results.jsonl: how long the model took, and which way each of the pen's goes was done */
let thinking = [];
let sources = [];

/**
 * Gets the model going as soon as there's a new line, to be ready for the pen's
 * go, or when it's running out of things to swap to
 */
function think(isMore = false) {
  const ink = inkOf(layers);
  const isAsking = isMakingUp && hasArtist;
  ideas = { id: ideas.id + 1, ink, isMore, finishes: [], isDone: !isAsking, offers };
  if (!isAsking) return;
  artist.postMessage({ id: ideas.id, model, given: encode(ink.map(smooth), FACE_SCALE).slice(0, -1) });
}

artist.onmessage = ({ data: { isReady, id, steps, isDone, took, word, drawings, subjects, name, finished } }) => {
  if (isReady) {
    if (name) modelName.textContent = `Model: ${name}, finished on ${finished}`;
    knowThings(subjects);
    hasArtist = true;
    if (blank) showButtons();
  }
  if (word) return bring(id, word, drawings, isDone);
  if (id !== ideas.id) return;
  if (isDone) {
    ideas.isDone = true;
    if (took !== undefined) thinking.push(took);
  }
  if (!steps) return;
  const { ink, isMore, finishes } = ideas;
  const rest = decode(steps, FACE_SCALE).map((stroke) => [...stroke]);
  const face = [...ink, ...rest];
  if (rest.length === 0 || faultsIn(face).length > 0 || isUntidy(ink, rest)) return;
  const finish = { rest, parts: partsOf(face).slice(ink.length) };
  finishes.push(finish);
  if (isMore) addOffers(offersFrom("model", linesFrom(ink, [finish])), ideas.offers);
};
artist.onerror = () => {
  hasArtist = false;
  ideas.isDone = true;
  forget();
  if (blank) showButtons();
};

// ---- things they ask for ----

function forget() {
  wanted = null;
  wishes = [];
  missed = [];
}

/** Gets the model to draw some things, one after another */
function ask(some, lost = []) {
  if (!blank || drawing || dragging) return;
  if (phase === "finishing") interrupt();
  // a lot of them need to be smaller, to fit around the fella
  const fit = some.length > 4 ? 0.6 : some.length > 2 ? 0.75 : 1;
  wishes = some.map((wish) => ({ ...wish, size: (wish.size ?? 1) * fit }));
  missed = lost;
  wantNext();
}

function wantNext() {
  const [{ word, size, typed, isLoose }] = wishes;
  wishes = wishes.slice(1);
  const note = isLoose ? `No “${typed}” yet, so here's ${withArticle(word)}` : `Drawing ${withArticle(word)}…`;
  const isOwed = owed;
  swap = false;
  wanted = { id: ++lastWanted, word, size, note, isLoose, isOwed, offers: [], isDone: false, since: performance.now() };
  settle(note);
  owed = isOwed;
  showButtons();
  artist.postMessage({ id: wanted.id, word });
  if (wishes.length > 0) artist.postMessage({ hopes: wishes.map((wish) => wish.word) });
}

/** The model's drawn some, which are either for a new thing or more to swap to */
function bring(id, word, drawings, isDone) {
  if (id !== lastWanted) return;
  const { size, note, isLoose, isProp, swaps, chain } = wanted ?? offers[offer] ?? {};
  const more = drawings.map((steps) => ({ id, word, size, note, isLoose, isProp, swaps, chain, drawing: sized(decode(steps)) }));
  if (wanted) {
    wanted.offers.push(...more);
    wanted.isDone = isDone;
  } else if (offers[offer]?.id === id) {
    offers.push(...more);
    // it may have been so quick to draw that there was nothing to swap to yet
    if (phase === "draw" && !drawing && layers.at(-1)?.thing?.id === id) {
      swap = !isProp && offers.length > 1 && wishes.length === 0;
      showButtons();
    }
  }
}

/** Where everything is, for freeSpot() */
function takenSpots(except = null) {
  const boxes = [blank.shape.path, ...blank.strokes.filter(({ thing }) => !thing)].map((stroke) => {
    const { cx, cy, w, h } = boxOf(stroke);
    return [cx, cy, w / 2, h / 2];
  });
  const things = layers.filter(({ thing }) => thing && thing.id !== except);
  return [...boxes, ...things.map((layer) => [layer.thing.x, layer.thing.y, ...halfOf(layer)])];
}

/** Starts drawing what they asked for */
function showWanted() {
  const { word, size, note, isOwed, isProp, since } = wanted;
  const { length } = wanted.offers;
  report("drawn", { word, isProp, wait: Math.round(performance.now() - since) });
  const { swaps } = wanted;
  const old = thingsIn(layers).find(({ id }) => id === swaps);
  // one that's instead of another goes in the same place
  let free = null;
  if (old) free = { at: [old.x, old.y], size: old.size };
  else if (!swaps) free = freeSpot(takenSpots(), size, radiusFor);
  offers = wanted.offers;
  offer = 0;
  wanted = null;
  if (isProp && (length === 0 || !free)) {
    props = [];
    const wasAsked = note !== EXTRA;
    settle(wasAsked && !swaps ? "No room for any more props" : undefined);
    return;
  }
  if (length === 0) {
    hint.textContent = `That ${labelOf(word)} didn't come out. Try again?`;
    return;
  }
  if (!free) {
    // the rest won't fit either
    forget();
    hint.textContent = `No room for ${withArticle(word)}. Try undoing something`;
    return;
  }
  // these are for another line, so they'd get mixed up
  ideas.isMore = false;
  for (const one of offers) one.size = free.size;
  offers[0].at = free.at;
  offers[0].isOwed = isOwed || owed;
  if (old) {
    pulled = layers;
    layers = layers.filter(({ thing }) => thing?.id !== swaps);
  }
  selected = null;
  drawOffer(note);
}

/** What would suit them, leaving out whatever's been used lately */
function suggestProps() {
  const things = thingsIn(layers).map(({ word }) => word);
  const looks = {
    mood: moodOf(inkOf(layers)),
    body: blank.shape.name,
    wearing: wornIn(layers).map(({ name }) => name),
  };
  let recent = recentProps;
  for (;;) {
    const found = propsFor({ ...looks, recent: [...recent, ...things] }, canDraw);
    // they may have been through all of them
    if (found.length > 1 || recent.length === 0) return found;
    recent = recent.slice(3);
  }
}

/** Works out whether the pen's going to add a prop next, so that the model can get ahead */
function planProps(isSure = false) {
  props = [];
  spares = [];
  const ink = inkOf(layers), things = thingsIn(layers);
  if (!hasArtist || !isMakingUp || propless || things.length >= MAX_PROPS || !isComplete(ink)) return;
  if (!isSure && Math.random() > PROP_CHANCE[lastExtra]) return;
  props = suggestProps();
  hopeForProps(props);
}

function hopeForProps(words) {
  hopes = words.slice(0, 3);
  artist.postMessage({ hopes });
}

/** Gives the pen another go if it's just finished a face, so that nobody has to draw more to get a prop */
function planEncore() {
  if (thingsIn(layers).length > 0 || wornIn(layers).length > 0) return;
  planProps(true);
  if (props.length === 0) return;
  owed = isEncore = true;
  idle = -ENCORE_TIME;
  isWarned = false;
  showButtons();
}

/** What it says when a prop comes out of the blue */
const EXTRA = "Ooh, one more thing…";

/** Gets the pen to draw a prop, instead of the one with the id `swaps` if there is one */
function addProp(word, { note = EXTRA, swaps = null, isProp = true } = {}) {
  const isOwed = owed && !isEncore;
  const old = thingsIn(layers).find(({ id }) => id === swaps);
  recentProps = [...recentProps, word].slice(-10);
  lastExtra = "prop";
  props = [];
  swap = false;
  settle(note);
  const id = ++lastWanted;
  // going through a few in a row all counts as one step
  const chain = old?.chain ?? id;
  const size = old?.size ?? PROP_SIZE;
  wanted = { id, word, size, note, swaps, chain, isProp, isOwed, offers: [], isDone: false, since: performance.now() };
  owed = isOwed;
  showButtons();
  artist.postMessage({ id, word });
  if (isProp) {
    spares = spares.filter((spare) => spare !== word);
    if (spares.length === 0) spares = suggestProps().filter((spare) => spare !== word);
    hopeForProps(spares);
  }
}

/** Whether the pen's free to draw whatever they've asked for */
function isFree() {
  if (!blank || drawing || dragging || wanted) return false;
  if (phase === "finishing") interrupt();
  return phase === "draw";
}

/** Something else instead of a prop, whenever it was drawn */
function swapProp(id) {
  if (!isFree()) return;
  const thing = thingsIn(layers).find((one) => one.id === id);
  if (!thing) return;
  report("redrawn", { source: "prop", word: thing.word });
  // if they asked for it by name, they'd still like one of those
  const word = thing.isProp ? (spares[0] ?? suggestProps()[0]) : thing.word;
  addProp(word, { note: "How about this…", swaps: id, isProp: thing.isProp });
}

/** Another prop, from the tray */
function surprise() {
  if (!isFree()) return;
  const [word] = spares.length > 0 ? spares : suggestProps();
  report("propped", { word });
  addProp(word, { note: "Let me think…" });
}

/** Changes the props without it counting as the player's go */
function change(next, kind = null) {
  const isOwed = owed && !isEncore;
  swap = false;
  commit(next, kind);
  settle();
  owed = isOwed;
  isWarned = false;
  showButtons();
  offerSwap();
}

function bin(id) {
  if (!isFree()) return;
  report("binned", { word: thingsIn(layers).find((thing) => thing.id === id)?.word });
  selected = null;
  change(layers.filter(({ thing }) => thing?.id !== id));
}

const angleTo = ({ clientX, clientY }, { x, y }) =>
  Math.atan2(clientY - blank.y - y * blank.radius, clientX - blank.x - x * blank.radius);

const turned = (id, angle) =>
  layers.map((layer) => (layer.thing?.id === id ? thingAt({ ...layer.thing, angle }, [layer.thing.x, layer.thing.y]) : layer));

let hasJustTurned = false;
turnButton.onpointerdown = (event) => {
  const thing = thingsIn(layers).find(({ id }) => id === selected);
  hasJustTurned = false;
  if (!event.isPrimary || !thing || !isFree()) return;
  turnButton.setPointerCapture(event.pointerId);
  dragging = { id: thing.id, from: layers, turning: { thing, start: angleTo(event, thing), x: event.clientX, y: event.clientY } };
};
turnButton.onpointermove = (event) => {
  if (!dragging?.turning) return;
  const { thing, start, x, y } = dragging.turning;
  // a wobbly tap isn't a turn
  if (!dragging.hasTurned && Math.hypot(event.clientX - x, event.clientY - y) < 6) return;
  dragging.hasTurned = true;
  let angle = thing.angle + angleTo(event, thing) - start;
  const straight = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);
  if (Math.abs(angle - straight) < STICKY) angle = straight;
  layers = turned(thing.id, angle);
  dress();
};
turnButton.onpointerup = turnButton.onpointercancel = () => {
  if (!dragging?.turning) return;
  hasJustTurned = Boolean(dragging.hasTurned);
  drop();
};
turnButton.onclick = ({ detail }) => {
  // letting go after a drag counts as a click too, but the keyboard's never does
  if (hasJustTurned && detail > 0) return (hasJustTurned = false);
  const thing = thingsIn(layers).find(({ id }) => id === selected);
  if (thing && isFree()) change(turned(thing.id, thing.angle + TURN), `turn ${thing.id}`);
};
otherButton.onclick = () => swapProp(selected);
binButton.onclick = () => bin(selected);

/** Where the buttons went, so that they stay put while the prop turns */
let placed = null;

/** Keeps the buttons beside whatever's selected */
function placeHandles() {
  const isOff = Boolean(!blank || drawing || wanted || dragging) || !["draw", "finishing"].includes(phase);
  if (surpriseButton.disabled !== isOff) surpriseButton.disabled = isOff;
  surpriseButton.hidden = !hasArtist;

  const layer = blank && layers.find(({ thing }) => thing && thing.id === selected);
  const isShown = Boolean(layer) && phase === "draw" && !drawing && !wanted && (!dragging || Boolean(dragging.turning));
  if (handles.hidden === isShown) handles.hidden = !isShown;
  // they'd slip out from under the pointer
  if (!isShown || dragging) return;
  const { right, bottom } = room();
  const { id, x, y } = layer.thing;
  const [w, h] = [handles.offsetWidth, handles.offsetHeight];
  // the same whichever way round it is
  const reach = reachOfThing(layer.thing) * blank.radius;
  const middle = { x: blank.x + x * blank.radius, y: blank.y + y * blank.radius };
  const key = [id, x, y, right, bottom].join();
  const isSame = placed?.key === key;
  const top = isSame ? placed.top : hint.offsetTop + hint.offsetHeight + 4;
  // below if there's nothing there, or else wherever covers the least
  const spots = [
    [middle.x - w / 2, middle.y + reach + 8],
    [middle.x - w / 2, middle.y - reach - h - 8],
    [middle.x + reach + 8, middle.y - h / 2],
    [middle.x - reach - w - 8, middle.y - h / 2],
  ].map(([left, down]) => [
    Math.min(Math.max(left, 8), right - w - 8),
    Math.min(Math.max(down, top), Math.max(bottom - h, top)),
  ]);
  if (!isSame) placed = { key, top, side: bestSide(spots, w, h, id, [middle.x, middle.y, reach, reach]) };
  const [left, down] = spots[placed.side];
  handles.style.transform = `translate(${Math.round(left)}px, ${Math.round(down)}px)`;
}

/** Which of the spots for some buttons covers the least. `own` is the prop that they're for. */
function bestSide(spots, w, h, id, own) {
  const boxes = takenSpots(id).map(([cx, cy, boxW, boxH]) =>
    [blank.x + cx * blank.radius, blank.y + cy * blank.radius, boxW * blank.radius, boxH * blank.radius]);
  // covering the prop they're for is the worst
  boxes.push(own, own, own, own);
  // nor should they be on top of the other buttons
  for (const button of [drawButton, surpriseButton, dressButton, swapButton, outButton, waitButton, doneButton]) {
    const { left, top, width: wide, height: tall } = button.getBoundingClientRect();
    const box = [left + wide / 2, top + tall / 2, wide / 2, tall / 2];
    if (wide > 0 && (tray.isOpen || ![drawButton, surpriseButton].includes(button))) boxes.push(box, box, box);
  }
  const covered = ([spotX, spotY]) =>
    boxes.reduce((sum, [cx, cy, boxW, boxH]) => {
      const across = Math.min(spotX + w, cx + boxW) - Math.max(spotX, cx - boxW);
      const down = Math.min(spotY + h, cy + boxH) - Math.max(spotY, cy - boxH);
      return sum + Math.max(across, 0) * Math.max(down, 0);
    }, 0);
  const costs = spots.map((spot, i) => covered(spot) + i * w * 4);
  return costs.indexOf(Math.min(...costs));
}

/** The next go at the same thing, in the same place */
function redrawThing() {
  const { id, word, isOwed, at } = offers[offer];
  const moved = thingsIn(layers).find((thing) => thing.id === id);
  // they may have moved it since it was drawn
  while (thingsIn(layers).some((thing) => thing.id === id)) layers = past.pop();
  report("redrawn", { source: "model", word });
  offer = (offer + 1) % offers.length;
  Object.assign(offers[offer], { isOwed: isOwed || owed, at: moved ? [moved.x, moved.y] : at });
  if (offers.length - offer < 3) artist.postMessage({ id, word });
  drawOffer("How about this…");
}

const thingUnder = (event) => {
  if (!blank || phase === "finishing") return null;
  const point = [(event.clientX - blank.x) / blank.radius, (event.clientY - blank.y) / blank.radius];
  const isOverBody = Math.hypot(...point) < blank.shape.reach(point);
  const reach = (event.pointerType === "touch" ? 14 : 6) / blank.radius;
  return layers.findLast((layer) => layer.thing && isOn(point, layer, reach, isOverBody)) ?? null;
};

function grab(event, layer) {
  const { x, y, id } = layer.thing;
  if (swap && offers[offer].id !== id) swap = false;
  selected = id;
  dragging = {
    id,
    from: layers,
    dx: event.clientX - (blank.x + x * blank.radius),
    dy: event.clientY - (blank.y + y * blank.radius),
  };
}

function drag({ clientX, clientY }) {
  const { id, dx, dy } = dragging;
  const { top, right, bottom } = room();
  layers = layers.map((layer) => {
    if (layer.thing?.id !== id) return layer;
    const [w, h] = halfOf(layer).map((half) => half * blank.radius);
    // all of it stays where it can be seen
    const x = Math.max(Math.min(clientX - dx, right - w - 8), w + 8);
    const y = Math.max(Math.min(clientY - dy, bottom - h), top + h);
    return thingAt(layer.thing, [(x - blank.x) / blank.radius, (y - blank.y) / blank.radius]);
  });
  dress();
}

function drop() {
  const { from, turning } = dragging;
  const moved = layers;
  dragging = null;
  layers = from;
  if (moved !== from) {
    commit(moved);
    if (compact.matches && !turning) selected = null;
    idle = Math.min(idle, 0);
    isWarned = false;
  }
  dress();
  if (isDressable()) blank.awaken();
  showButtons();
}

/** Words that the model's getting ahead with, in case they're next */
let hopes = [];
let suggested = [];
function hopeFor(typed) {
  const next = [...new Set([...understand(typed).wishes.map(({ word }) => word), ...suggested])];
  if (next.join() === hopes.join()) return;
  hopes = next;
  artist.postMessage({ hopes });
}
wordBox.oninput = () => hopeFor(wordBox.value);

function showIdeas(typed) {
  suggested = suggest(typed);
  hopeFor("");
  ideaRow.replaceChildren(
    ...suggested.map((word) => {
      const chip = Object.assign(document.createElement("button"), { type: "button", textContent: labelOf(word) });
      chip.onclick = () => {
        report("asked", { typed: labelOf(word), words: [word], isIdea: true });
        asking.hidePopover();
        ask([{ word }]);
      };
      return chip;
    }),
  );
}

asking.addEventListener("beforetoggle", ({ newState }) => {
  if (newState !== "open") return;
  wordBox.value = "";
  reply.textContent = "Or one of these:";
  showIdeas();
});
asking.addEventListener("toggle", ({ newState }) => {
  if (newState === "open") return wordBox.focus();
  // there's no need to get ahead any more
  suggested = [];
  hopes = wishes.map(({ word }) => word);
  artist.postMessage({ hopes });
  // they've had their mind on something else
  idle = Math.min(idle, 0);
  isWarned = false;
});

asking.onsubmit = (event) => {
  event.preventDefault();
  const typed = wordBox.value.trim();
  if (!typed) return wordBox.focus();
  const { wishes: some, missed: lost } = understand(typed);
  report("asked", { typed, words: some.map(({ word }) => word), missed: lost });
  if (some.length === 0) {
    reply.textContent = "I can't draw that one yet. How about:";
    showIdeas(typed);
    wordBox.select();
    return;
  }
  asking.hidePopover();
  ask(some, lost);
};

if (isAskable) {
  // it knows fewer words without these, but still works
  fetch("meanings.txt")
    .then((response) => (response.ok ? response.text() : Promise.reject(new Error("Not found"))))
    .then(knowMeanings)
    .catch(() => {});
}

// ---- the pen's go ----

/** What the pen could draw for each finish: one line of it, or all of them */
const linesFrom = (ink, finishes) =>
  nextFrom(ink, finishes).map((stroke) => [stroke]);

const offersFrom = (source, lines) =>
  lines
    .map((some) => ({
      source: some.some(({ isTwin }) => isTwin) ? "mirrored" : source,
      lines: some.map((stroke) => blank.shape.keepInside(stroke)).filter(Boolean),
    }))
    .filter(({ lines }) => lines.length > 0);

const hasNose = (ink) => partsOf(ink).includes("nose");

/**
 * Puts new ideas ahead of any copied ones that haven't been seen yet. `list` is
 * what they're for, as the pen may have moved on to something else since.
 */
function addOffers(more, list) {
  const seen = list === offers ? offer : (lineOffers.findLast((one) => one.offers === list)?.offer ?? 0);
  for (const one of more) {
    if (isNosing && !hasNose([...ideas.ink, ...one.lines])) continue;
    if (list.some(({ lines }) => areAlike(one.lines, lines))) continue;
    const copied = list.findIndex(({ source }, i) => i > seen && source === "copied");
    list.splice(copied < 0 ? list.length : copied, 0, one);
  }
}

function takeTurn() {
  const isExtra = isEncore && props.length > 0;
  owed = held = isEncore = false;
  if (isExtra) return addProp(props[0]);
  const { shape } = blank;
  const ink = inkOf(layers), wearing = wornIn(layers);
  isNosing = !noseless && isComplete(ink) && !hasNose(ink);
  const isFinished = isComplete(ink) && !isNosing;
  if (isFinished && props.length > 0) return addProp(props[0]);
  const outfits =
    isFinished && wearing.length < MAX_WORN
      ? outfitsFor(ink, animals, { wearing, recent, shape })
      : [];
  if (outfits.length > 0) {
    offers = [outfits[0]];
    offer = 0;
    lastExtra = "outfit";
    drawOffer("Ooh, I know what you need…");
    return;
  }
  // everything else is lines
  offers = [];
  offer = -1;
  const finishes = matchEyes(ink, ideas.finishes);
  addOffers(offersFrom("model", linesFrom(ink, finishes)), offers);
  const isMatching = isOneEyed(ink, finishes);
  const best = offers.length;
  // it doesn't always have enough good ideas, so there are some to swap to
  if (offers.length < 3) {
    const copied = offersFrom("copied", nextStrokes(ink, faces).map((stroke) => [stroke]));
    offers.push(...copied.filter(({ lines }) => !isNosing || hasNose([...ink, ...lines])));
  }
  if (isNosing && offers.length === 0) {
    // nothing fits, so get on with the dressing up
    noseless = true;
    return takeTurn();
  }
  // one of the best few, to be less predictable, but a second eye should match the first
  const choices = isMatching && best > 0 ? 1 : Math.min(best || offers.length, 3);
  const [first] = offers.splice(Math.floor(Math.random() * choices), 1);
  if (first) offers.unshift(first);
  offer = 0;
  if (offers.length === 0) return settle("Looks finished to me! Add more if you like");
  sources.push(offers[offer].source);
  drawOffer("My turn…");
}

const offered = () => {
  const { pieces, lines, word, at } = offers[offer];
  if (word) return [thingAt(offers[offer], at)];
  return pieces ? pieces.map(pieceOf) : lines.map((line) => lineOf(line, "pen"));
};

function drawOffer(text) {
  phase = "finishing";
  swap = false;
  dress();
  hint.textContent = text;
  const added = offered();
  const strokes = added.flatMap(({ strokes }) => strokes);
  pen = new Pen(blank, strokes);
  showButtons();
}

function finished() {
  const { pieces, word, isOwed, isLoose, isProp, note, id, swaps, chain } = offers[offer];
  commit([...layers, ...offered()], swaps ? `props ${chain}` : null);
  // on a small screen the buttons wait until they're wanted
  if (word) selected = compact.matches && !swaps ? null : id;
  if (pieces) recent = [...recent, ...pieces.map(({ name }) => name)].slice(-14);
  // accessories get swapped in the tray instead
  // and props have their own buttons
  swap = !pieces && !isProp && offers.length > 1 && wishes.length === 0;
  if (!pieces && !word) lineOffers.push({ after: layers, before: past.at(-1), offers, offer });
  if (word) {
    const done = missed.length > 0 ? `I can't draw “${missed.join("” or “")}” yet` : "Ta-da! Drag it anywhere";
    const found = withArticle(word);
    if (isProp) settle(`${found[0].toUpperCase()}${found.slice(1)}! ${compact.matches ? "Tap it for more" : "Drag it anywhere"}`);
    else settle(wishes.length > 0 || isLoose ? note : done);
    owed = isOwed;
    idle = -DRAG_TIME;
    isWarned = false;
    showButtons();
  } else if (pieces) settle(`${reveal(pieces) ?? "Ta-da!"} Your turn`);
  else {
    settle();
    planEncore();
  }
}

/** Takes the pen away, leaving whatever it had drawn */
function interrupt() {
  const { pieces, lines, word } = offers[offer];
  if (pieces || word) commit([...layers, ...offered()]);
  else {
    // it can only be part of the way through a line
    const count = lines.length - pen.queue.length;
    const added = lines.slice(0, count).map((line) => lineOf(line, "pen"));
    if (pen.current.length > 1) added.push(lineOf([...pen.current], "pen"));
    if (added.length > 0) commit([...layers, ...added]);
  }
  phase = "draw";
  pen = null;
  dress();
}

// ---- the buttons ----

const areSame = (some, others) => some?.length === others?.length && some.every((layer, i) => layer === others[i]);

/** If the last thing there is a line of the pen's, they can swap it, whatever's come and gone since */
function offerSwap() {
  const found = lineOffers.findLast(({ after }) => areSame(after, layers));
  if (!found || found.offers.length < 2) return;
  ({ offers, offer } = found);
  swap = true;
  showButtons();
}

function undo() {
  if (!blank || drawing || dragging) return;
  forget();
  swap = false;
  flicking = null;
  // the pen hadn't finished, so there's nothing to go back to yet
  if (phase !== "finishing") {
    if (past.length === 0) return;
    future.push(layers);
    const hadNose = hasNose(inkOf(layers));
    layers = past.pop();
    if (thingsIn(future.at(-1)).length > thingsIn(layers).length && !isAskable) propless = true;
    if (!thingsIn(layers).some(({ id }) => id === selected)) selected = null;
    if (hadNose && inkOf(layers).length > 0 && !hasNose(inkOf(layers))) noseless = true;
  }
  undone++;
  settle();
  offerSwap();
  if (held) think();
}

function redo() {
  if (!blank || drawing || dragging || phase === "finishing" || future.length === 0) return;
  swap = false;
  flicking = null;
  past.push(layers);
  layers = future.pop();
  settle();
  offerSwap();
  if (held) think();
}

/** Something's been picked in the tray, or null to take it off */
function wear(kind, piece) {
  if (!blank || drawing || dragging) return;
  const isOn = wornIn(layers).find((worn) => worn.kind === kind);
  if (isOn?.name === piece?.name) return;
  const isOwed = owed, wasEncore = isEncore;
  swap = false;
  flicks++;
  const swapped = layers
    // the new one wins if there's no room for both
    .filter((layer) => {
      if (!layer.piece || layer.piece.kind === kind) return true;
      return !piece || !clash(piece, layer.piece);
    })
    .flatMap((layer) => {
      if (layer.piece?.kind !== kind) return [layer];
      return piece ? [pieceOf(piece)] : [];
    });
  if (piece && !isOn) swapped.push(pieceOf(piece));
  commit(swapped, kind);
  settle((piece && reveal([piece])) ?? undefined);
  owed = isOwed;
  if (wasEncore) {
    // it might go with what they've just put on
    isEncore = true;
    isWarned = false;
    planProps(true);
  }
  showButtons();
}

/** Says why some things in the tray are greyed out, or null if nothing is */
function explain(blocker, label) {
  if (!blank || drawing || phase !== "draw") return;
  const name = blocker?.halves ? "mixture" : blocker?.name;
  if (!blocker) hint.textContent = yourTurn();
  else if (blocker.noRoom) hint.textContent = `No room for ${label} ${blocker.noRoom}`;
  else hint.textContent = `Take off the ${name} to wear ${label}`;
}

waitButton.onclick = () => {
  if (drawing || phase !== "draw") return;
  if (held) return takeTurn();
  held = true;
  hint.textContent = "Take your time";
  showButtons();
};

dressButton.onclick = () => {
  if (drawing || !blank) return;
  if (phase === "finishing") interrupt();
  dressing = true;
  held = swap = tucked = false;
  settle();
};

surpriseButton.onclick = surprise;

drawButton.onclick = () => {
  tucked = true;
  // its buttons would be in the way
  selected = null;
  tray.open(false);
  hint.textContent = "Add another line";
  showButtons();
};

doneButton.onclick = () => {
  tucked = true;
  selected = null;
  settle();
  offerSwap();
};

undoButton.onclick = undo;
redoButton.onclick = redo;

swapButton.onclick = () => {
  if (offers[offer].word) return redrawThing();
  const { lines, source } = offers[offer];
  report("redrawn", { source, ink: rounded(inkOf(layers)), lines: rounded(lines) });
  const { before } = lineOffers.findLast(({ after }) => areSame(after, layers)) ?? {};
  if (!before || areSame(before, past.at(-1))) layers = past.pop();
  else {
    // they've added and binned something since, so this is another step
    pulled = layers;
    layers = before;
  }
  future = [];
  offer = (offer + 1) % offers.length;
  // there'll be more by the time they're wanted
  const left = offers.slice(offer + 1).filter(({ source }) => source === "model").length;
  if (isMakingUp && left < 3) think(true);
  sources.push(offers[offer].source);
  drawOffer("How about this…");
};

againButton.onclick = () => {
  menu.hidePopover();
  if (drawing || layers.length === 0) return;
  swap = false;
  forget();
  commit([]);
  settle();
};

sourceButton.onclick = () => {
  menu.hidePopover();
  isMakingUp = !isMakingUp;
  sourceButton.textContent = isMakingUp ? "Copy real doodles instead" : "Make up doodles instead";
  report("source", { source: isMakingUp ? "model" : "copied" });
  if (blank) showButtons();
  think();
};

modelButton.onclick = () => {
  menu.hidePopover();
  model = model === "doodles" ? "faces" : "doodles";
  modelButton.textContent = model === "doodles" ? "Use the smaller model" : "Use the bigger model";
  showButtons();
  report("model", { model });
  think();
};

linesButton.onclick = () => {
  menu.hidePopover();
  isVaried = !isVaried;
  linesButton.textContent = isVaried ? "Use even lines" : "Use brush lines";
  report("lines", { lines: isVaried ? "brush" : "even" });
};

outButton.onclick = () => {
  if (drawing || dragging) return;
  if (pulled) layers = pulled;
  selected = pulled = null;
  forget();
  made++;
  swap = false;
  pen = null;
  dress();
  report("made", {
    made,
    shape: blank.shape.name,
    mode: "turns",
    ink: rounded(inkOf(layers)),
    by: layers.flatMap(({ by }) => by ?? []),
    wearing: wornIn(layers).map(({ name }) => name),
    undone,
    flicks,
    things: thingsIn(layers).map(({ word }) => word),
    sources,
    model,
    thinking,
    lines: isVaried ? "brush" : "even",
  });
  blank.awaken();
  release(blank);
  blank = null;
  phase = "roam";
  // nothing nags for another, as wanting one is what's being tested
  hint.textContent = made === 1 ? "Give them a push!" : "";
  tray.open(false);
  showButtons();
};
anotherButton.onclick = newBlank;

function release(fella) {
  const angle = Math.random() * Math.PI * 2;
  fella.vx = Math.cos(angle) * 260;
  fella.vy = Math.sin(angle) * 260;
  fella.pop = 1;
  fella.shrinking = true;
  crowd.push(fella);
  if (crowd.length > MAX_CROWD) crowd.shift();
}

// ---- input ----

/** Fingers can start a little way off the edge, but a mouse shows what it's over */
const reachOf = (type) => (type === "mouse" ? 1 : 1.15);

function onBody({ clientX, clientY }, reach) {
  const x = (clientX - blank.x) / blank.radius;
  const y = (clientY - blank.y) / blank.radius;
  const far = Math.hypot(x, y) / blank.shape.reach([x, y]);
  if (far > reach) return null;
  const pull = far > EDGE ? EDGE / far : 1;
  return [x * pull, y * pull];
}

function follow({ clientX, clientY }) {
  hand.x = clientX;
  hand.y = clientY;
}

canvas.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary) return;
  follow(event);
  hand.on = true;
  if (!blank) return;
  const thing = thingUnder(event);
  if (thing) {
    grab(event, thing);
    showButtons();
    canvas.setPointerCapture(event.pointerId);
    return;
  }
  const point = onBody(event, reachOf(event.pointerType));
  selected = null;
  if (!point) return;
  // the player can always take the pen back
  if (phase === "finishing") interrupt();
  swap = false;
  hint.textContent = "";
  blank.features = null;
  drawing = [point];
  showButtons();
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", (event) => {
  if (!event.isPrimary) return;
  follow(event);
  hand.on = true;
  if (dragging) return dragging.turning ? undefined : drag(event);
  if (!drawing) return;
  for (const move of event.getCoalescedEvents?.() ?? [event]) {
    const point = onBody(move, Infinity);
    const [x, y] = drawing.at(-1);
    if (Math.hypot(point[0] - x, point[1] - y) > 0.025) drawing.push(point);
  }
});

function lift(event) {
  if (!event.isPrimary) return;
  if (event.pointerType !== "mouse") hand.on = false;
  if (dragging) return drop();
  if (!drawing) return;
  const line = lineOf(drawing, "player");
  drawing = null;
  commit([...layers, line]);
  if (compact.matches && tray.isOpen) {
    // they've gone back to drawing
    tucked = true;
    tray.open(false);
  }
  owed = true;
  isEncore = false;
  idle = 0;
  isWarned = false;
  if (held) hint.textContent = "Take your time";
  think();
  planProps();
  dress();
  showButtons();
}
canvas.addEventListener("pointerup", lift);
canvas.addEventListener("pointercancel", lift);
canvas.addEventListener("pointerleave", () => (hand.on = false));
addEventListener("resize", () => {
  layOut();
  if (blank) Object.assign(blank, spot());
});
compact.addEventListener("change", () => {
  tucked = compact.matches;
  if (!blank) return;
  if (phase === "draw") tray.open(isDressable() && !tucked);
  showButtons();
});
addEventListener("keydown", (event) => {
  if (!(event.metaKey || event.ctrlKey) || event.altKey || event.target === wordBox) return;
  const key = event.key.toLowerCase();
  if (key !== "z" && key !== "y") return;
  event.preventDefault();
  if (key === "y" || event.shiftKey) redo();
  else undo();
});

// ---- moving about ----

function bounce(a, b, bIsSolid) {
  const dx = a.x - b.x, dy = a.y - b.y;
  const far = Math.hypot(dx, dy) || 1;
  const overlap = a.radius + b.radius - far;
  if (overlap <= 0) return;
  const nx = dx / far, ny = dy / far;
  const share = bIsSolid ? 1 : 0.5;
  a.x += nx * overlap * share;
  a.y += ny * overlap * share;
  if (!bIsSolid) {
    b.x -= nx * overlap * share;
    b.y -= ny * overlap * share;
  }
  const closing = (a.vx - (b.vx ?? 0)) * nx + (a.vy - (b.vy ?? 0)) * ny;
  if (closing >= 0) return;
  const push = closing * (bIsSolid ? 1.9 : 0.95);
  a.vx -= push * nx;
  a.vy -= push * ny;
  if (!bIsSolid) {
    b.vx += push * nx;
    b.vy += push * ny;
  }
  if (closing < -250) {
    for (const one of bIsSolid ? [a] : [a, b]) {
      one.pop = Math.max(one.pop, 0.5);
      one.gasp = 0.45;
    }
  }
}

const lastHand = { x: 0, y: 0 };
function moveCrowd(seconds) {
  hand.vx = (hand.x - lastHand.x) / seconds;
  hand.vy = (hand.y - lastHand.y) / seconds;
  Object.assign(lastHand, { x: hand.x, y: hand.y });
  const size = Math.min(width, height) * 0.075 + 14;

  // nobody gets lost behind the tray
  const floor = tray.isOpen && !beside.matches ? tray.top : height;

  crowd.forEach((fella, i) => {
    if (fella.shrinking) {
      fella.radius += (size - fella.radius) * Math.min(seconds * 6, 1);
      if (fella.radius - size < 1) fella.shrinking = false;
    } else fella.radius = size;

    // settles into a gentle drift
    const speed = Math.hypot(fella.vx, fella.vy) || 1;
    const drift = calm.matches ? 0 : 45;
    const wanted = Math.min(drift + (speed - drift) * Math.exp(-seconds * 0.9), 1500);
    fella.vx *= wanted / speed;
    fella.vy *= wanted / speed;
    fella.x += fella.vx * seconds;
    fella.y += fella.vy * seconds;

    for (const other of crowd.slice(0, i)) {
      if (!fella.shrinking && !other.shrinking) bounce(fella, other, false);
    }
    if (!fella.shrinking) {
      if (hand.on && !drawing && !dragging) bounce(fella, { ...hand, radius: 24 }, true);
      if (blank) bounce(fella, blank, true);
    }
    const r = fella.radius;
    if (fella.x < r) [fella.x, fella.vx] = [r, Math.abs(fella.vx)];
    if (fella.x > width - r) [fella.x, fella.vx] = [width - r, -Math.abs(fella.vx)];
    if (fella.y < r) [fella.y, fella.vy] = [r, Math.abs(fella.vy)];
    if (fella.y > floor - r) {
      fella.y += (floor - r - fella.y) * Math.min(seconds * 10, 1);
      fella.vy = -Math.abs(fella.vy);
    }
  });
}

/** Picks the cursor, which cursors.css does the rest of */
function showCursor() {
  let over = "page";
  // the same hand is for pushing fellas and moving things
  if (phase === "roam" || dragging) over = "crowd";
  else if (!drawing && thingUnder({ clientX: hand.x, clientY: hand.y, pointerType: "mouse" })) over = "crowd";
  else if (blank && (drawing || onBody({ clientX: hand.x, clientY: hand.y }, reachOf("mouse")))) over = "fella";
  if (canvas.dataset.over !== over) canvas.dataset.over = over;
}

/** Safari can forget about the cursors once the mouse has left, so put them on afresh */
function refreshCursors() {
  const link = document.querySelector("#cursors");
  link.replaceWith(link.cloneNode());
}
document.documentElement.addEventListener("mouseenter", ({ buttons }) => {
  if (buttons === 0) refreshCursors();
});
addEventListener("focus", refreshCursors);

/** How much time's left before the pen's go, from 1 to 0 */
let countdown = 0;
let isWarned = false;

/** A ring around the fella that runs out */
function drawCountdown() {
  if (countdown === 0) return;
  const top = -Math.PI / 2;
  ctx.lineCap = "round";
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#ffffff";
  ctx.beginPath();
  // clear of any corners, but not off the page
  const reach = Math.max(...blank.shape.path.map((point) => Math.hypot(...point))) + 0.12;
  const radius = Math.min(blank.radius * reach, width / 2 - 8);
  ctx.arc(blank.x, blank.y, radius, top, top + Math.PI * 2 * countdown);
  ctx.stroke();
}

let before = performance.now();
function frame(now) {
  const seconds = Math.min(Math.max((now - before) / 1000, 0.001), 0.05);
  before = now;

  countdown = 0;
  const isBusy = drawing || dragging || wanted || wishes.length > 0 || asking.matches(":popover-open") || tray.isInUse || (compact.matches && tray.isOpen);
  if ((wanted?.offers.length > 0 || wanted?.isDone) && phase === "draw" && !drawing && !dragging) showWanted();
  else if (!wanted && wishes.length > 0 && phase === "draw" && !drawing && !dragging) wantNext();
  if (phase === "draw" && owed && !held && !isBusy) {
    idle += seconds;
    if (idle > GRACE) {
      countdown = Math.max(1 - (idle - GRACE) / (PATIENCE - GRACE), 0);
      if (!isWarned) hint.textContent = isEncore ? "Ooh, hang on…" : "My turn soon…";
      isWarned = true;
    }
    const isReady = ideas.isDone || idle > MAX_PATIENCE;
    if (isReady && idle > PATIENCE) takeTurn();
  }
  if (phase === "finishing") {
    pen.update(seconds);
    if (pen.done) finished();
  }
  // if the page moved while something's being dragged, it'd slip out of their hand
  if (blank && !dragging) {
    const target = spot();
    for (const key of ["x", "y", "radius"]) {
      blank[key] += (target[key] - blank[key]) * Math.min(seconds * 6, 1);
    }
  }
  placeHandles();
  moveCrowd(seconds);
  showCursor();

  ctx.clearRect(0, 0, width, height);
  if (blank) drawCountdown();
  for (const fella of blank ? [...crowd, blank] : crowd) fella.update(seconds);
  for (const fella of crowd) fella.draw();
  if (blank) {
    const wet = drawing ?? pen?.wet;
    // nobody knows how long the player's line will be
    blank.draw(wet?.length ? [Object.assign(wet, { whole: wet.whole ?? null })] : []);
  }
  requestAnimationFrame(frame);
}

layOut();
requestAnimationFrame(frame);
try {
  const doodles = await fetch("faces.bin");
  if (!doodles.ok) throw new Error("Not found");
  faces = unpack(await doodles.arrayBuffer());
  newBlank();
} catch {
  hint.textContent = "The doodles didn't load. Try refreshing the page?";
}
