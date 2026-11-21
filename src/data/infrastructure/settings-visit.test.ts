import { afterEach, expect, it, vi } from "vite-plus/test";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("records the first visit and suppresses the offer after a fresh page load", async () => {
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
  const firstPage = await import("./settings-visit");
  await expect(firstPage.recordFirstSettingsVisit()).resolves.toBe(true);
  await expect(firstPage.recordFirstSettingsVisit()).resolves.toBe(false);
  vi.resetModules();
  const nextPage = await import("./settings-visit");
  await expect(nextPage.recordFirstSettingsVisit()).resolves.toBe(false);
});
