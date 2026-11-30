import { afterEach, expect, it, vi } from "vite-plus/test";
import { updateProgress } from "../../learning/domain/progress";

vi.mock("../../learning/infrastructure/charm-chance", () => ({
  rollCharmAppearance: mocks.rollCharmAppearance,
}));

const mocks = vi.hoisted(() => ({
  trackManualVideoCompletion: vi.fn(),
  rollCharmAppearance: vi.fn(() => true),
  factory: undefined as undefined | (() => any),
  restore: undefined as undefined | (() => Promise<void>),
  refresh: vi.fn(),
  update: vi.fn(),
  mode: vi.fn(() => "privacy-enhanced"),
  player: vi.fn(),
  watching: vi.fn(),
}));
vi.mock("@alpinejs/csp", () => ({
  default: {
    data: (_name: string, factory: () => any) => {
      mocks.factory = factory;
    },
    start: vi.fn(),
    nextTick: async (callback?: () => void) => callback?.(),
  },
}));
vi.mock("../../site/reload-on-restore", () => ({
  refreshOnRestore: (restore: () => Promise<void>) => {
    mocks.restore = restore;
    return vi.fn();
  },
}));
vi.mock("../../learning/infrastructure/browser-progress", () => ({
  progressStore: { refresh: mocks.refresh, update: mocks.update, warning: "" },
}));
vi.mock("../infrastructure/player-preference", () => ({ readPlayerMode: mocks.mode }));
vi.mock("../infrastructure/youtube-player", () => ({ createYouTubePlayer: mocks.player }));
vi.mock("./watching-mode", () => ({ createWatchingMode: mocks.watching }));
vi.mock("../../site/presentation/idle-bean", () => ({ setIdleBeanPlayback: vi.fn() }));
vi.mock("../../site/infrastructure/analytics", () => ({
  trackVideoPlay: vi.fn(),
  trackManualVideoCompletion: mocks.trackManualVideoCompletion,
}));
import "./watch-page";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it("recreates the disposed player on history restore using fresh progress and the visit's player preference", async () => {
  const win = new EventTarget();
  const doc = new EventTarget();
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", Object.assign(doc, { querySelector: () => ({}) }));
  const sessions: { destroy: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn> }[] = [];
  mocks.player.mockImplementation(() => {
    const session = { destroy: vi.fn(), start: vi.fn(async () => {}) };
    sessions.push(session);
    return session;
  });
  mocks.watching.mockImplementation(() => ({ destroy: vi.fn(), setPlaying: vi.fn() }));
  const page = mocks.factory!();
  page.load = vi.fn(async () => {});
  page.loading = false;
  page.course = { id: "biology" };
  page.episode = { videoId: "E7CwqNHn_Ns" };
  await page.init();
  await page.startPlayer(0);
  win.dispatchEvent(new Event("pagehide"));
  expect(sessions[0]!.destroy).toHaveBeenCalledOnce();
  const progress = { videoId: "E7CwqNHn_Ns", position: 42, duration: 100, completed: false };
  mocks.refresh.mockResolvedValue([progress]);
  await mocks.restore!();
  expect(page.progress).toEqual(progress);
  expect(sessions[1]!.start).toHaveBeenCalledWith(42);
  expect(mocks.mode).toHaveBeenCalledOnce();
  expect(mocks.player.mock.calls[1]![7].mode).toBe("privacy-enhanced");
  page.destroy();
});

it("restores the saved position after a dev watch-history reset fails", async () => {
  const win = new EventTarget();
  vi.stubEnv("DEV", true);
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", Object.assign(new EventTarget(), { querySelector: () => ({}) }));
  mocks.player.mockImplementation(() => ({ destroy: vi.fn(), start: vi.fn(async () => {}) }));
  mocks.watching.mockImplementation(() => ({ destroy: vi.fn(), setPlaying: vi.fn() }));
  const page = mocks.factory!();
  page.loading = false;
  page.load = vi.fn(async () => {});
  page.episode = { videoId: "E7CwqNHn_Ns" };
  await page.init();
  await page.startPlayer(0);
  const firstPlayer = mocks.player.mock.results.at(-1)!.value;
  win.dispatchEvent(new Event("before-dev-watch-history-reset"));
  expect(firstPlayer.destroy).toHaveBeenCalledOnce();

  mocks.refresh.mockResolvedValue([{ videoId: page.episode.videoId, position: 42 }]);
  win.dispatchEvent(new Event("dev-watch-history-reset-failed"));
  await vi.waitFor(() => {
    const resumed = mocks.player.mock.results.at(-1)!.value;
    expect(resumed).not.toBe(firstPlayer);
    expect(resumed.start).toHaveBeenCalledWith(42);
  });
  page.destroy();
});

function completionFixture() {
  const focus = vi.fn();
  const container = {};
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("document", {
    removeEventListener: vi.fn(),
    querySelector: () => container,
    getElementById: () => ({ focus }),
  });
  vi.stubGlobal("requestAnimationFrame", (callback: () => void) => callback());
  mocks.player.mockImplementation(() => ({
    start: vi.fn(async () => {}),
    destroy: vi.fn(),
    save: vi.fn(),
  }));
  const page = mocks.factory!();
  page.course = { id: "biology", title: "Biology" };
  page.episode = { videoId: "E7CwqNHn_Ns", title: "Introduction" };
  page.nextUrl = "./watch.html?course=biology&video=WAIUkjsZ5xQ";
  page.nextTitle = "The next lesson";
  mocks.update.mockImplementation(async (id, event) =>
    updateProgress(page.progress, id, event, 100),
  );
  return { page, focus };
}

it("lets viewers claim visible charms before playback ends", async () => {
  const { page } = completionFixture();
  await page.startPlayer(0);
  const { onFinalSecondsChange } = mocks.player.mock.calls.at(-1)![7];
  expect(page.canClaimCharm("pizza")).toBe(false);
  onFinalSecondsChange(true);
  expect(page.canClaimCharm("pizza")).toBe(true);
  expect(page.canClaimCharm("mustache-pizza")).toBe(true);
  expect(page.showCompletionOverlay).toBe(false);
  onFinalSecondsChange(false);
  expect(page.canClaimCharm("pizza")).toBe(false);
  page.destroy();
});

it("rolls each video slot once per playback and retains its original side", async () => {
  const { page } = completionFixture();
  mocks.rollCharmAppearance.mockReturnValueOnce(false).mockReturnValueOnce(true);
  await page.startPlayer(0);
  const { onFinalSecondsChange } = mocks.player.mock.calls.at(-1)![7];
  onFinalSecondsChange(true);
  expect(
    page.offeredCharms.map(({ id, rightSlot }: { id: string; rightSlot: boolean }) => [
      id,
      rightSlot,
    ]),
  ).toEqual([["mustache-pizza", true]]);
  onFinalSecondsChange(false);
  onFinalSecondsChange(true);
  await page.finishPlayback();
  expect(mocks.rollCharmAppearance).toHaveBeenCalledTimes(2);
  page.destroy();
});
it("rerolls immediately on a native replay even while the previous ending saves", async () => {
  const { page } = completionFixture();
  await page.startPlayer(0);
  const callbacks = mocks.player.mock.calls.at(-1)!;
  const { onFinalSecondsChange } = callbacks[7];
  onFinalSecondsChange(true);
  let finishSave!: (record: ReturnType<typeof updateProgress>) => void;
  mocks.update.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finishSave = resolve;
      }),
  );
  const ending = { type: "playback", position: 100, duration: 100, ended: true } as const;
  callbacks[2](ending);
  mocks.rollCharmAppearance.mockReturnValueOnce(false).mockReturnValueOnce(false);
  callbacks[5]();
  onFinalSecondsChange(true);
  expect(page.offeredCharms).toEqual([]);
  expect(mocks.rollCharmAppearance).toHaveBeenCalledTimes(4);
  finishSave(updateProgress(null, page.episode.videoId, ending, 100));
  await vi.waitFor(() => expect(page.isCompleted).toBe(true));
  expect(page.showCompletionOverlay).toBe(false);
  page.destroy();
});
it("counts one saved manual completion across repeated clicks", async () => {
  const { page } = completionFixture();
  await Promise.all([page.markComplete(), page.markComplete()]);
  expect(page.isCompleted).toBe(true);
  expect(mocks.trackManualVideoCompletion).toHaveBeenCalledOnce();
  page.destroy();
});
it("shows the end screen only on an ended playback sample and saves completion", async () => {
  const { page, focus } = completionFixture();
  await page.startPlayer(0);
  const sample = mocks.player.mock.calls.at(-1)![2];
  sample({ position: 10, duration: 100, ended: false });
  await vi.waitFor(() => expect(page.progress?.position).toBe(10));
  expect(page.showCompletionOverlay).toBe(false);
  sample({ position: 100, duration: 100, ended: true });
  await vi.waitFor(() => expect(page.isCompleted).toBe(true));
  expect(page.showCompletionOverlay).toBe(true);
  expect(page.hasNext).toBe(true);
  expect(focus).toHaveBeenCalled();
  page.dismissCompletion();
  expect(page.showCompletionOverlay).toBe(false);
});

it("restarts at zero without clearing saved completion and can show the end screen again", async () => {
  const { page } = completionFixture();
  await page.startPlayer(0);
  mocks.player.mock.calls.at(-1)![2]({ position: 100, duration: 100, ended: true });
  await vi.waitFor(() => expect(page.isCompleted).toBe(true));
  await page.restartEpisode();
  expect(page.showCompletionOverlay).toBe(false);
  expect(page.isCompleted).toBe(true);
  expect(mocks.player.mock.results.at(-1)!.value.start).toHaveBeenCalledWith(0);
  mocks.player.mock.calls.at(-1)![2]({ position: 100, duration: 100, ended: true });
  await vi.waitFor(() => expect(page.showCompletionOverlay).toBe(true));
});

it("does not interrupt manual completion, saved completion, or playback after leaving", async () => {
  const { page } = completionFixture();
  await page.markComplete();
  expect(page.showCompletionOverlay).toBe(false);
  await page.startPlayer(0);
  expect(page.showCompletionOverlay).toBe(false);
  page.nextUrl = "";
  expect(page.isLastEpisode).toBe(true);
  expect(page.completionMessage).toContain("last episode");
  page.destroy();
  mocks.player.mock.calls.at(-1)![2]({ position: 100, duration: 100, ended: true });
  expect(page.showCompletionOverlay).toBe(false);
});

it("keeps the player's final progress sample on pagehide without opening the overlay", async () => {
  const { page } = completionFixture();
  const doc = new EventTarget();
  Object.assign(doc, { querySelector: () => ({}), getElementById: () => ({ focus: vi.fn() }) });
  vi.stubGlobal("document", doc);
  page.load = vi.fn(async () => {});
  page.loading = false;
  await page.init();
  await page.startPlayer(0);
  const sample = mocks.player.mock.calls.at(-1)![2];
  mocks.player.mock.results.at(-1)!.value.destroy.mockImplementation(() => {
    sample({ position: 47, duration: 100, ended: false });
  });
  window.dispatchEvent(new Event("pagehide"));
  await vi.waitFor(() => expect(page.progress?.position).toBe(47));
  expect(page.showCompletionOverlay).toBe(false);
  page.destroy();
});

it("waits for fullscreen exit before focusing the end screen and does not steal focus after dismissal", async () => {
  const { page, focus } = completionFixture();
  let finishExit!: () => void;
  const exit = new Promise<void>((resolve) => {
    finishExit = resolve;
  });
  vi.stubGlobal("document", {
    fullscreenElement: {},
    querySelector: () => ({ contains: () => true }),
    exitFullscreen: vi.fn(() => exit),
    getElementById: (id: string) => ({ focus: () => focus(id) }),
  });
  const finishing = page.finishPlayback();
  expect(page.showCompletionOverlay).toBe(true);
  expect(focus).not.toHaveBeenCalled();
  finishExit();
  await finishing;
  expect(focus).toHaveBeenCalledWith("playback-finished-title");
  focus.mockClear();
  const dismissed = page.finishPlayback();
  page.dismissCompletion();
  await dismissed;
  expect(focus).toHaveBeenCalledWith("player-container");
  expect(focus).not.toHaveBeenCalledWith("playback-finished-title");
});

it("finishes saving before offering navigation and ignores an end save superseded by a replay", async () => {
  const { page } = completionFixture();
  await page.startPlayer(0);
  let save!: (record: ReturnType<typeof updateProgress>) => void;
  mocks.update.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        save = resolve;
      }),
  );
  const sample = mocks.player.mock.calls.at(-1)![2];
  sample({ position: 100, duration: 100, ended: true });
  expect(page.showCompletionOverlay).toBe(false);
  await page.restartEpisode();
  save(
    updateProgress(
      null,
      page.episode.videoId,
      { type: "playback", position: 100, duration: 100, ended: true },
      100,
    ),
  );
  await vi.waitFor(() => expect(page.isCompleted).toBe(true));
  expect(page.showCompletionOverlay).toBe(false);
});
