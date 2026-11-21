import { CHARM_STORAGE_KEY } from "../../learning/infrastructure/charm-collection";
import { isStoredVideoProgressKey } from "../../learning/infrastructure/progress-store";
import { progressStore } from "../../learning/infrastructure/browser-progress";
import { browserStorage } from "../../site/infrastructure/browser-storage";

export const beforeDevWatchHistoryReset = "before-dev-watch-history-reset";
export const devWatchHistoryResetFailed = "dev-watch-history-reset-failed";

export async function resetDevWatchHistory(): Promise<void> {
  window.dispatchEvent(new Event(beforeDevWatchHistoryReset));
  // The active player may have queued a final sample while it stopped.
  try {
    await progressStore.list();
    await browserStorage.removeMatching(isStoredVideoProgressKey);
  } catch (error) {
    window.dispatchEvent(new Event(devWatchHistoryResetFailed));
    throw error;
  }
}

export function resetDevCharms(): Promise<void> {
  return browserStorage.removeMatching((key) => key === CHARM_STORAGE_KEY);
}
