import { charmAppears } from "../domain/charms";

const overrideKey = "watch-crash-course:dev-charms";
let unsavedOverride: boolean | undefined;

export function charmsGuaranteed(): boolean {
  if (!import.meta.env.DEV) return false;
  if (unsavedOverride !== undefined) return unsavedOverride;
  try {
    return localStorage.getItem(overrideKey) === "100";
  } catch {
    return false;
  }
}

export function setCharmsGuaranteed(value: boolean): void {
  if (!import.meta.env.DEV) return;
  try {
    if (value) localStorage.setItem(overrideKey, "100");
    else localStorage.removeItem(overrideKey);
    unsavedOverride = undefined;
  } catch {
    unsavedOverride = value;
  }
}

export function rollCharmAppearance(): boolean {
  return charmsGuaranteed() || charmAppears(Math.random());
}
