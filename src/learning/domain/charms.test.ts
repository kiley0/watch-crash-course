import { updateProgress } from "./progress";
import { expect, it } from "vite-plus/test";
import { addCharm, charmsForEpisode, isHalfwayCharmEpisode, parseCharmCounts } from "./charms";

it("keeps full forward-compatible backups readable after collecting known charms", () => {
  const future = Object.fromEntries(
    Array.from({ length: 1000 }, (_, index) => [`future-${index}`, 1]),
  );
  const restored = parseCharmCounts(future);
  const claimed = addCharm(addCharm(restored, "pizza"), "mustache-pizza");
  expect(parseCharmCounts(claimed)).toEqual({ ...future, pizza: 1, "mustache-pizza": 1 });
  expect(() => parseCharmCounts({ ...claimed, "future-extra": 1 })).toThrow();
});

it("rotates all catalog entries through the player's two slots", () => {
  const catalog = ["first", "second", "third", "fourth", "fifth"];
  expect(charmsForEpisode([], 1)).toEqual([]);
  expect(charmsForEpisode(catalog.slice(0, 2), 3)).toEqual(["first", "second"]);
  expect(charmsForEpisode(catalog, 1)).toEqual(["first", "second"]);
  expect(charmsForEpisode(catalog, 2)).toEqual(["third", "fourth"]);
  expect(charmsForEpisode(catalog, 3)).toEqual(["fifth"]);
  expect(charmsForEpisode(catalog, 4)).toEqual(["first", "second"]);
});

it("offers the halfway charm on the recommended lesson at the halfway milestone", () => {
  const episodes = ["a", "b", "c", "d", "e"];
  const completed = episodes
    .slice(0, 3)
    .map((id, index) => updateProgress(null, id, { type: "complete" }, index + 1));
  expect(isHalfwayCharmEpisode(episodes, completed.slice(0, 2), "c")).toBe(false);
  expect(isHalfwayCharmEpisode(episodes, completed, "d")).toBe(true);
  expect(isHalfwayCharmEpisode(episodes, completed, "e")).toBe(false);
  expect(isHalfwayCharmEpisode(episodes.slice(0, 2), completed.slice(0, 1), "b")).toBe(true);
  expect(isHalfwayCharmEpisode(["a"], completed, "a")).toBe(false);
});
