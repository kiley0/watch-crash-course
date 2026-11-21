import type { CharmId } from "../domain/charms";
import { collectCharm } from "../infrastructure/charm-collection";
import { charmArt } from "./charm-art";
import { captureCharmFlight } from "./charm-flight";

export interface CharmClaim {
  status: "available" | "saving" | "claimed";
  message: string;
}

export function createCharmClaim(): CharmClaim {
  return { status: "available", message: "" };
}

export async function claimCharmOffer(
  claim: CharmClaim,
  id: CharmId,
  image: HTMLImageElement | null,
): Promise<{ fly: () => void } | null> {
  if (claim.status !== "available") return null;
  const fly = captureCharmFlight(image);
  claim.status = "saving";
  claim.message = "";
  let count: number;
  try {
    count = await collectCharm(id);
  } catch {
    claim.status = "available";
    claim.message = "This charm couldn’t be saved. Try again.";
    return null;
  }
  claim.status = "claimed";
  claim.message = `Collected ${charmArt[id].name}. You now have ${count}.`;
  // The caller owns when the view unmounts and whether a local animation runs first.
  return { fly: () => fly?.() };
}
