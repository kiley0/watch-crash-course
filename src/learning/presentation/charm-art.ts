import {
  aboutCharmId,
  charmIds,
  charmSources,
  halfwayCharmId,
  idleBeanCharmId,
  newCourseCharmId,
  settingsCharmId,
} from "../domain/charms";
import type { CharmId } from "../domain/charms";

export const charmArt: Record<CharmId, { name: string; image: string }> = {
  [aboutCharmId]: { name: "The Sneeze", image: "./curious-nose.svg" },
  [settingsCharmId]: { name: "Robot", image: "./curious-robot.svg" },
  [halfwayCharmId]: { name: "Soccer Ball", image: "./curious-soccer-ball.svg" },
  [idleBeanCharmId]: { name: "Little Bean", image: "./curious-bean.svg" },
  [newCourseCharmId]: { name: "Anglerfish", image: "./curious-anglerfish.svg" },
  pizza: { name: "Pizza", image: "./celebrating-pizza.svg" },
  "mustache-pizza": {
    name: "Pizza John",
    image: "./celebrating-pizza-mustache.svg",
  },
};

export const charmCatalog = charmIds.map(
  (id) =>
    ({
      id,
      source: charmSources[id],
      ...charmArt[id],
    }) as const,
);
