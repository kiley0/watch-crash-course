import { afterEach, expect, it, vi } from "vite-plus/test";
import { claimCharmOffer, createCharmClaim } from "./charm-claim";

const { collect, capture } = vi.hoisted(() => ({ collect: vi.fn(), capture: vi.fn() }));
vi.mock("../infrastructure/charm-collection", () => ({ collectCharm: collect }));
vi.mock("./charm-flight", () => ({ captureCharmFlight: capture }));

afterEach(() => vi.resetAllMocks());

it("saves only once and lets the presenting page decide when to fly", async () => {
  let finish!: (count: number) => void;
  collect.mockImplementation(() => new Promise<number>((resolve) => (finish = resolve)));
  const fly = vi.fn();
  capture.mockReturnValue(fly);
  const claim = createCharmClaim();

  const pending = claimCharmOffer(claim, "nose", null);
  expect(claim.status).toBe("saving");
  await expect(claimCharmOffer(claim, "nose", null)).resolves.toBeNull();
  finish(2);
  const result = await pending;

  expect(collect).toHaveBeenCalledExactlyOnceWith("nose");
  expect(claim).toEqual({ status: "claimed", message: "Collected The Sneeze. You now have 2." });
  expect(fly).not.toHaveBeenCalled();
  result?.fly();
  expect(fly).toHaveBeenCalledOnce();
});

it("leaves a failed offer available to retry", async () => {
  collect.mockRejectedValueOnce(new Error("storage blocked")).mockResolvedValueOnce(1);
  const claim = createCharmClaim();
  await expect(claimCharmOffer(claim, "robot", null)).resolves.toBeNull();
  expect(claim).toEqual({
    status: "available",
    message: "This charm couldn’t be saved. Try again.",
  });
  await claimCharmOffer(claim, "robot", null);
  expect(claim.status).toBe("claimed");
});
