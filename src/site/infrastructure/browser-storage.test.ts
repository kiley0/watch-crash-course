import { afterEach, expect, it, vi } from "vite-plus/test";

const { makeDatabase } = vi.hoisted(() => ({ makeDatabase: vi.fn() }));
vi.mock("localforage", () => ({
  default: { INDEXEDDB: "indexeddb", LOCALSTORAGE: "localstorage", createInstance: makeDatabase },
}));

function database() {
  const data = new Map<string, unknown>();
  return {
    data,
    keys: async () => [...data.keys()],
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: unknown) => data.set(key, value),
    clear: vi.fn(async () => data.clear()),
    removeItem: async (key: string) => data.delete(key),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  vi.resetAllMocks();
});

it("holds a new tab's first read until a journaled replacement commits", async () => {
  const records = database();
  const journal = database();
  makeDatabase.mockImplementation(({ storeName }) =>
    storeName === "video_progress" ? records : journal,
  );
  let lockQueue = Promise.resolve<unknown>(undefined);
  vi.stubGlobal("navigator", {
    locks: {
      request(_name: string, operation: () => Promise<unknown>) {
        const result = lockQueue.then(operation);
        lockQueue = result.catch(() => {});
        return result;
      },
    },
  });

  const { browserStorage: firstTab } = await import("./browser-storage");
  vi.resetModules();
  const { browserStorage: nextTab } = await import("./browser-storage");
  records.data.set("charm-collection", { pizza: 1 });
  let release!: () => void;
  records.clear.mockImplementationOnce(async () => {
    await new Promise<void>((resolve) => (release = resolve));
    records.data.clear();
  });

  const replacing = firstTab.replace([["charm-collection", { pizza: 2 }]]);
  await vi.waitFor(() => expect(release).toBeTypeOf("function"));
  const reading = nextTab.store().getItem("charm-collection");
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(records.clear).toHaveBeenCalledTimes(1);
  release();

  await replacing;
  await expect(reading).resolves.toEqual({ pizza: 2 });
  expect(journal.data.size).toBe(0);
});
