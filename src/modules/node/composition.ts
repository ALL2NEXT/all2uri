import { loadBatchRenameSettings, loadCleaningSettings, saveBatchRenameSettings, saveCleaningSettings } from "./data/settings.ts";
import { getNodeElements } from "./ui/elements.ts";
import { mountNodeMaintenance, type NodeMaintenanceOptions } from "./ui/maintenance.ts";

export function prepareNodeMaintenance() {
  const preferences = {
    initialRename: loadBatchRenameSettings(),
    initialCleaning: loadCleaningSettings(),
    saveBatchRenameSettings,
    saveCleaningSettings,
  };
  return (options: Omit<NodeMaintenanceOptions, "dom">) =>
    mountNodeMaintenance({ ...options, dom: getNodeElements() }, preferences);
}
