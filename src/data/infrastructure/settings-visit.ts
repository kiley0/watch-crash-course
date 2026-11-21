const settingsVisitKey = "watch-crash-course:settings-visited";
let visitedInTab = false;

function markVisit(): boolean {
  try {
    if (localStorage.getItem(settingsVisitKey) === "1") return false;
    localStorage.setItem(settingsVisitKey, "1");
  } catch {
    // The current tab can still avoid repeating the offer without browser storage.
  }
  return true;
}

export async function recordFirstSettingsVisit(): Promise<boolean> {
  if (visitedInTab) return false;
  visitedInTab = true;

  return typeof navigator !== "undefined" && navigator.locks
    ? navigator.locks.request(settingsVisitKey, markVisit).catch(markVisit)
    : markVisit();
}
