import { afterEach, expect, it, vi } from "vite-plus/test";
import { createIdleBean } from "./idle-bean";
vi.mock("../../learning/infrastructure/charm-chance", () => ({ rollCharmAppearance: () => true }));

const { collectCharm } = vi.hoisted(() => ({ collectCharm: vi.fn(async () => 1) }));
vi.mock("../../learning/infrastructure/charm-collection", () => ({ collectCharm }));

function setup() {
  vi.useFakeTimers();
  const bean = Object.assign(new EventTarget(), {
    setAttribute: vi.fn(),
    classList: { add: vi.fn() },
    append: vi.fn(),
    remove: vi.fn(),
  });
  const image = { getBoundingClientRect: vi.fn() };
  const message = {
    textContent: "",
    setAttribute: vi.fn(),
    remove: vi.fn(),
    classList: { remove: vi.fn(), contains: vi.fn(() => true) },
  };
  const doc = Object.assign(new EventTarget(), {
    hidden: false,
    createElement: (tag: string) => (tag === "button" ? bean : tag === "img" ? image : message),
    querySelector: () => null,
    body: { append: vi.fn() },
  });
  const win = new EventTarget();
  vi.stubGlobal("document", doc);
  vi.stubGlobal("window", win);
  return { controller: createIdleBean(), doc, win, bean, message };
}
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
it("peeks after 30 seconds, hides after four, and never repeats", () => {
  const view = setup();
  vi.advanceTimersByTime(29999);
  expect(view.doc.body.append).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(view.doc.body.append).toHaveBeenCalledTimes(1);
  expect(view.bean.setAttribute).toHaveBeenCalledWith("aria-label", "Collect Little Bean");
  vi.advanceTimersByTime(4000);
  expect(view.bean.classList.add).toHaveBeenCalledWith("is-tucked");
  expect(view.bean.remove).not.toHaveBeenCalled();
  view.doc.dispatchEvent(new Event("pointermove"));
  vi.advanceTimersByTime(60000);
  expect(view.doc.body.append).toHaveBeenCalledTimes(1);
  view.controller.destroy();
});
it.each(["pointerdown", "pointermove", "keydown", "touchstart", "scroll", "wheel"])(
  "resets on %s activity",
  (event) => {
    const view = setup();
    vi.advanceTimersByTime(20000);
    view.doc.dispatchEvent(new Event(event));
    vi.advanceTimersByTime(29999);
    expect(view.doc.body.append).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(view.doc.body.append).toHaveBeenCalledTimes(1);
    view.controller.destroy();
  },
);
it("does not spend the idle roll underneath an open dialog", () => {
  const view = setup();
  view.doc.querySelector = vi.fn().mockReturnValue({});
  vi.advanceTimersByTime(30000);
  expect(view.doc.body.append).not.toHaveBeenCalled();
  view.doc.querySelector = () => null;
  view.doc.dispatchEvent(new Event("close"));
  vi.advanceTimersByTime(30000);
  expect(view.doc.body.append).toHaveBeenCalledTimes(1);
  view.controller.destroy();
});
it("clears the Bean availability announcement when playback hides it", () => {
  const view = setup();
  vi.advanceTimersByTime(30001);
  expect(view.message.textContent).toBe("Little Bean is available to collect.");
  view.controller.setPlaying(true);
  expect(view.message.textContent).toBe("");
  view.controller.destroy();
});

it("waits for a fresh idle interval after playback stops", () => {
  const view = setup();
  vi.advanceTimersByTime(20000);
  view.controller.setPlaying(true);
  vi.advanceTimersByTime(60000);
  expect(view.doc.body.append).not.toHaveBeenCalled();
  view.controller.setPlaying(false);
  vi.advanceTimersByTime(29999);
  expect(view.doc.body.append).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(view.doc.body.append).toHaveBeenCalledTimes(1);
  view.controller.destroy();
});
it("does not count time in background tabs", () => {
  const view = setup();
  vi.advanceTimersByTime(20000);
  view.doc.hidden = true;
  view.doc.dispatchEvent(new Event("visibilitychange"));
  vi.advanceTimersByTime(60000);
  expect(view.doc.body.append).not.toHaveBeenCalled();
  view.doc.hidden = false;
  view.doc.dispatchEvent(new Event("visibilitychange"));
  vi.advanceTimersByTime(30000);
  expect(view.doc.body.append).toHaveBeenCalledTimes(1);
  view.controller.destroy();
});
it("keeps a tucked Bean claimable by keyboard and reports one save", async () => {
  const view = setup();
  view.bean.dispatchEvent(new Event("click"));
  expect(collectCharm).not.toHaveBeenCalled();
  vi.advanceTimersByTime(34000);
  view.bean.dispatchEvent(new Event("click"));
  view.bean.dispatchEvent(new Event("click"));
  await vi.advanceTimersByTimeAsync(0);
  expect(collectCharm).toHaveBeenCalledExactlyOnceWith("little-bean");
  expect(view.message.textContent).toBe("Collected Little Bean. You now have 1.");
  expect(view.bean.remove).toHaveBeenCalled();
  view.controller.destroy();
});
it("cleans up and handles back-forward cache restoration without repeating", () => {
  const view = setup();
  vi.advanceTimersByTime(20000);
  view.win.dispatchEvent(new Event("pagehide"));
  // A player disposal callback may follow pagehide while document.hidden is still false.
  view.controller.setPlaying(false);
  view.doc.dispatchEvent(new Event("pointermove"));
  vi.advanceTimersByTime(60000);
  expect(view.doc.body.append).not.toHaveBeenCalled();
  view.win.dispatchEvent(new Event("pageshow"));
  vi.advanceTimersByTime(30000);
  expect(view.doc.body.append).toHaveBeenCalledTimes(1);
  view.controller.destroy();
  view.doc.dispatchEvent(new Event("scroll"));
  view.win.dispatchEvent(new Event("pageshow"));
  vi.advanceTimersByTime(60000);
  expect(view.doc.body.append).toHaveBeenCalledTimes(1);
});

it("does not repeat after a peek followed by back-forward restoration", () => {
  const view = setup();
  vi.advanceTimersByTime(30000);
  expect(view.doc.body.append).toHaveBeenCalledTimes(1);
  view.win.dispatchEvent(new Event("pagehide"));
  view.win.dispatchEvent(new Event("pageshow"));
  vi.advanceTimersByTime(60000);
  expect(view.doc.body.append).toHaveBeenCalledTimes(1);
  view.controller.destroy();
});
