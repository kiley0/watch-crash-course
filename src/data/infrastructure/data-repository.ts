import { CHARM_STORAGE_KEY } from "../../learning/infrastructure/charm-collection";
import { parseBackup } from "../domain/backup";
import type { Backup } from "../domain/backup";
import type { StorageSnapshot } from "../../site/infrastructure/storage-coordinator";
interface DataStorage {
  snapshot(): Promise<StorageSnapshot>;
  replace(snapshot: StorageSnapshot): Promise<void>;
}
export function createDataRepository(storage: DataStorage) {
  return {
    async export(): Promise<Backup> {
      const snapshot = await storage.snapshot();
      const charms = snapshot.find(([key]) => key === CHARM_STORAGE_KEY);
      const videos = snapshot.filter(([key]) => key !== CHARM_STORAGE_KEY);
      for (const [key, value] of videos) {
        if (
          !value ||
          typeof value !== "object" ||
          key !== "video:" + (value as { videoId?: unknown }).videoId
        )
          throw new Error("Unrecognized watch data. Nothing was changed.");
      }
      return parseBackup({
        format: "watch-crash-course",
        ...(charms ? { version: 2, charms: charms[1] } : { version: 1 }),
        exportedAt: Date.now(),
        videos: videos.map((entry) => entry[1]),
      });
    },
    async import(value: Backup) {
      const backup = parseBackup(value);
      const snapshot: StorageSnapshot = backup.videos.map((record) => [
        "video:" + record.videoId,
        record,
      ]);
      if (backup.version === 2) snapshot.push([CHARM_STORAGE_KEY, backup.charms]);
      await storage.replace(snapshot);
    },
    async clear() {
      await storage.replace([]);
    },
  };
}
