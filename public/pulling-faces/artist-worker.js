// Runs the models out of the way, so that they never hold up the drawing.
//
// To finish a face, ask with {id, given, model}. It answers with {id, steps} for
// each try, then {id, isDone, took}.
//
// To draw a thing, ask with {id, word}. It answers with {id, word, drawings}
// twice, best first: one to be getting on with, and then some spares. The last
// has isDone. Sending {hopes}, a list of words that might be next, gives it a
// head start.
import { Artist } from "./artist.js";

const TRIES = 8;
/** How adventurous it is. Lower is safer, but more alike. */
const HEAT = 0.8;
const WORD_TRIES = 6;
const WORD_HEAT = 0.65;
/** How many to choose from before getting started */
const ENOUGH = 3;
/** How many spares are worth showing */
const SPARES = 2;

const models = {};
/** Only gets the ones that are used */
const load = (name) =>
  (models[name] ??= fetch(`${name}.model`)
    .then(async (response) => {
      if (!response.ok) throw new Error("The model didn't load");
      return new Artist(await response.arrayBuffer());
    })
    // the game copies doodles instead
    .catch(() => null));

const latest = { face: 0, word: 0 };
/** Lets newer questions in */
const breathe = () => new Promise((resolve) => setTimeout(resolve));

async function finishFace({ id, given, model }) {
  const artist = await load(model);
  if (!artist) return postMessage({ id, isDone: true });
  if (latest.face !== id) return;
  const began = performance.now();
  const finishes = artist.finishes(given, HEAT);
  for (let n = 0; n < TRIES; n++) {
    postMessage({ id, steps: finishes.next().value });
    await breathe();
    if (latest.face !== id) return;
  }
  postMessage({ id, isDone: true, took: Math.round(performance.now() - began) });
}

/** Drawings of each word that haven't been used yet, and how many tries they took */
const stash = new Map();
const stashOf = (word) => {
  if (!stash.has(word)) stash.set(word, { drawings: [], tries: 0 });
  return stash.get(word);
};

function tryDrawing(artist, word) {
  const kept = stashOf(word);
  kept.tries++;
  const steps = artist.finishes([], WORD_HEAT, Math.random, artist.subjects.indexOf(word)).next().value;
  if (!steps) return;
  kept.drawings.push({
    steps,
    // it's more like the word than like just anything, which rules out any it gave up on
    clear: steps.likely - artist.guess(steps),
    // there's nothing odd about it, which rules out scribbles
    usual: steps.likely / (steps.length + 1),
  });
}

/** Takes the best few, which are good in both ways */
function takeBest(word, count) {
  const { drawings } = stashOf(word);
  const places = ["clear", "usual"].map((score) => [...drawings].sort((a, b) => b[score] - a[score]));
  const place = (one) => places.reduce((sum, order) => sum + order.indexOf(one), 0);
  drawings.sort((a, b) => place(a) - place(b));
  return drawings.splice(0, count).map(({ steps }) => [...steps]);
}

async function drawThing({ id, word }) {
  const artist = await load("doodles");
  if (!(artist?.subjects.indexOf(word) > 0)) return postMessage({ id, word, drawings: [], isDone: true });
  const kept = stashOf(word);
  // some may have gone already, if there's more than one of them
  kept.tries = kept.drawings.length;
  for (const [tries, count] of [[ENOUGH, 1], [WORD_TRIES, SPARES]]) {
    while (kept.tries < tries) {
      if (latest.word !== id) return;
      tryDrawing(artist, word);
      await breathe();
    }
    postMessage({ id, word, drawings: takeBest(word, count), isDone: tries === WORD_TRIES });
  }
  // any that are left weren't good enough
  stash.delete(word);
}

let hopes = [];
/** How many real questions are waiting, which come first */
let waiting = 0;

/** Gets ahead with one drawing, and then checks whether there's anything better to do */
async function hope() {
  const artist = await load("doodles");
  if (!artist || waiting > 0) return;
  // a few of each, and then more of the likeliest
  const word =
    hopes.find((one) => stashOf(one).tries < ENOUGH) ?? hopes.slice(0, 1).find((one) => stashOf(one).tries < WORD_TRIES);
  if (!word) return;
  tryDrawing(artist, word);
  await breathe();
  queue = queue.then(hope);
}

// one at a time, as a model can only think about one drawing at once
let queue = load("doodles").then((artist) => {
  if (artist) postMessage({ isReady: true, subjects: artist.subjects });
});
onmessage = ({ data }) => {
  if (data.hopes) hopes = data.hopes;
  else {
    latest[data.word ? "word" : "face"] = data.id;
    waiting++;
    queue = queue.then(() => (data.word ? drawThing(data) : finishFace(data))).finally(() => waiting--);
  }
  queue = queue.then(hope);
};
