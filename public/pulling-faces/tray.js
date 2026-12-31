// The dressing-up tray: a row of kinds, and everything of one kind to flick
// through. What's picked is up to main.js; this only shows it.
import { inTheWay, isAnimal } from "./accessories.js";
import { smooth } from "./match.js";

/** Milliseconds of peace before they're done with it */
const QUIET = 900;
/** How far to turn the wheel for each card, where they're tried on as they go past */
const NOTCH = 60;

/** In the order they're shown, each with something to stand for it */
const KINDS = [
  { kind: "head", label: "Hats", example: "top hat" },
  { kind: "eyes", label: "Glasses", example: "round glasses" },
  { kind: "ears", label: "Ears", example: "headphones" },
  { kind: "cheeks", label: "Cheeks", example: "rosy cheeks" },
  { kind: "lip", label: "Moustaches", example: "moustache" },
  { kind: "neck", label: "Neckwear", example: "bow tie" },
  { kind: "body", label: "Animals", example: "rabbit" },
  { kind: "mix", label: "Mixtures" },
];
const SVG = "http://www.w3.org/2000/svg";
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const titled = (name) => name[0].toUpperCase() + name.slice(1);

const boxOf = (strokes) => {
  const xs = strokes.flat().map(([x]) => x), ys = strokes.flat().map(([, y]) => y);
  return { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) };
};

/** `box` is what to fit in, which is all of the strokes unless it's given */
function picture(strokes, { l, r, t, b } = boxOf(strokes)) {
  const size = Math.max(r - l, b - t, 0.3);
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", [(l + r - size) / 2, (t + b - size) / 2, size, size].join(" "));
  svg.setAttribute("aria-hidden", "true");
  for (const stroke of strokes) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", `M${stroke.map((point) => point.map((n) => n.toFixed(3))).join("L")}l.001 0`);
    const isOwn = stroke.paint?.startsWith("#");
    path.setAttribute("class", isOwn ? "own" : (stroke.paint ?? "bare"));
    if (isOwn) path.style.fill = stroke.paint;
    svg.append(path);
  }
  return svg;
}

/** The fella with one thing on */
const wearing = ({ strokes }, { shape, ink }) => {
  const body = Object.assign([...shape.path, shape.path[0]], { paint: "body" });
  const all = strokes.map(smooth);
  return [
    ...all.filter(({ behind }) => behind),
    body,
    ...ink.map(smooth),
    ...all.filter(({ behind }) => !behind),
  ];
};

/** Something to stand for a whole kind, on its own as it's so small */
function icon(piece, fella) {
  if (isAnimal(piece)) return picture(wearing(piece, { ...fella, ink: [] }));
  // the arms of glasses, and a second cheek, would make the rest tiny
  const isWide = /glasses/.test(piece.name) || piece.name === "rosy cheeks";
  return picture((isWide ? piece.plain.slice(0, 3) : piece.plain).map(smooth));
}

function cross() {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "cross");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", "M6 6L18 18M18 6L6 18");
  svg.append(path);
  return svg;
}

export class Tray {
  isOpen = false;
  wardrobe = {};
  worn = [];
  kind = null;
  /** The cards on show, starting with one to take it off */
  cards = [];
  /** Whether the player's moving the row, rather than us */
  isFlicked = false;
  /** When it was last touched */
  touched = -Infinity;
  /** Where the wheel's taking the row, or null if it's there */
  goal = null;
  turned = 0;

  /** `onBlocked` gets told what's in the way of something, or null if nothing is */
  constructor(root, onPick, onBlocked) {
    this.root = root;
    this.onBlocked = onBlocked;
    this.onPick = onPick;
    this.tabs = root.querySelector("#kinds");
    this.row = root.querySelector("#row");
    root.querySelector("#previous").onclick = () => this.step(-1);
    root.querySelector("#next").onclick = () => this.step(1);
    for (const type of ["pointerdown", "wheel", "touchstart"]) {
      this.row.addEventListener(type, () => (this.isFlicked = true), { passive: true });
    }
    for (const type of ["pointerdown", "pointermove", "wheel", "keydown"]) {
      root.addEventListener(type, () => (this.touched = performance.now()), { passive: true });
    }
    this.row.addEventListener("wheel", (event) => this.turn(event), { passive: false });
    this.row.addEventListener("scroll", () => this.flick(), { passive: true });
    // it can't stay on something that won't go on
    this.row.addEventListener("scrollend", () => this.isSnapping && this.blockerOf(this.middle) && this.centre());
    // the widths are different, so the same place is a different card
    addEventListener("resize", () => this.centre("instant"));
    this.row.addEventListener("keydown", (event) => {
      const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
      if (!by) return;
      event.preventDefault();
      this.step(by);
      this.cards[this.index].focus({ preventScroll: true });
    });
    this.tabs.addEventListener("keydown", (event) => {
      const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!by) return;
      event.preventDefault();
      const all = [...this.tabs.children];
      const next = all.at((all.findIndex(({ id }) => id === `kind-${this.kind}`) + by) % all.length);
      next.click();
      next.focus();
    });
  }

  get top() {
    return this.root.offsetTop;
  }
  get left() {
    return this.root.offsetLeft;
  }

  get isInUse() {
    return this.isOpen && performance.now() - this.touched < QUIET;
  }
  /** Whether whatever's in the middle gets tried on, as there's no room for arrows */
  get isSnapping() {
    return getComputedStyle(this.row).scrollSnapType !== "none";
  }

  fade(isFaded) {
    this.root.classList.toggle("faded", isFaded);
  }

  open(isOpen) {
    this.isOpen = isOpen;
    this.root.classList.toggle("open", isOpen);
    this.root.inert = !isOpen;
  }

  /** Puts in everything that suits a fella, given their `shape`, `ink` and `colours` */
  fill(wardrobe, fella) {
    this.wardrobe = wardrobe;
    this.fella = fella;
    this.root.style.setProperty("--body", fella.colours.body);
    this.root.style.setProperty("--ink", fella.colours.ink);
    const kinds = KINDS.filter(({ kind }) => wardrobe[kind].length > 0);
    this.tabs.replaceChildren(
      ...kinds.map(({ kind, label, example }) => {
        const tab = document.createElement("button");
        tab.type = "button";
        tab.id = `kind-${kind}`;
        tab.setAttribute("role", "tab");
        tab.setAttribute("aria-label", label);
        tab.setAttribute("aria-controls", "row");
        const text = document.createElement("span");
        text.textContent = label;
        const all = wardrobe[kind];
        tab.append(icon(all.find(({ name }) => name === example) ?? all[0], fella), text);
        tab.onclick = () => {
          this.show(kind);
          this.explain();
        };
        return tab;
      }),
    );
    this.show(kinds.some(({ kind }) => kind === this.kind) ? this.kind : kinds[0].kind);
  }

  /** Changes which kind is on show */
  show(kind) {
    this.kind = kind;
    for (const tab of this.tabs.children) {
      const isShown = tab.id === `kind-${kind}`;
      tab.setAttribute("aria-selected", isShown);
      tab.tabIndex = isShown ? 0 : -1;
    }
    this.row.setAttribute("aria-label", KINDS.find((one) => one.kind === kind).label);
    const looks = this.wardrobe[kind].map((piece) => wearing(piece, this.fella));
    // the same for all of them, so that the fella doesn't change size
    const box = boxOf(looks.flat());
    this.cards = [null, ...this.wardrobe[kind]].map((piece, i) => {
      const card = document.createElement("button");
      card.type = "button";
      card.setAttribute("role", "radio");
      const name = document.createElement("span");
      name.textContent = piece ? titled(piece.name) : "None";
      card.append(piece ? picture(looks[i - 1], box) : cross(), name);
      card.onclick = () => this.pick(i);
      return card;
    });
    this.row.replaceChildren(...this.cards);
    this.mark();
    this.centre("instant");
  }

  /** Shows what they've got on. If it's just changed, that's the kind to show. */
  wear(worn) {
    const nameIn = (all, kind) => all.find((one) => one.kind === kind)?.name;
    const changed = KINDS.map(({ kind }) => kind).filter(
      (kind) => this.wardrobe[kind].length > 0 && nameIn(worn, kind) !== nameIn(this.worn, kind),
    );
    this.worn = worn;
    if (changed.length > 0 && !changed.includes(this.kind)) {
      this.show(changed.find((kind) => nameIn(worn, kind)) ?? changed[0]);
      return;
    }
    this.mark();
    if (!this.isFlicked) this.centre();
  }

  get index() {
    const name = this.worn.find(({ kind }) => kind === this.kind)?.name;
    return this.wardrobe[this.kind].findIndex((one) => one.name === name) + 1;
  }

  /** What would have to come off to wear card i, if anything */
  blockerOf(i) {
    const piece = this.wardrobe[this.kind]?.[i - 1];
    return piece && inTheWay(piece, this.worn);
  }

  /** Says what's in the way of the kind that's on show */
  explain() {
    const blocked = this.cards.map((_, i) => this.blockerOf(i)).filter(Boolean);
    const label = KINDS.find(({ kind }) => kind === this.kind).label.toLowerCase();
    const isAll = blocked.length === this.cards.length - 1;
    this.onBlocked(blocked[0] ?? null, isAll ? label : `more ${label}`);
  }

  mark() {
    this.cards.forEach((card, i) => {
      card.setAttribute("aria-checked", i === this.index);
      card.setAttribute("aria-disabled", Boolean(this.blockerOf(i)));
      card.tabIndex = i === this.index ? 0 : -1;
    });
    for (const tab of this.tabs.children) {
      const pieces = this.wardrobe[tab.id.replace("kind-", "")];
      tab.classList.toggle("blocked", pieces.every((piece) => inTheWay(piece, this.worn)));
    }
  }

  pick(i) {
    this.isFlicked = false;
    const blocker = this.blockerOf(i);
    if (blocker) return this.onBlocked(blocker, "that");
    this.onPick(this.kind, this.wardrobe[this.kind][i - 1] ?? null);
    this.centre();
  }

  step(by) {
    const { length } = this.cards;
    let i = this.index;
    // there's always "None" to stop at
    do i = (i + by + length) % length;
    while (this.blockerOf(i));
    this.pick(i);
  }

  /** Moves the row along with a wheel that only goes up and down */
  turn(event) {
    const { deltaX, deltaY, deltaMode, ctrlKey } = event;
    // sideways already works, and ctrl is for zooming
    if (ctrlKey || Math.abs(deltaX) >= Math.abs(deltaY)) {
      this.goal = null;
      return;
    }
    event.preventDefault();
    // some browsers count in lines or pages
    const by = deltaY * [1, 32, this.row.clientWidth][deltaMode];
    if (this.isSnapping) {
      this.turned += by;
      if (Math.abs(this.turned) < NOTCH) return;
      const way = Math.sign(this.turned);
      this.turned = 0;
      // no going round, as it'd be a surprise
      const next = this.cards.findIndex((_, i) => i > this.index && !this.blockerOf(i));
      const before = this.cards.findLastIndex((_, i) => i < this.index && !this.blockerOf(i));
      const i = way > 0 ? next : before;
      if (i >= 0) this.pick(i);
      return;
    }
    const most = this.row.scrollWidth - this.row.clientWidth;
    const isMoving = this.goal !== null;
    this.goal = Math.min(Math.max((this.goal ?? this.row.scrollLeft) + by, 0), most);
    if (calm.matches) {
      this.row.scrollLeft = this.goal;
      this.goal = null;
    } else if (!isMoving) requestAnimationFrame(() => this.glide());
  }

  glide() {
    if (this.goal === null) return;
    const left = this.goal - this.row.scrollLeft;
    // it only stops on whole pixels in some browsers
    this.row.scrollLeft = Math.abs(left) < 4 ? this.goal : this.row.scrollLeft + left * 0.3;
    if (Math.abs(left) < 4) this.goal = null;
    else requestAnimationFrame(() => this.glide());
  }

  /** Brings the one that's on to the middle */
  centre(behavior = calm.matches ? "instant" : "smooth") {
    // there's nothing in it until there's a face to dress up
    if (!this.kind) return;
    const card = this.cards[this.index];
    this.isFlicked = false;
    this.goal = null;
    this.row.scrollTo({ left: card.offsetLeft + card.offsetWidth / 2 - this.row.clientWidth / 2, behavior });
  }

  /** The card that's closest to the middle */
  get middle() {
    const middle = this.row.scrollLeft + this.row.clientWidth / 2;
    const away = this.cards.map((card) => Math.abs(card.offsetLeft + card.offsetWidth / 2 - middle));
    return away.indexOf(Math.min(...away));
  }

  /** Tries on whatever's in the middle, where there's no room for arrows */
  flick() {
    if (!this.isFlicked || !this.isOpen || !this.isSnapping) return;
    const i = this.middle;
    if (i !== this.index && !this.blockerOf(i)) this.onPick(this.kind, this.wardrobe[this.kind][i - 1] ?? null);
  }
}
