import { loadCleaningSettings, saveCleaningSettings } from "./data/settings.ts";
import { getNodeElements } from "./ui/elements.ts";
import { mountNodeMaintenance, type NodeMaintenanceOptions } from "./ui/maintenance.ts";

export function prepareNodeMaintenance() {
  const preferences = { initialCleaning: loadCleaningSettings(), saveCleaningSettings };
  return (options: Omit<NodeMaintenanceOptions, "dom">) =>
    mountNodeMaintenance({ ...options, dom: getNodeElements() }, preferences);
}
