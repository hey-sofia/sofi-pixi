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
  heroSprite: Container;
  heroId: string;
  /** Where the hero heads until the pointer first moves, on screen */
  start: Vec;
  toWorld: (onScreen: Vec) => Vec;
  send: (command: Command) => void;
  onAttachmentChange: (attachment: Attachment) => void;
};

/**
 * Makes a hero follow the mouse, finger or pen, until it's right-clicked.
 * @returns a function to call when the screen's scale changes
 */
export function addHeroControls(options: Options) {
  const { stage, heroSprite, heroId, toWorld, send, onAttachmentChange } =
    options;
  let attachment: Attachment = "attached";
  let pointer = options.start;

  const follow = () => {
    if (attachment === "free") return;
    send({ type: "follow", id: heroId, target: toWorld(pointer) });
  };

  stage.on("pointermove", ({ global }) => {
    pointer = { x: global.x, y: global.y };
    follow();
  });

  // TODO: Look into how this should be handled on mobile
  if (isMobile.phone) return follow;

  heroSprite.on("rightdown", () => {
    attachment = AFTER_RIGHT_CLICK[attachment];
    if (attachment === "free") send({ type: "release", id: heroId });
    else follow();
    onAttachmentChange(attachment);
  });
  return follow;
}
