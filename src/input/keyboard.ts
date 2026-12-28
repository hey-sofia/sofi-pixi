import type { Vec } from "../sim/world";

/** Physical keys, so that WASD keeps its shape on other keyboard layouts */
const MOVES: Record<string, Vec> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyW: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

/** Whether a focused control needs this key for itself */
function belongsToControl({ target, key }: KeyboardEvent) {
  if (!(target instanceof Element)) return false;
  if (key === " " || key === "Enter") {
    return target.closest("button, input, a, summary") !== null;
  }
  return key.startsWith("Arrow") && target.closest("input") !== null;
}

/**
 * Runs a shortcut when its key is pressed.
 * @param shortcuts Actions by the key that triggers them, in lower case
 * @returns a function giving the direction currently held, with a length of 1,
 * or `null` if there isn't one
 */
export function addKeyboard(shortcuts: Record<string, () => void>) {
  const held = new Set<string>();

  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || belongsToControl(e)) return;
    if (e.code in MOVES) {
      held.add(e.code);
      e.preventDefault();
      return;
    }
    const shortcut = shortcuts[e.key.toLowerCase()];
    if (!shortcut) return;
    e.preventDefault();
    if (!e.repeat) shortcut();
  });
  addEventListener("keyup", ({ code }) => held.delete(code));
  // keys let go of while in another window are never reported
  addEventListener("blur", () => held.clear());

  return (): Vec | null => {
    let x = 0;
    let y = 0;
    for (const code of held) {
      x += MOVES[code].x;
      y += MOVES[code].y;
    }
    const length = Math.hypot(x, y);
    return length === 0 ? null : { x: x / length, y: y / length };
  };
}
