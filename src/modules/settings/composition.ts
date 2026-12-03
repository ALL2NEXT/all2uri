import { loadSettingsCategory, saveSettingsCategory } from "./data/preferences.ts";
import { getSettingsElements } from "./ui/elements.ts";
import { createSettingsNavigation } from "./ui/navigation.ts";

export function mountSettings(prepareSettings: () => void, onCategoryOpen: (category: string) => void) {
  const dom = getSettingsElements();
  const navigation = createSettingsNavigation(dom, loadSettingsCategory(), saveSettingsCategory, onCategoryOpen);
  dom.openButton.addEventListener("click", () => {
    prepareSettings();
    navigation.restoreCategory();
    dom.dialog.showModal();
    dom.search.focus();
  });
  dom.closeButton.addEventListener("click", () => dom.dialog.close());
  dom.dialog.addEventListener("click", (event) => {
    if (event.target === dom.dialog) dom.dialog.close();
  });
}
