import { addCharm, parseCharmCounts } from "../domain/charms";
import type { CharmCounts, CharmId } from "../domain/charms";
import { trackCharmCollection } from "../../site/infrastructure/analytics";
import { browserStorage } from "../../site/infrastructure/browser-storage";

export const charmCollectionChanges = new EventTarget();
export const CHARM_STORAGE_KEY = "charm-collection";

export async function readCharms(): Promise<CharmCounts> {
  const value = await browserStorage.store().getItem<unknown>(CHARM_STORAGE_KEY);
  return value === null ? {} : parseCharmCounts(value);
}

export async function collectCharm(id: CharmId): Promise<number> {
  const count = await browserStorage.update(CHARM_STORAGE_KEY, (value) => {
    const counts = value === null ? {} : parseCharmCounts(value);
    const next = addCharm(counts, id);
    return { value: next, result: next[id]! };
  });
  trackCharmCollection();
  charmCollectionChanges.dispatchEvent(new Event("change"));
  return count;
}
