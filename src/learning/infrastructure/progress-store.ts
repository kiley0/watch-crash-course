import { parseProgress, updateProgress } from "../domain/progress";
import type { ProgressEvent, VideoProgress } from "../domain/progress";

// The small boundary also lets tests exercise unavailable and failing storage.
export interface ProgressBackend {
  keys(): Promise<string[]>;
  getItem(key: string): Promise<unknown>;
  setItem(key: string, value: VideoProgress): Promise<unknown>;
}
export function isStoredVideoProgressKey(key: string): boolean {
  return /^video:[A-Za-z0-9_-]{11}$/.test(key);
}

export function createProgressStore(backend: ProgressBackend) {
  const memory = new Map<string, VideoProgress | null>();
  let queue = Promise.resolve();
  let warning = "";
  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = queue.then(operation);
    queue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
  async function read(videoId: string): Promise<VideoProgress | null> {
    if (memory.has(videoId)) return memory.get(videoId)!;
    let value: VideoProgress | null = null;
    try {
      value = parseProgress(await backend.getItem(`video:${videoId}`), videoId);
    } catch {
      warning =
        "Saved progress couldn’t be read. Changes are temporary in this tab; existing saved data will not be overwritten.";
    }
    memory.set(videoId, value);
    return value;
  }
  return {
    get warning() {
      return warning;
    },
    load(videoId: string): Promise<VideoProgress | null> {
      return enqueue(() => read(videoId));
    },
    list(videoIds?: readonly string[]): Promise<VideoProgress[]> {
      // Reads and writes share a queue so a late read cannot replace newer cached progress.
      return enqueue(async () => {
        let keys: string[] = [];
        try {
          keys = await backend.keys();
        } catch {
          warning =
            "Saved history couldn’t be read. Changes are temporary in this tab; existing saved data will not be overwritten.";
        }
        const ids = new Set([
          ...memory.keys(),
          ...keys.filter(isStoredVideoProgressKey).map((key) => key.slice(6)),
        ]);
        const requested = videoIds ? new Set(videoIds) : null;
        const records = await Promise.all(
          [...ids].filter((id) => !requested || requested.has(id)).map(read),
        );
        return records.filter((record): record is VideoProgress => record !== null);
      });
    },
    refresh(): Promise<VideoProgress[]> {
      return enqueue(async () => {
        // Temporary records are the only safe copy after a storage failure.
        if (!warning) {
          try {
            const keys = await backend.keys();
            const fresh = new Map<string, VideoProgress | null>();
            for (const key of keys) {
              if (!isStoredVideoProgressKey(key)) continue;
              const id = key.slice(6);
              fresh.set(id, parseProgress(await backend.getItem(key), id));
            }
            memory.clear();
            for (const [id, record] of fresh) memory.set(id, record);
          } catch {
            warning =
              "Saved history couldn’t be refreshed. Your current progress is retained in this tab; existing saved data will not be overwritten.";
          }
        }
        return [...memory.values()].filter((record): record is VideoProgress => record !== null);
      });
    },
    update(videoId: string, event: ProgressEvent): Promise<VideoProgress> {
      return enqueue(async () => {
        const next = updateProgress(await read(videoId), videoId, event, Date.now());
        memory.set(videoId, next);
        if (!warning) {
          try {
            await backend.setItem(`video:${videoId}`, next);
          } catch {
            warning =
              "Progress can’t be saved in this browser. You can keep watching, but changes are temporary in this tab.";
          }
        }
        return next;
      });
    },
  };
}
