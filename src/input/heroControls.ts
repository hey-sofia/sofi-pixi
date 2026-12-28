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
  /** Whether right-clicking frees the hero at the moment */
  canFree: () => boolean;
};

/** Makes a hero follow the mouse, finger, pen or keyboard, until it's freed */
export function addHeroControls(options: Options) {
  const { stage, heroSprite, heroId, heroPosition, toWorld, send } = options;
  let attachment: Attachment = "attached";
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
    follow();
  });

  // phones can't right-click, so they free the hero from the menu instead
  if (!isMobile.phone) {
    heroSprite.on("rightdown", () => {
      if (options.canFree()) attach(AFTER_RIGHT_CLICK[attachment]);
    });
  }

  return {
    /** Call when the screen's scale changes */
    refollow: follow,
    attach: () => attach("attached"),
    toggle: () => attach(attachment === "free" ? "attached" : "free"),
    /** Moves the hero by a distance on screen, taking hold of it if needed */
    nudge(dx: number, dy: number) {
      if (attachment === "free") {
        pointer = heroPosition();
        attach("attached");
      }
      const { width, height } = options.screen;
      pointer = {
        x: Math.min(Math.max(pointer.x + dx, 0), width),
        y: Math.min(Math.max(pointer.y + dy, 0), height),
      };
      follow();
    },
  };
}
