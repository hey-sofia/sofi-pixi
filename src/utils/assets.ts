import { Assets, Texture } from "pixi.js";
import { EASEL, FACES, FLAMES, Textures } from "../types/sprites/textures";
import type { CharacterTextures } from "../view/bodySprites";

export const initAssets = async () => {
  await Assets.init({
    basePath: "assets/",
    manifest: "/assets/manifest.json",
  });
};

const load = (name: string) => Assets.load<Texture>(name);

async function loadFaces(faces: Record<string, string[]>) {
  const loaded = Object.entries(faces).map(
    async ([face, names]) =>
      [face, await Promise.all(names.map(load))] as const,
  );
  return Object.fromEntries(await Promise.all(loaded));
}

export const loadTextures = async (): Promise<CharacterTextures> => {
  const [
    logo,
    logoFast,
    lilFella,
    lilFellaFast,
    cold,
    rosy,
    dogFaces,
    fellaFaces,
  ] = await Promise.all([
    Assets.load<Texture>(Textures.LOGO),
    Assets.load<Texture>(Textures.LOGO_FAST),
    Assets.load<Texture>(Textures.LIL_FELLA),
    Assets.load<Texture>(Textures.LIL_FELLA_FAST),
    Assets.load<Texture>(Textures.LIL_FELLA_COLD),
    Assets.load<Texture>(Textures.LIL_FELLA_ROSY),
    loadFaces(FACES.logo),
    loadFaces(FACES.lilFella),
  ]);
  return {
    logo: { idle: logo, fast: logoFast, faces: dogFaces },
    lilFella: {
      idle: lilFella,
      fast: lilFellaFast,
      faces: fellaFaces,
      cold,
      rosy,
    },
  };
};

/** Everything in the world other than the characters */
export async function loadSceneTextures() {
  const [slush, glow, picnic, shockwave, shuffle, tilt, home, back] =
    await Promise.all([
      load(Textures.SLUSH),
      load(Textures.GLOW),
      load(Textures.PICNIC),
      load(Textures.SHOCKWAVE),
      load(Textures.SHUFFLE),
      load(Textures.TILT),
      load(Textures.HOME),
      load(Textures.BACK),
    ]);
  const [flames, easel] = await Promise.all([
    Promise.all(FLAMES.map(load)),
    Promise.all(EASEL.map(load)),
  ]);
  return {
    slush,
    glow,
    picnic,
    shockwave,
    shuffle,
    tilt,
    home,
    back,
    flames,
    easel,
  };
}
export type SceneTextures = Awaited<ReturnType<typeof loadSceneTextures>>;
