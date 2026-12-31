// Works out what to draw from what someone typed.

// What people might call the things the model can draw. The names on the left
// are the ones it was trained with.
const THINGS = {
  airplane: ["plane", "jet"],
  "birthday cake": ["cake", "gateau"],
  bowtie: ["dicky bow"],
  butterfly: ["moth"],
  cactus: ["cacti"],
  campfire: ["bonfire"],
  cat: ["kitten", "kitty", "pussycat"],
  "coffee cup": ["coffee", "cup", "mug", "tea", "cuppa", "teacup", "cup of tea", "cup of coffee", "hot chocolate"],
  crown: ["tiara"],
  diamond: ["gem", "jewel", "gemstone"],
  dog: ["doggy", "puppy"],
  duck: ["duckling", "ducky", "rubber duck"],
  fish: ["goldfish"],
  flower: ["daisy", "rose", "sunflower", "tulip", "blossom"],
  "flying saucer": ["ufo", "spaceship"],
  guitar: ["ukulele", "banjo"],
  hamburger: ["burger", "cheeseburger"],
  hat: ["top hat"],
  "hot air balloon": ["balloon"],
  "hot dog": ["hotdog", "sausage"],
  "ice cream": ["ice cream cone", "icecream", "gelato"],
  leaf: ["leaves"],
  "light bulb": ["lightbulb", "bulb", "light", "lamp"],
  lightning: ["bolt of lightning", "thunderbolt", "thunder"],
  lollipop: ["lolly", "lollypop"],
  mouse: ["mice"],
  mushroom: ["toadstool", "fungus", "fungi"],
  "palm tree": ["palm"],
  pants: ["jeans"],
  pencil: ["crayon", "pen"],
  pizza: ["pizza slice"],
  popsicle: ["ice pop"],
  sailboat: ["boat"],
  shoe: ["trainer", "trainers"],
  snowflake: ["snow"],
  snowman: ["snowmen", "snowperson"],
  strawberry: ["berry"],
  sun: ["sunshine"],
  sword: ["dagger"],
  teapot: ["pot of tea", "kettle"],
  "The Eiffel Tower": ["paris"],
  toilet: ["loo"],
  trumpet: ["horn", "bugle"],
  "wine glass": ["wine", "goblet", "glass of wine"],
};
/** For the ones that go by something else here. These count as names for them too. */
const LABELS = {
  airplane: "aeroplane",
  bottlecap: "bottle top",
  bowtie: "bow tie",
  "cell phone": "mobile phone",
  cookie: "biscuit",
  couch: "sofa",
  donut: "doughnut",
  dresser: "chest of drawers",
  eraser: "rubber",
  eyeglasses: "glasses",
  firetruck: "fire engine",
  flashlight: "torch",
  "garden hose": "hosepipe",
  lightning: "lightning bolt",
  mailbox: "postbox",
  marker: "felt tip",
  pants: "trousers",
  "paint can": "paint tin",
  popsicle: "ice lolly",
  "power outlet": "plug socket",
  purse: "handbag",
  rollerskates: "roller skates",
  "sea turtle": "turtle",
  "see saw": "seesaw",
  "soccer ball": "football",
  streetlight: "street lamp",
  "string bean": "green bean",
  sweater: "jumper",
  "swing set": "swing",
  "teddy-bear": "teddy bear",
  "tennis racquet": "tennis racket",
  "The Eiffel Tower": "Eiffel Tower",
  "The Great Wall of China": "Great Wall of China",
  "The Mona Lisa": "Mona Lisa",
  truck: "lorry",
  wristwatch: "watch",
};
/** You can't have one of these */
const PLURALS = [
  ...["asparagus", "binoculars", "bread", "broccoli", "camouflage", "drums", "eyeglasses", "flip flops", "grapes", "grass"],
  ...["headphones", "matches", "pants", "peas", "pliers", "rain", "rollerskates", "scissors", "shorts", "stairs"],
  ...["stitches", "toothpaste", "underwear", "yoga"],
];
/** These mean something else in Britain, whatever the names above say */
const BRITISH = { pants: "underwear", football: "soccer ball", jumper: "sweater" };
/** Close enough, for things that the word list has the wrong idea about or doesn't know. The first that it can draw wins. */
const NEAREST = {
  baby: ["teddy-bear", "smiley face"],
  boy: ["smiley face"],
  chips: ["potato"],
  crisps: ["potato"],
  dinosaur: ["dragon", "crocodile"],
  fox: ["dog", "cat"],
  girl: ["smiley face"],
  love: ["flower"],
  man: ["smiley face"],
  monster: ["dragon"],
  person: ["smiley face"],
  pirate: ["sailboat", "sword"],
  princess: ["crown"],
  pumpkin: ["watermelon", "apple"],
  robin: ["bird", "duck"],
  robot: ["computer"],
  turkey: ["bird", "duck"],
  witch: ["broom", "hat"],
  wizard: ["hat"],
  wolf: ["dog", "cat"],
  woman: ["smiley face"],
};
const SIZES = {
  0.5: ["tiny", "teeny", "teensy", "minuscule", "microscopic"],
  0.7: ["small", "little", "mini", "wee", "miniature"],
  1.4: ["big", "large", "tall"],
  1.9: ["huge", "giant", "enormous", "massive", "gigantic", "humongous", "ginormous"],
};
const NUMBERS = { one: 1, two: 2, couple: 2, pair: 2, three: 3, few: 3, four: 4, several: 4, five: 5, six: 6, dozen: 6 };
/** Any more than this is a crowd */
export const MOST = 6;
/** Not worth looking up on their own */
const FILLER = new Set(
  `a an the my your our his her their some any of for to please draw me us can could you i want would like need make
  give get have really very just this that it is with wearing holding super cute`.split(/\s+/),
);
/** As close as this and it's the same thing, more or less */
const SAME = 72;

export const labelOf = (thing) => LABELS[thing] ?? thing;
export function withArticle(thing) {
  const label = labelOf(thing);
  if (thing.startsWith("The ") || thing === "sun" || thing === "moon") return `the ${label}`;
  if (PLURALS.includes(thing)) return `some ${label}`;
  return `${/^[aeiou]/i.test(label) ? "an" : "a"} ${label}`;
}

const plain = (text) => text.toLowerCase().replace(/^the /, "").replace(/-/g, " ");
/** Everything the model can draw */
let drawable = [];
let names = new Map();
/** Other words, with the things that are nearest to them and how close they are out of 100 */
const meanings = new Map();

export const canDraw = (thing) => drawable.includes(thing);

export function knowThings(subjects) {
  // the first is a face, which is for the fella
  drawable = subjects.slice(1);
  const pairs = [];
  // the later ones win
  for (const thing of drawable) for (const other of THINGS[thing] ?? []) pairs.push([other, thing]);
  // "teddybear" works as well as "teddy bear"
  for (const thing of drawable) pairs.push([plain(thing).replaceAll(" ", ""), thing], [plain(thing), thing]);
  for (const thing of drawable) if (LABELS[thing]) pairs.push([plain(LABELS[thing]), thing]);
  for (const [name, thing] of Object.entries(BRITISH)) {
    if (drawable.includes(thing)) pairs.push([name, thing]);
  }
  names = new Map(pairs);
}

/** Takes what build-meanings.py wrote */
export function knowMeanings(text) {
  const [first, ...lines] = text.trim().split("\n");
  const things = first.split("|");
  for (const line of lines) {
    const [word, ...near] = line.split(" ");
    meanings.set(
      word,
      near.map((one) => one.split(":").map(Number)).map(([i, closeness]) => ({ thing: things[i], closeness })),
    );
  }
}

const singular = (word) => [word.replace(/ies$/, "y"), word.replace(/es$/, ""), word.replace(/s$/, "")];
const nameOf = (word) => names.get(word) ?? null;

/** The nearest thing to a word that it can draw */
function nearest(word) {
  const picked = Object.hasOwn(NEAREST, word) && NEAREST[word].find((thing) => drawable.includes(thing));
  if (picked) return { thing: picked, closeness: 50 };
  return (meanings.get(word) ?? [])
    .filter(({ thing }) => drawable.includes(thing))
    .reduce((best, one) => (best && best.closeness >= one.closeness ? best : one), null);
}

/** What a few words are asking for: `thing`, the `typed` words for it, and whether it `isPlural` or `isLoose` */
function find(words) {
  // the longest name wins, and then the last, so that a "wizard hat" is a hat
  for (let length = Math.min(words.length, 5); length > 0; length--) {
    for (let from = words.length - length; from >= 0; from--) {
      const start = words.slice(from, from + length - 1), last = words[from + length - 1];
      const typed = [...start, last].join(" ");
      if (nameOf(typed)) return { thing: nameOf(typed), typed };
      for (const one of singular(last)) {
        const thing = one !== last && nameOf([...start, one].join(" "));
        if (thing) return { thing, typed, isPlural: true };
      }
    }
  }
  const near = words
    .filter((word) => !FILLER.has(word))
    .flatMap((word) => {
      const best = nearest(word) ?? singular(word).map(nearest).find(Boolean);
      const isPlural = singular(word).some((one) => one !== word && one.length > 2 && nearest(one));
      return best ? [{ ...best, typed: word, isPlural, isLoose: best.closeness < SAME }] : [];
    });
  return near.findLast(({ isLoose }) => !isLoose) ?? near.at(-1) ?? null;
}

/**
 * What some typing asks for. `wishes` are the things to draw, one for each, and
 * `missed` is anything that it couldn't work out.
 */
export function understand(text) {
  const parts = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s,&+-]/gu, "")
    .split(/[,&+]|\b(?:and|with|plus|wearing|holding|eating|riding|on|in|under|next to)\b/);
  const wishes = [], missed = [];
  for (const part of parts) {
    let size = 1, count = null, isPair = false;
    const words = part.split(/[\s-]+/).filter((word) => {
      if (!word) return false;
      const sized = Object.keys(SIZES).find((key) => SIZES[key].includes(word));
      const number = Object.hasOwn(NUMBERS, word) ? NUMBERS[word] : /^\d+$/.test(word) ? Number(word) : null;
      if (sized) size = Number(sized);
      if (number !== null) count = number;
      if (word === "pair") isPair = true;
      return !sized && number === null;
    });
    const found = find(words);
    if (!found) {
      const lost = words.filter((word) => !FILLER.has(word)).join(" ");
      if (lost) missed.push(lost);
      continue;
    }
    const { thing, typed, isPlural = false, isLoose = false } = found;
    // a pair of scissors is only one
    const many = isPair && PLURALS.includes(thing) ? 1 : count ?? (isPlural && !PLURALS.includes(thing) ? 2 : 1);
    for (let n = 0; n < Math.min(many, MOST); n++) wishes.push({ word: thing, typed, size, isLoose });
  }
  return { wishes: wishes.slice(0, MOST), missed };
}

/** How many letters you'd need to change to get from one word to another */
function changes(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    row = next;
  }
  return row.at(-1);
}

/** A few things to try instead, starting with any that are spelt like it */
export function suggest(typed = "", count = 4, random = Math.random) {
  const word = typed.toLowerCase().trim();
  const allowed = word.length > 7 ? 3 : word.length > 3 ? 2 : 1;
  const alike = [...names]
    .map(([name, thing]) => ({ thing, off: changes(word, name) }))
    .filter(({ off }) => word && off <= allowed)
    .sort((a, b) => a.off - b.off)
    .map(({ thing }) => thing);
  const rest = drawable
    .map((thing) => ({ thing, at: random() }))
    .sort((a, b) => a.at - b.at)
    .map(({ thing }) => thing);
  return [...new Set([...alike.slice(0, 2), ...rest])].slice(0, count);
}
