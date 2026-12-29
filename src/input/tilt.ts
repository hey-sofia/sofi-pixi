import type { Vec } from "../sim/world";

type Vec3 = Vec & { z: number };
/** How a device is turned, in degrees, as `deviceorientation` reports it */
export type Turn = { beta: number; gamma: number };

/** Tips smaller than this are only a hand wobbling. Both are sines. */
const WOBBLE = 0.05;
/** How far to tip it for the steepest slope, which is about 27 degrees */
const STEEPEST = 0.45;
/** How long a device has to say how it's turned */
const PATIENCE = 1500;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Which way is down: x to the device's right, y to its top, z out of it */
export function downFrom({ beta, gamma }: Turn): Vec3 {
  const b = radians(beta);
  const g = radians(gamma);
  return {
    x: Math.cos(b) * Math.sin(g),
    y: -Math.sin(b),
    z: -Math.cos(b) * Math.cos(g),
  };
}

/**
 * The slope on screen, up to 1 long, compared with when it was `level`. Nobody
 * holds their phone flat, so level is however they were holding it.
 * @param screenAngle How far the page has turned on the device, in degrees
 */
export function slopeBetween(
  level: Vec3,
  down: Vec3,
  screenAngle: number,
): Vec {
  // turn both so that level is straight into the screen, i.e. 0, 0, -1
  const axis = { x: -level.y, y: level.x };
  const along = axis.x * down.x + axis.y * down.y;
  // level can only be face down by mistake
  const bend = along / Math.max(1 - level.z, 0.01);
  const x = -down.x * level.z + axis.y * down.z + axis.x * bend;
  const y = -down.y * level.z - axis.x * down.z + axis.y * bend;

  const tip = Math.hypot(x, y);
  if (tip <= WOBBLE) return { x: 0, y: 0 };
  const steepness = Math.min((tip - WOBBLE) / (STEEPEST - WOBBLE), 1) / tip;
  // y goes down the screen, rather than up the device
  const right = x * steepness;
  const below = -y * steepness;
  const cos = Math.cos(radians(screenAngle));
  const sin = Math.sin(radians(screenAngle));
  return { x: right * cos + below * sin, y: below * cos - right * sin };
}

/** Not every browser has this */
type Asking = { requestPermission?: () => Promise<PermissionState> };
const asking = () => DeviceOrientationEvent as unknown as Asking;

export type TiltResult = "on" | "needsTap" | "denied" | "missing";

/** Feels which way a phone or tablet is being tipped */
export class Tilt {
  isOn = false;
  private down: Vec3 | null = null;
  private level: Vec3 | null = null;

  /** Browsers only have these events on secure pages */
  static get isSupported() {
    return isSecureContext && "DeviceOrientationEvent" in window;
  }

  /** Browsers that ask the player first may only do so after a tap */
  async start(): Promise<TiltResult> {
    try {
      const answer = await asking().requestPermission?.();
      if (answer && answer !== "granted") return "denied";
    } catch {
      return "needsTap";
    }
    this.stop();
    addEventListener("deviceorientation", this.feel);
    // it's held differently after being turned round, or put down for a bit
    screen.orientation?.addEventListener("change", this.relevel);
    document.addEventListener("visibilitychange", this.relevel);

    const since = performance.now();
    while (!this.down && performance.now() - since < PATIENCE) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (!this.down) {
      this.stop();
      return "missing";
    }
    this.isOn = true;
    return "on";
  }

  stop() {
    this.isOn = false;
    this.down = this.level = null;
    removeEventListener("deviceorientation", this.feel);
    screen.orientation?.removeEventListener("change", this.relevel);
    document.removeEventListener("visibilitychange", this.relevel);
  }

  /** Makes however it's being held now count as level */
  readonly relevel = () => {
    this.down = this.level = null;
  };

  /** Null when it's off */
  slope(): Vec | null {
    if (!this.isOn) return null;
    if (!this.level || !this.down) return { x: 0, y: 0 };
    const angle = screen.orientation?.angle ?? Number(window.orientation ?? 0);
    return slopeBetween(this.level, this.down, angle);
  }

  private readonly feel = ({ beta, gamma }: DeviceOrientationEvent) => {
    // computers without a sensor send a single event with nothing in it
    if (beta === null || gamma === null) return;
    this.down = downFrom({ beta, gamma });
    this.level ??= this.down;
  };
}
