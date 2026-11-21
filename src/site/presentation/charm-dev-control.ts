import { resetDevCharms, resetDevWatchHistory } from "../../data/infrastructure/dev-data";
import { charmsGuaranteed, setCharmsGuaranteed } from "../../learning/infrastructure/charm-chance";
import "./charm-dev-control.css";

export function startCharmDevControl(): void {
  const controls = document.createElement("div");
  controls.innerHTML = `
    <button class="charm-dev-toggle" type="button" aria-label="Charm dev controls" title="Charm dev controls" aria-haspopup="dialog">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M9 7 7 4m8 3 2-3M8 10H5L3 8m13 2h3l2-2M7 14H3m14 0h4M8 17H5l-2 3m13-3h3l2 3M12 8v12"/>
        <rect x="7" y="7" width="10" height="13" rx="5"/>
      </svg>
    </button>
    <dialog class="charm-dev-dialog" aria-labelledby="charm-dev-title">
      <form method="dialog">
        <h2 id="charm-dev-title">Charm dev controls</h2>
        <label><input type="checkbox" name="guarantee"> Always show eligible charms (100%)</label>
        <p>Normally each eligible charm has a 20% chance. Changes apply to the next opportunity. Reload the page to retry a course or idle charm.</p>
        <p>Close other site tabs before resetting saved data.</p>
        <div class="charm-dev-reset-actions">
          <button type="button" class="text-button" data-reset="history">Reset watch history</button>
          <button type="button" class="text-button" data-reset="charms">Reset charms</button>
        </div>
        <p role="status"></p>
        <button type="submit" class="text-button">Done</button>
      </form>
    </dialog>
  `;
  const toggle = controls.querySelector("button")!;
  const dialog = controls.querySelector("dialog")!;
  const guarantee = controls.querySelector("input")!;
  const resetHistory = dialog.querySelector<HTMLButtonElement>('[data-reset="history"]')!;
  const resetCharms = dialog.querySelector<HTMLButtonElement>('[data-reset="charms"]')!;
  const status = dialog.querySelector<HTMLElement>('[role="status"]')!;
  let resetting = false;
  async function reset(confirmText: string, perform: () => Promise<void>) {
    if (resetting || !window.confirm(confirmText)) return;
    resetting = true;
    resetHistory.disabled = true;
    resetCharms.disabled = true;
    status.textContent = "Resetting saved data…";
    try {
      await perform();
      window.location.reload();
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : "Saved data couldn’t be reset.";
      resetting = false;
      resetHistory.disabled = false;
      resetCharms.disabled = false;
    }
  }
  resetHistory.addEventListener("click", () => {
    void reset(
      "Reset watch history in this browser? Your charms will be kept.",
      resetDevWatchHistory,
    );
  });
  resetCharms.addEventListener("click", () => {
    void reset(
      "Reset collected charms in this browser? Your watch history will be kept.",
      resetDevCharms,
    );
  });
  toggle.addEventListener("click", () => {
    guarantee.checked = charmsGuaranteed();
    dialog.showModal();
  });
  guarantee.addEventListener("change", () => setCharmsGuaranteed(guarantee.checked));
  document.body.append(controls);
}
