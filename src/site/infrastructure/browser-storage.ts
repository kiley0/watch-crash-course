import localforage from "localforage";
import { createStorageCoordinator } from "./storage-coordinator";
function database(storeName: string) {
  return localforage.createInstance({
    name: "watch-crash-course",
    storeName,
    driver: [localforage.INDEXEDDB, localforage.LOCALSTORAGE],
  });
}
const coordinator = createStorageCoordinator(database("video_progress"), database("data_settings"));
// A read in another tab must wait for any journaled replacement to finish.
function withDataLock<T>(operation: () => Promise<T>): Promise<T> {
  return typeof navigator !== "undefined" && navigator.locks
    ? navigator.locks.request("watch-crash-course:data", operation)
    : operation();
}

export const browserStorage = {
  store() {
    const store = coordinator.store();
    return {
      keys: () => withDataLock(() => store.keys()),
      getItem<T>(key: string) {
        return withDataLock(() => store.getItem<T>(key));
      },
      setItem<T>(key: string, value: T) {
        return withDataLock(() => store.setItem(key, value));
      },
    };
  },
  update<T>(key: string, change: (value: unknown) => { value: unknown; result: T }) {
    return withDataLock(() => coordinator.update(key, change));
  },
  replace(snapshot: Parameters<typeof coordinator.replace>[0]) {
    return withDataLock(() => coordinator.replace(snapshot));
  },
  removeMatching(matches: Parameters<typeof coordinator.removeMatching>[0]) {
    return withDataLock(() => coordinator.removeMatching(matches));
  },
  snapshot() {
    return withDataLock(() => coordinator.snapshot());
  },
};

export function createBrowserStore() {
  return browserStorage.store();
}
