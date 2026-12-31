export const Textures = {
  LOGO: "sofia-logo.svg",
  LOGO_FAST: "dog-run.svg",
  LIL_FELLA: "lil-fella.svg",
  LIL_FELLA_FAST: "fella-knocked.svg",
  LIL_FELLA_COLD: "fella-shiver.svg",
  LIL_FELLA_ROSY: "fella-rosy.svg",
  SLUSH: "slush.svg",
  GLOW: "glow.svg",
  PICNIC: "picnic.svg",
  SHOCKWAVE: "shockwave.svg",
  SHUFFLE: "shuffle.svg",
  TILT: "tilt.svg",
  HOME: "home.svg",
  BACK: "back.svg",
};

/** More poses for each character, with two drawings for animated ones */
export const FACES = {
  lilFella: {
    peek: ["fella-peek.svg"],
    blink: ["fella-blink.svg"],
    yawn: ["fella-yawn.svg"],
    asleep: ["fella-sleep-1.svg", "fella-sleep-2.svg"],
    startled: ["fella-startle.svg"],
    supersonic: ["fella-supersonic-1.svg", "fella-supersonic-2.svg"],
  },
  logo: {
    blink: ["dog-blink.svg"],
    pant: ["dog-pant.svg"],
    scratch: ["dog-scratch-1.svg", "dog-scratch-2.svg"],
    asleep: ["dog-sleep-1.svg", "dog-sleep-2.svg"],
    supersonic: ["dog-supersonic-1.svg", "dog-supersonic-2.svg"],
  },
};

/** A blank character, and then one more line of its face at a time */
export const EASEL = Array.from({ length: 6 }, (_, i) => `easel-${i + 1}.svg`);

export const FLAMES = Array.from(
  { length: 8 },
  (_, i) => `campfire-${i + 1}.svg`,
);
