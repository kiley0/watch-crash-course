import "./charm-flight.css";

export function charmHistoryLink(): HTMLElement | null {
  return document.querySelector('.site-header nav a[href="./history.html"]');
}

export function captureCharmFlight(image: HTMLImageElement | null): (() => void) | undefined {
  const history = charmHistoryLink();
  if (!image || !history) return;
  const source = image.currentSrc || image.src;
  const origin = image.getBoundingClientRect();
  const destination = history.getBoundingClientRect();
  return () => flyCharmToHistory(source, origin, destination);
}

function flyCharmToHistory(source: string, origin: DOMRect, destination: DOMRect): void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const charm = document.createElement("img");
  charm.src = source;
  charm.alt = "";
  charm.setAttribute("aria-hidden", "true");
  charm.className = "charm-flight";
  Object.assign(charm.style, {
    left: `${origin.left + origin.width / 2}px`,
    top: `${origin.top + origin.height / 2}px`,
    width: `${origin.width}px`,
  });
  document.body.append(charm);
  const x = destination.left + destination.width / 2 - origin.left - origin.width / 2;
  const y = Math.max(12, destination.top + destination.height / 2) - origin.top - origin.height / 2;
  const flight = charm.animate(
    [
      { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
      { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) scale(.24)`, opacity: 0 },
    ],
    { duration: 580, easing: "cubic-bezier(.25,.1,.25,1)" },
  );
  void flight.finished.then(
    () => charm.remove(),
    () => charm.remove(),
  );
}
