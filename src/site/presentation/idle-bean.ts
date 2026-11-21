import { claimCharmOffer, createCharmClaim } from "../../learning/presentation/charm-claim";
import { rollCharmAppearance } from "../../learning/infrastructure/charm-chance";
import { idleBeanCharmId } from "../../learning/domain/charms";
import { charmArt } from "../../learning/presentation/charm-art";
import { charmHistoryLink } from "../../learning/presentation/charm-flight";

const IDLE_MS = 30000;
const PEEK_MS = 4000;
const activityEvents = [
  "pointerdown",
  "pointermove",
  "keydown",
  "touchstart",
  "scroll",
  "wheel",
] as const;

export function createIdleBean() {
  const charm = charmArt[idleBeanCharmId];
  const bean = document.createElement("button");
  bean.type = "button";
  bean.className = "idle-bean";
  bean.setAttribute("aria-label", `Collect ${charm.name}`);
  const image = document.createElement("img");
  image.src = charm.image;
  image.alt = "";
  image.draggable = false;
  bean.append(image);
  const message = document.createElement("p");
  message.className = "idle-bean-message is-available";
  message.setAttribute("role", "status");

  let timer: ReturnType<typeof setTimeout> | undefined;
  let messageTimer: ReturnType<typeof setTimeout> | undefined;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let shown = false;
  let peeking = false;
  const charmClaim = createCharmClaim();
  let playing = false;
  let disposed = false;
  let suspended = false;
  function hide() {
    clearTimeout(hideTimer);
    peeking = false;
    bean.remove();
    if (message.classList.contains("is-available")) {
      clearTimeout(messageTimer);
      message.textContent = "";
    }
  }
  function tuckAway() {
    bean.classList.add("is-tucked");
  }
  function reportClaim(text: string) {
    clearTimeout(messageTimer);
    message.classList.remove("is-available");
    message.textContent = text;
    messageTimer = setTimeout(() => {
      message.textContent = "";
    }, PEEK_MS);
  }
  async function claim() {
    if (!peeking || charmClaim.status !== "available") return;
    const result = await claimCharmOffer(charmClaim, idleBeanCharmId, image);
    if (!result) {
      if (!suspended && !disposed && peeking) reportClaim(charmClaim.message);
      return;
    }
    if (document.activeElement === bean) charmHistoryLink()?.focus({ preventScroll: true });
    hide();
    if (!disposed && !suspended && !document.hidden) {
      reportClaim(charmClaim.message);
      result.fly();
    }
  }
  bean.addEventListener("click", () => void claim());
  bean.addEventListener("blur", tuckAway);
  function canPeek(): boolean {
    return !(
      disposed ||
      suspended ||
      shown ||
      playing ||
      document.hidden ||
      document.querySelector("dialog[open]")
    );
  }
  function reset() {
    clearTimeout(timer);
    if (!canPeek()) return;
    timer = setTimeout(() => {
      if (!canPeek()) return;
      shown = true;
      if (!rollCharmAppearance()) return;
      peeking = true;
      document.body.append(message, bean);
      messageTimer = setTimeout(() => {
        message.textContent = `${charm.name} is available to collect.`;
      }, 0);
      hideTimer = setTimeout(tuckAway, PEEK_MS);
    }, IDLE_MS);
  }
  function visibilityChanged() {
    if (document.hidden) hide();
    reset();
  }
  function pageHide() {
    suspended = true;
    clearTimeout(messageTimer);
    message.remove();
    clearTimeout(timer);
    hide();
  }
  function pageShow() {
    suspended = false;
    reset();
  }
  for (const event of activityEvents)
    document.addEventListener(event, reset, { passive: true, capture: true });
  document.addEventListener("visibilitychange", visibilityChanged);
  document.addEventListener("close", reset, true);
  window.addEventListener("pagehide", pageHide);
  window.addEventListener("pageshow", pageShow);
  reset();
  return {
    setPlaying(value: boolean) {
      playing = value;
      if (playing) hide();
      reset();
    },
    destroy() {
      disposed = true;
      pageHide();
      for (const event of activityEvents) document.removeEventListener(event, reset, true);
      document.removeEventListener("visibilitychange", visibilityChanged);
      document.removeEventListener("close", reset, true);
      window.removeEventListener("pagehide", pageHide);
      window.removeEventListener("pageshow", pageShow);
    },
  };
}
let instance: ReturnType<typeof createIdleBean> | undefined;
let playbackActive = false;
export function startIdleBean(): void {
  if (instance) return;
  instance = createIdleBean();
  instance.setPlaying(playbackActive);
}
export function setIdleBeanPlayback(active: boolean): void {
  playbackActive = active;
  instance?.setPlaying(active);
}
