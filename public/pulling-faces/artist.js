// Runs the models that finish faces and draw things. It's the same sums as model.py in
// tiny-fella, but for one drawing at a time.
import { END, MAX_STEPS } from "./format.js";

/** How the game uses it, which try.mjs in tiny-fella copies. A lower heat is safer, but more alike. */
export const FACE_TRIES = 8;
export const FACE_HEAT = 0.8;
export const WORD_HEAT = 0.65;

/** Longer than any sensible face, so it's lost its way */
const TOO_LONG = 110;

/** out = table × input + bias */
function multiply(out, { data, bias, rows, columns }, input) {
  for (let r = 0, at = 0; r < rows; r++) {
    let a = 0, b = 0, c = 0, d = 0;
    for (let i = 0; i < columns; i += 4, at += 4) {
      a += data[at] * input[i];
      b += data[at + 1] * input[i + 1];
      c += data[at + 2] * input[i + 2];
      d += data[at + 3] * input[i + 3];
    }
    out[r] = a + b + c + d + bias[r];
  }
}

function normalise(out, { data, bias }, input) {
  const size = input.length;
  let mean = 0, spread = 0;
  for (let i = 0; i < size; i++) mean += input[i];
  mean /= size;
  for (let i = 0; i < size; i++) spread += (input[i] - mean) ** 2;
  const scale = 1 / Math.sqrt(spread / size + 1e-5);
  for (let i = 0; i < size; i++) out[i] = (input[i] - mean) * scale * data[i] + bias[i];
}

/** x times the chance of a normal random number being below it */
function gelu(x) {
  const z = Math.abs(x) * Math.SQRT1_2;
  const t = 1 / (1 + 0.3275911 * z);
  const tail =
    t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-z * z);
  return x > 0 ? x * (1 - tail / 2) : (x * tail) / 2;
}

/** How likely one of the answers was, as a logarithm */
function chance(scores, picked) {
  const most = Math.max(...scores);
  let total = 0;
  for (const score of scores) total += Math.exp(score - most);
  return scores[picked] - most - Math.log(total);
}

export class Artist {
  /** Takes what export.py wrote */
  constructor(buffer) {
    const length = new DataView(buffer).getUint32(0, true);
    const { name, finished, size, layers, heads, tensors, subjects = [] } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)));
    const parts = {};
    let at = 4 + length;
    const floats = (count) => {
      const some = new Float32Array(buffer, at, count);
      at += count * 4;
      return some;
    };
    for (const [name, [rows, columns]] of tensors) {
      const dot = name.lastIndexOf(".");
      const part = (parts[name.slice(0, dot)] ??= {});
      if (columns === undefined) {
        const values = floats(rows);
        if (name.endsWith(".bias")) part.bias = values;
        else if (dot < 0) parts[name] = values;
        else part.data = values;
        continue;
      }
      const scales = floats(rows);
      const whole = new Int8Array(buffer, at, rows * columns);
      at += Math.ceil((rows * columns) / 4) * 4;
      Object.assign(part, { data: Float32Array.from(whole, (n, i) => n * scales[Math.floor(i / columns)]), rows, columns });
    }
    /** Which run in tiny-fella it's from, and the date that finished */
    this.name = name;
    this.finished = finished;
    this.size = size;
    /** Everything it can draw, starting with a face, if it knows more than that */
    this.subjects = subjects;
    this.subject = 0;
    this.heads = heads;
    this.parts = parts;
    this.blocks = Array.from({ length: layers }, (_, i) => ({
      norm1: parts[`blocks.${i}.norm1`],
      norm2: parts[`blocks.${i}.norm2`],
      qkv: parts[`blocks.${i}.qkv`],
      out: parts[`blocks.${i}.out`],
      up: parts[`blocks.${i}.mlp.0`],
      down: parts[`blocks.${i}.mlp.2`],
      // what it remembers of each step so far
      keys: new Float32Array(MAX_STEPS * size),
      values: new Float32Array(MAX_STEPS * size),
    }));
    this.a = new Float32Array(size);
    this.b = new Float32Array(size);
    this.trio = new Float32Array(3 * size);
    this.wide = new Float32Array(4 * size);
    this.scores = new Float32Array(MAX_STEPS);
  }

  /** Takes in step t, or the start if there's no step before it, and returns what it makes of things */
  think(t, before) {
    const { size, heads, parts, a, b, trio, wide, scores } = this;
    const h = new Float32Array(size);
    for (let i = 0; i < size; i++) h[i] = parts.place.data[t * size + i];
    if (parts.subject) {
      for (let i = 0; i < size; i++) h[i] += parts.subject.data[this.subject * size + i];
    }
    if (before) this.add(h, before);
    else for (let i = 0; i < size; i++) h[i] += parts.start[i];

    const each = size / heads;
    for (const { norm1, norm2, qkv, out, up, down, keys, values } of this.blocks) {
      normalise(a, norm1, h);
      multiply(trio, qkv, a);
      keys.set(trio.subarray(size, 2 * size), t * size);
      values.set(trio.subarray(2 * size), t * size);
      b.fill(0);
      for (let from = 0; from < size; from += each) {
        let most = -Infinity;
        for (let s = 0; s <= t; s++) {
          let score = 0;
          for (let i = from; i < from + each; i++) score += trio[i] * keys[s * size + i];
          scores[s] = score / Math.sqrt(each);
          most = Math.max(most, scores[s]);
        }
        let total = 0;
        for (let s = 0; s <= t; s++) total += scores[s] = Math.exp(scores[s] - most);
        for (let s = 0; s <= t; s++) {
          const share = scores[s] / total;
          for (let i = from; i < from + each; i++) b[i] += share * values[s * size + i];
        }
      }
      multiply(a, out, b);
      for (let i = 0; i < size; i++) h[i] += a[i];
      normalise(a, norm2, h);
      multiply(wide, up, a);
      for (let i = 0; i < wide.length; i++) wide[i] = gelu(wide[i]);
      multiply(a, down, wide);
      for (let i = 0; i < size; i++) h[i] += a[i];
    }
    const done = new Float32Array(size);
    normalise(done, parts.norm, h);
    return done;
  }

  /** Adds what's known about a step, or part of one, to h */
  add(h, [kind, x, y]) {
    const { size, parts } = this;
    for (const [table, row] of [[parts.kind, kind], [parts.x, x], [parts.y, y]]) {
      if (row === undefined) continue;
      for (let i = 0; i < size; i++) h[i] += table.data[row * size + i];
    }
  }

  /** How likely it thinks each answer is, before they're made to add up to 1 */
  weigh(table, h) {
    const out = new Float32Array(table.rows);
    multiply(out, table, h);
    return out;
  }

  /**
   * Finishes a drawing in one way after another, as lists of new steps, until
   * it isn't asked for more. They're null if it got lost.
   * `likely` on each list is how likely the drawing was, as a logarithm.
   */
  *finishes(given, heat, random = Math.random, subject = 0) {
    this.subject = subject;
    let likely = 0;
    const pick = (scores) => {
      const most = Math.max(...scores);
      const odds = Array.from(scores, (score) => Math.exp((score - most) / heat));
      let left = random() * odds.reduce((sum, n) => sum + n, 0);
      const picked = Math.max(odds.findIndex((n) => (left -= n) < 0), 0);
      likely += chance(scores, picked);
      return picked;
    };
    let first;
    for (let t = 0; t <= given.length; t++) first = this.think(t, given[t - 1]);
    while (true) {
      const steps = [];
      likely = 0;
      let h = first.slice();
      while (true) {
        const kinds = this.weigh(this.parts.to_kind, h);
        // it has to start a new line, as plenty of real faces stop before the nose
        if (steps.length === 0) kinds[0] = kinds[END] = -Infinity;
        const kind = pick(kinds);
        if (kind === END) break;
        this.add(h, [kind]);
        const x = pick(this.weigh(this.parts.to_x, h));
        for (let i = 0; i < this.size; i++) h[i] += this.parts.x.data[x * this.size + i];
        steps.push([kind, x, pick(this.weigh(this.parts.to_y, h))]);
        const t = given.length + steps.length;
        if (steps.length === TOO_LONG || t === MAX_STEPS) break;
        h = this.think(t, steps.at(-1));
      }
      yield steps.length === TOO_LONG || given.length + steps.length === MAX_STEPS ? null : Object.assign(steps, { likely });
    }
  }

  /** How likely it was to draw something, as a logarithm, if it didn't know what it was meant to be */
  guess(steps) {
    this.subject = this.subjects.length;
    let total = 0;
    for (let t = 0; t <= steps.length; t++) {
      const h = this.think(t, steps[t - 1]);
      const kinds = this.weigh(this.parts.to_kind, h);
      if (t === 0) kinds[0] = kinds[END] = -Infinity;
      const [kind, x, y] = steps[t] ?? [END];
      total += chance(kinds, kind);
      if (kind === END) break;
      this.add(h, [kind]);
      total += chance(this.weigh(this.parts.to_x, h), x);
      for (let i = 0; i < this.size; i++) h[i] += this.parts.x.data[x * this.size + i];
      total += chance(this.weigh(this.parts.to_y, h), y);
    }
    return total;
  }
}
