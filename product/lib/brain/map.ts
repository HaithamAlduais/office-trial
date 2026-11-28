// The screens of the generated map (brain/map.json, written by brain-ui/brain.mjs generate) with their states' ids:
// what an order's sketch names a screen and a state by. Server only.
import { join } from "node:path";
import { brainDir, readJson } from "./place.ts";

export type ScreenKey = { id: string; states: string[] };
type GeneratedMap = { screens: { id: string; dev?: boolean; states?: { id: string }[] }[] };

export function screenKeys(): ScreenKey[] {
  const map = readJson<GeneratedMap>(join(brainDir(), "map.json"));
  if (!map) throw new Error("brain/map.json is missing: run brain generate");
  return map.screens.filter((s) => !s.dev).map((s) => ({ id: s.id, states: (s.states ?? []).map((x) => x.id) }));
}
