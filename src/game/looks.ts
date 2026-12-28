import type { CharacterId } from "../sim/world";

type Character = { id: CharacterId; name: string; tint: number };
/** How a new friend should look */
export type Look = { character: CharacterId; tint: number };
type Colour = { name: string; tint: number };

export const CHARACTERS: Record<CharacterId, Character> = {
  lilFella: { id: "lilFella", name: "Lil fella", tint: 0xe4d779 },
  logo: { id: "logo", name: "Doggo", tint: 0xb7c3f3 },
};

export const COLOURS: Colour[] = [
  { name: "Yellow", tint: CHARACTERS.lilFella.tint },
  { name: "Lilac", tint: CHARACTERS.logo.tint },
  { name: "Pink", tint: 0xf5b5d3 },
  { name: "Mint", tint: 0xa9e5c3 },
  { name: "Peach", tint: 0xf7b98b },
  { name: "White", tint: 0xf4f4f8 },
];
