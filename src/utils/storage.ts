/*
 * Saves things in this browser only. Storage can be full or turned off, and
 * the game should carry on without it.
 */

const PREFIX = "sofi-pixi:";

export function load(name: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + name) ?? "null");
  } catch {
    return null;
  }
}

export function save(name: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value));
  } catch {
    // it'll just be forgotten
  }
}

export function forget(name: string) {
  try {
    localStorage.removeItem(PREFIX + name);
  } catch {
    // there's nothing saved
  }
}
