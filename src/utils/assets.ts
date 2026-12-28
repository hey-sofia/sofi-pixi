import { Assets, Texture } from "pixi.js";
import { FLAMES, Textures } from "../types/sprites/textures";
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

const load = (name: string) => Assets.load<Texture>(name);

/** Everything in the world other than the characters */
export async function loadSceneTextures() {
  const [slush, glow, picnic, shockwave, shuffle, home, back] =
    await Promise.all([
      load(Textures.SLUSH),
      load(Textures.GLOW),
      load(Textures.PICNIC),
      load(Textures.SHOCKWAVE),
      load(Textures.SHUFFLE),
      load(Textures.HOME),
      load(Textures.BACK),
    ]);
  const flames = await Promise.all(FLAMES.map(load));
  return { slush, glow, picnic, shockwave, shuffle, home, back, flames };
}
export type SceneTextures = Awaited<ReturnType<typeof loadSceneTextures>>;
