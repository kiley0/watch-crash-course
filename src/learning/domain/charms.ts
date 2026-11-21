import { recommendedEpisode } from "./recommended-episode";
import type { VideoProgress } from "./progress";

export const idleBeanCharmId = "little-bean";
export const newCourseCharmId = "anglerfish";
export const halfwayCharmId = "soccer-ball";
export const settingsCharmId = "robot";
export const aboutCharmId = "nose";
export const charmSources = {
  pizza: "video",
  "mustache-pizza": "video",
  [idleBeanCharmId]: "idle",
  [newCourseCharmId]: "new-course",
  [halfwayCharmId]: "halfway",
  [settingsCharmId]: "first-settings-visit",
  [aboutCharmId]: "about-page",
} as const;

export type CharmId = keyof typeof charmSources;
export const charmIds = Object.keys(charmSources) as CharmId[];
export type CharmCounts = Partial<Record<string, number>>;

// The player has two corner slots. Rotate through catalog pairs by episode number.
export function charmsForEpisode<T>(catalog: readonly T[], episodeNumber: number): T[] {
  const slots = 2;
  const groups = Math.ceil(catalog.length / slots);
  if (!groups) return [];
  const first = ((episodeNumber - 1) % groups) * slots;
  return catalog.slice(first, first + slots);
}

export function isHalfwayCharmEpisode(
  episodeIds: readonly string[],
  records: readonly VideoProgress[],
  videoId: string,
): boolean {
  if (episodeIds.length < 2) return false;
  const members = new Set(episodeIds);
  const completed = new Set(
    records
      .filter((record) => record.completed && members.has(record.videoId))
      .map((record) => record.videoId),
  );
  return (
    completed.size === Math.ceil(episodeIds.length / 2) &&
    recommendedEpisode(episodeIds, records) === videoId
  );
}

export function charmAppears(roll: number): boolean {
  return roll < 0.2;
}

export function parseCharmCounts(value: unknown): CharmCounts {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Invalid charm collection.");
  const entries = Object.entries(value);
  if (
    entries.filter(([id]) => !charmIds.some((known) => known === id)).length > 1000 ||
    entries.some(
      ([id, count]) =>
        !/^[a-z][a-z0-9-]{0,63}$/.test(id) || !Number.isSafeInteger(count) || count < 1,
    )
  )
    throw new Error("Invalid charm count.");
  return Object.fromEntries(entries);
}

export function addCharm(counts: CharmCounts, id: CharmId): CharmCounts {
  return { ...counts, [id]: Math.min((counts[id] ?? 0) + 1, Number.MAX_SAFE_INTEGER) };
}
