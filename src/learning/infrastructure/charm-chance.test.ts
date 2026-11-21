import { afterEach, expect, it, vi } from "vite-plus/test";
import { rollCharmAppearance, setCharmsGuaranteed } from "./charm-chance";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("uses a 20% cutoff and honors the saved override only in development", () => {
  vi.stubEnv("DEV", true);
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
  const random = vi.spyOn(Math, "random").mockReturnValue(0.199);
  expect(rollCharmAppearance()).toBe(true);
  random.mockReturnValue(0.2);
  expect(rollCharmAppearance()).toBe(false);
  setCharmsGuaranteed(true);
  expect(rollCharmAppearance()).toBe(true);
  vi.stubEnv("DEV", false);
  expect(rollCharmAppearance()).toBe(false);
  vi.stubEnv("DEV", true);
  setCharmsGuaranteed(false);
  expect(rollCharmAppearance()).toBe(false);
});

it("uses the in-tab override when reads work but storage writes fail", () => {
  vi.stubEnv("DEV", true);
  const storage = {
    getItem: vi.fn(() => null),
    setItem: vi.fn(() => {
      throw new Error("storage is read only");
    }),
    removeItem: vi.fn(),
  };
  vi.stubGlobal("localStorage", storage);
  vi.spyOn(Math, "random").mockReturnValue(0.8);
  setCharmsGuaranteed(true);
  expect(rollCharmAppearance()).toBe(true);
  setCharmsGuaranteed(false);
  expect(rollCharmAppearance()).toBe(false);
});
