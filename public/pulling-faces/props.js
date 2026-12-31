// Things that the pen adds beside a fella as a surprise, to suit how they look.
// The names are what the model knows them as. These are the ones it draws well.

const MOODS = {
  happy: ["hot air balloon", "birthday cake", "ice cream", "sun", "rainbow", "flower", "lollipop", "butterfly", "guitar"],
  sad: ["umbrella", "cloud", "lightning", "coffee cup", "bandage", "cactus", "ice cream", "envelope"],
  // could go either way
  flat: ["coffee cup", "book", "clock", "house plant", "envelope", "snail", "pillow", "sock"],
  surprised: ["lightning", "flying saucer", "light bulb", "candle", "alarm clock", "hedgehog", "hot air balloon"],
};

/** Some go with a kind of body */
const BODIES = {
  apple: ["snail", "pear", "leaf"],
  balloon: ["birthday cake", "cloud"],
  bush: ["flower", "butterfly", "snail"],
  circle: ["donut", "cookie"],
  cloud: ["sun", "rainbow", "umbrella", "lightning"],
  diamond: ["crown", "key"],
  drop: ["umbrella", "cloud"],
  gem: ["crown", "key"],
  ghost: ["moon", "candle", "house"],
  gumdrop: ["lollipop", "ice cream"],
  heart: ["envelope", "flower"],
  "light bulb": ["lightning", "book"],
  pear: ["apple", "leaf", "banana"],
  pillow: ["moon", "alarm clock"],
  potato: ["carrot", "hamburger"],
  skull: ["candle", "sailboat"],
  square: ["envelope", "book"],
  star: ["moon", "flying saucer"],
  strawberry: ["ice cream", "birthday cake"],
  "t-shirt": ["sock", "t-shirt"],
  toast: ["coffee cup", "strawberry"],
  tooth: ["apple", "lollipop"],
  triangle: ["pizza", "mountain"],
};

/** And some go with what they're wearing */
const OUTFITS = {
  "party hat": ["birthday cake", "hot air balloon"],
  "chef's hat": ["pizza", "mushroom", "hamburger", "fork"],
  "wizard's hat": ["star", "candle", "book"],
  "cowboy hat": ["cactus", "guitar", "campfire"],
  "viking helmet": ["sailboat", "mountain"],
  beanie: ["snowflake", "snowman"],
  "propeller cap": ["airplane", "cloud"],
  mohawk: ["guitar", "lightning"],
  halo: ["cloud", "candle"],
  sprout: ["house plant", "sun"],
  flower: ["butterfly", "sun"],
  "top hat": ["umbrella", "teapot"],
  crown: ["diamond", "house"],
  sunglasses: ["palm tree", "sun", "ice cream", "popsicle"],
  eyepatch: ["sailboat", "palm tree"],
  headphones: ["guitar", "saxophone"],
  earmuffs: ["snowflake", "snowman"],
  scarf: ["snowflake", "snowman"],
  "bow tie": ["saxophone", "teapot"],
  tie: ["envelope", "coffee cup"],
  plaster: ["bandage", "cactus"],
  "cat whiskers": ["fish"],
  cat: ["fish", "sock"],
  dog: ["sock", "hot dog"],
  bear: ["fish", "campfire"],
  rabbit: ["carrot"],
  monkey: ["banana"],
  owl: ["moon", "book"],
  crab: ["sailboat", "umbrella"],
  octopus: ["sailboat", "sock"],
  hedgehog: ["leaf", "mushroom"],
  frog: ["leaf", "umbrella"],
  mouse: ["candle", "apple"],
  penguin: ["snowflake", "fish"],
  pig: ["apple", "umbrella"],
  spider: ["moon", "candle"],
  fish: ["sailboat", "umbrella"],
};

export const [RED, ORANGE, YELLOW, GREEN, BLUE, PURPLE, PINK] = ["#f08a80", "#f6b26a", "#f4dc78", "#9ed39a", "#a3cdf2", "#c5b3f0", "#f5b5d3"];
export const [BROWN, TAN, CREAM, WHITE, GREY] = ["#c08e66", "#e3bd8b", "#faeccb", "#f8f8fb", "#cfd4e0"];
export const RAINBOW = [RED, ORANGE, YELLOW, GREEN, BLUE];
/**
 * What colour things are. Some are one colour above another, with roughly how
 * far down it changes. Anything that isn't here is the same colour as the fella.
 */
export const COLOURS = {
  airplane: [WHITE],
  "alarm clock": [RED],
  apple: [RED],
  banana: [YELLOW],
  bandage: [TAN],
  "birthday cake": [PINK],
  book: [BLUE],
  butterfly: [PURPLE],
  cactus: [GREEN],
  campfire: [ORANGE, BROWN, 0.7],
  candle: [YELLOW, CREAM, 0.25],
  carrot: [GREEN, ORANGE, 0.25],
  clock: [WHITE],
  cloud: [WHITE],
  "coffee cup": [WHITE],
  cookie: [TAN],
  crown: [YELLOW],
  diamond: [BLUE],
  donut: [PINK],
  envelope: [WHITE],
  fish: [ORANGE],
  flower: [PINK, GREEN, 0.6],
  "flying saucer": [GREY],
  fork: [GREY],
  guitar: [TAN],
  hamburger: [TAN],
  hedgehog: [BROWN],
  "hot air balloon": [RED, TAN, 0.72],
  "hot dog": [TAN],
  house: [RED, CREAM, 0.4],
  "house plant": [GREEN, ORANGE, 0.6],
  "ice cream": [PINK, TAN, 0.45],
  key: [YELLOW],
  leaf: [GREEN],
  "light bulb": [YELLOW, GREY, 0.75],
  lightning: [YELLOW],
  lollipop: [PINK],
  moon: [YELLOW],
  mountain: [GREY],
  mushroom: [RED, CREAM, 0.45],
  "palm tree": [GREEN, BROWN, 0.4],
  pear: [GREEN],
  pillow: [WHITE],
  pizza: [YELLOW],
  popsicle: [ORANGE, TAN, 0.72],
  sailboat: [WHITE, BROWN, 0.6],
  saxophone: [YELLOW],
  snail: [TAN],
  snowflake: [WHITE],
  snowman: [WHITE],
  sock: [RED],
  star: [YELLOW],
  strawberry: [GREEN, RED, 0.2],
  sun: [YELLOW],
  "t-shirt": [BLUE],
  teapot: [BLUE],
  umbrella: [PURPLE],
};

/** How much each reason counts */
const WEIGHTS = { mood: 1, body: 2, outfit: 4 };

/**
 * What might suit a fella, best first. `mood` is from moodOf(), `body` is the
 * kind they are, and `wearing` is the names of what they've got on. Anything
 * that `canDraw` says no to is left out, and `recent` ones are too.
 */
export function propsFor({ mood, body, wearing = [], recent = [] }, canDraw, random = Math.random) {
  const weights = new Map();
  const add = (words, weight) => {
    for (const word of words ?? []) weights.set(word, (weights.get(word) ?? 0) + weight);
  };
  add(MOODS[mood] ?? MOODS.flat, WEIGHTS.mood);
  add(BODIES[body], WEIGHTS.body);
  for (const name of wearing) add(OUTFITS[name], WEIGHTS.outfit);
  return (
    [...weights]
      .filter(([word]) => canDraw(word) && !recent.includes(word))
      // likelier ones tend to come first, but not always
      .map(([word, weight]) => ({ word, at: random() ** (1 / weight ** 2) }))
      .sort((a, b) => b.at - a.at)
      .map(({ word }) => word)
  );
}

/** Every word that's in here, for checking */
export const PROPS = [...new Set([MOODS, BODIES, OUTFITS].flatMap((lists) => Object.values(lists).flat()))];
export const WORN = Object.keys(OUTFITS);
