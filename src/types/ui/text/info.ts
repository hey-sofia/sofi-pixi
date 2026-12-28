import { Assets, BitmapText } from "pixi.js";
import { Fonts } from "../fonts";

const FALLBACK_FONT = "sans-serif";

/** Loads the hint font, falling back to a system one if it's unavailable */
const loadFontFamily = async () => {
  try {
    const fontFace = await Assets.load<FontFace>(Fonts.EXCALIFONT);
    return fontFace?.family ?? FALLBACK_FONT;
  } catch (error) {
    console.warn("Couldn't load hint font, using fallback", error);
    return FALLBACK_FONT;
  }
};

export const infoText = async (text: string, visible: boolean = false) => {
  const fontFamily = await loadFontFamily();
  const t = new BitmapText({
    text,
    style: {
      fill: 0xffffff,
      fontSize: 20,
      fontFamily,
      align: "center",
    },
  });

  t.visible = visible;

  return t;
};
