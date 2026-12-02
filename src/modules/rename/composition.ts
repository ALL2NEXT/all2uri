import { loadRenameSettings, saveRenameSettings } from "./data/settings.ts";
import { getRenameElements } from "./ui/elements.ts";
import { mountRenameController, type RenameControllerOptions } from "./ui/controller.ts";

export function prepareRename() {
  const settings = loadRenameSettings();
  return (options: Omit<RenameControllerOptions, "dom" | "settings" | "saveSettings">) =>
    mountRenameController({
      ...options,
      dom: getRenameElements(),
      settings,
      saveSettings: saveRenameSettings,
    });
}
