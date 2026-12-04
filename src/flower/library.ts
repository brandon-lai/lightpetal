import { validatePreset, type FlowerPreset } from "./schema";

// Every JSON file in ./presets is a flower. Adding one is the whole job.
const files = import.meta.glob<{ default: unknown }>("./presets/*.json", { eager: true });

export const DEFAULT_FLOWER = "ranunculus";

export const FLOWERS: FlowerPreset[] = Object.entries(files)
  .map(([path, mod]) => validatePreset(mod.default, path))
  .sort((a, b) => (a.id === DEFAULT_FLOWER ? -1 : b.id === DEFAULT_FLOWER ? 1 : a.name.localeCompare(b.name)));

export function flowerById(id: string | null | undefined): FlowerPreset {
  return FLOWERS.find((f) => f.id === id) ?? FLOWERS[0]!;
}
