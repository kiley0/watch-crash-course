import { aboutCharmId } from "../learning/domain/charms";
import { rollCharmAppearance } from "../learning/infrastructure/charm-chance";
import { charmArt } from "../learning/presentation/charm-art";
import { claimCharmOffer, createCharmClaim } from "../learning/presentation/charm-claim";
import "./styles.css";
import "./presentation/about.css";

const surpriseButton = document.querySelector<HTMLButtonElement>("#reveal-surprise");
const surprise = document.querySelector<HTMLDivElement>("#tiny-surprise");

if (surpriseButton && surprise) {
  surpriseButton.addEventListener("click", () => {
    surprise.hidden = !surprise.hidden;
    surpriseButton.setAttribute("aria-expanded", String(!surprise.hidden));
    surpriseButton.setAttribute(
      "aria-label",
      surprise.hidden ? "Reveal a small surprise" : "Hide the small surprise",
    );
  });
}

const nosePeek = document.querySelector<HTMLElement>(".about-nose-peek");
const noseButton = nosePeek?.querySelector("button");
const noseStatus = document.getElementById("about-nose-status");

if (nosePeek && noseButton && noseStatus && rollCharmAppearance()) {
  const charm = charmArt[aboutCharmId];
  const image = document.createElement("img");
  image.src = charm.image;
  image.alt = "";
  image.draggable = false;
  noseButton.append(image);
  noseButton.setAttribute("aria-label", `Collect ${charm.name}`);
  nosePeek.hidden = false;
  const claim = createCharmClaim();
  noseButton.addEventListener("click", async () => {
    if (claim.status !== "available") return;
    noseButton.setAttribute("aria-disabled", "true");
    const result = await claimCharmOffer(claim, aboutCharmId, image);
    if (!result) {
      noseButton.removeAttribute("aria-disabled");
      noseStatus.textContent = claim.message;
      return;
    }
    noseButton.classList.add("is-sneezing");
    await Promise.allSettled(noseButton.getAnimations().map((animation) => animation.finished));
    if (document.activeElement === noseButton)
      document.getElementById("privacy-title")?.focus({ preventScroll: true });
    nosePeek.hidden = true;
    noseStatus.textContent = claim.message;
    if (!document.hidden) result.fly();
  });
}
