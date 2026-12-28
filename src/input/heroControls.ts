import { Container, isMobile } from "pixi.js";
import type { Command, Vec } from "../sim/world";

/** Whether the hero is attached to the pointer. It takes two clicks to free. */
export type Attachment = "attached" | "releasing" | "free";

const AFTER_RIGHT_CLICK: Record<Attachment, Attachment> = {
  attached: "releasing",
  releasing: "free",
  free: "attached",
};

type Options = {
  stage: Container;
  screen: { readonly width: number; readonly height: number };
  heroSprite: Container;
  heroId: string;
  /** Where the hero is on screen */
  heroPosition: () => Vec;
  toWorld: (onScreen: Vec) => Vec;
  send: (command: Command) => void;
  onAttachmentChange: (attachment: Attachment) => void;
  /** Whether a point on screen is somewhere on the open picnic */
  onPicnic: (onScreen: Vec) => boolean;
  /** Whether right-clicking frees the hero at the moment */
  canFree: () => boolean;
};

/** Makes a hero follow the mouse, finger, pen or keyboard, until it's freed */
export function addHeroControls(options: Options) {
  const { stage, heroSprite, heroId, heroPosition, toWorld, send } = options;
  let attachment: Attachment = "attached";
  /** Whether the player is still there, rather than having left the hero */
  let steering = false;
  /**
   * How a finger was last put down. One that presses something on the picnic
   * means exactly that, but one that's dragging the hero gets in the way.
   */
  let touch: "none" | "pressing" | "dragging" = "none";
  /** Where the hero is heading, on screen */
  let pointer = heroPosition();

  const follow = () => {
    if (attachment === "free") return;
    send({ type: "follow", id: heroId, target: toWorld(pointer) });
  };

  const attach = (next: Attachment) => {
    attachment = next;
    if (next === "free") send({ type: "release", id: heroId });
    else follow();
    options.onAttachmentChange(next);
  };

  stage.on("pointermove", ({ global }) => {
    pointer = { x: global.x, y: global.y };
    steering = true;
    follow();
  });
  // a finger can go straight to somewhere, without having to drag there
  stage.on("pointerdown", ({ global, pointerType }) => {
    pointer = { x: global.x, y: global.y };
    if (pointerType === "mouse") touch = "none";
    else touch = options.onPicnic(pointer) ? "pressing" : "dragging";
    steering = true;
    follow();
  });
  const letUp = ({ pointerType }: PointerEvent) => {
    if (pointerType !== "mouse") steering = false;
  };
  addEventListener("pointerup", letUp);
  addEventListener("pointercancel", letUp);
  // the mouse has gone somewhere else, but the hero stays by the edge
  document.documentElement.addEventListener("pointerleave", () => {
    steering = false;
  });
  addEventListener("blur", () => {
    steering = false;
  });

  // not on a tap, as that would undo letting go by holding a finger down
  heroSprite.on("pointerdown", ({ button }) => {
    if (button === 0 && attachment === "free") attach("attached");
  });

  // phones can't right-click, so they free the hero at the picnic instead
  if (!isMobile.phone) {
    heroSprite.on("rightdown", () => {
      if (options.canFree()) attach(AFTER_RIGHT_CLICK[attachment]);
    });
  }

  return {
    /** Whether the hero is being moved, and hasn't just been left somewhere */
    isSteering: () => steering && attachment !== "free",
    isTouch: () => touch !== "none",
    isDragging: () => touch === "dragging",
    isFree: () => attachment === "free",
    /** Call when the screen's scale changes */
    refollow: follow,
    attach: () => attach("attached"),
    free: () => attach("free"),
    toggle: () => attach(attachment === "free" ? "attached" : "free"),
    /** Moves the hero by a distance on screen, taking hold of it if needed */
    nudge(dx: number, dy: number) {
      if (attachment === "free") {
        pointer = heroPosition();
        attach("attached");
      }
      steering = true;
      const { width, height } = options.screen;
      pointer = {
        x: Math.min(Math.max(pointer.x + dx, 0), width),
        y: Math.min(Math.max(pointer.y + dy, 0), height),
      };
      follow();
    },
  };
}
