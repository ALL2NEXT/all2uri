import { getSettingsElements } from "./ui/elements.ts";
import { createSettingsNavigation } from "./ui/navigation.ts";

export function mountSettings(showFilterSettings: () => void, showColumnSettings: () => void) {
  const dom = getSettingsElements();
  const settingsNavigation = createSettingsNavigation(dom, showColumnSettings);
  dom.settingsButton.addEventListener("click", () => {
    showFilterSettings();
    settingsNavigation.showSettingsHome();
    dom.settingsDialog.showModal();
    dom.settingsHomeSearch.focus();
  });
  dom.settingsDialogClose.addEventListener("click", () =>
    dom.settingsDialog.close(),
  );
  dom.settingsDialog.addEventListener("click", (event) => {
    if (event.target === dom.settingsDialog) dom.settingsDialog.close();
  });
  dom.settingsBackHome.addEventListener("click", () => {
    settingsNavigation.showSettingsHome();
    dom.settingsHomeSearch.focus();
  });
  dom.settingsHomeSearch.addEventListener(
    "input",
    settingsNavigation.filterSettingsHome,
  );
  dom.settingsDetailSearch.addEventListener(
    "input",
    settingsNavigation.filterSettingsSubnav,
  );
  dom.settingsTabs.forEach((tab) => {
    tab.addEventListener("click", () =>
      settingsNavigation.selectSettingsCategory(
        tab.dataset.settingsTab ?? "remote-fetch",
      ),
    );
  });
  dom.settingsSubnavButtons.forEach((button) =>
    button.addEventListener("click", () =>
      settingsNavigation.navigateSettingsAnchor(button),
    ),
  );
}
