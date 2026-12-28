import { Assets, Texture } from "pixi.js";
import { Textures } from "../types/sprites/textures";
import type { CharacterTextures } from "../view/bodySprites";

export const initAssets = async () => {
  await Assets.init({
    basePath: "assets/",
    manifest: "/assets/manifest.json",
  });
};

export const loadTextures = async (): Promise<CharacterTextures> => {
  const [logo, logoFast, lilFella, lilFellaFast, cold, rosy] =
    await Promise.all([
      Assets.load<Texture>(Textures.LOGO),
      Assets.load<Texture>(Textures.LOGO_FAST),
      Assets.load<Texture>(Textures.LIL_FELLA),
      Assets.load<Texture>(Textures.LIL_FELLA_FAST),
      Assets.load<Texture>(Textures.LIL_FELLA_COLD),
      Assets.load<Texture>(Textures.LIL_FELLA_ROSY),
    ]);
  return {
    logo: { idle: logo, fast: logoFast },
    lilFella: { idle: lilFella, fast: lilFellaFast, cold, rosy },
  };
};
