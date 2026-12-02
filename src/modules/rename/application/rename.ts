import type { RegionView } from "../../location/api.ts";
import type { NodeCollection, NodeRow, RenameEncoder } from "../../node/api.ts";
import type { NodeTestController } from "../../testing/api.ts";
import { hasEnabledRenameField } from "../domain/preferences.ts";
import { buildRenameName } from "../domain/engine.ts";
import type { RenameSettings } from "../domain/model.ts";

export interface RenameInputOptions {
  entries: readonly NodeRow[];
  settings: RenameSettings;
  testing: Pick<NodeTestController, "getResult" | "isRunning">;
  regions: Pick<RegionView, "getNodeRegionSummary" | "isLookupRunning">;
}

export interface RenameOperationOptions extends RenameInputOptions {
  nodes: NodeCollection;
  encode: RenameEncoder;
  isConversionRunning: () => boolean;
}

export function buildRenameNames({ entries, settings, testing, regions }: RenameInputOptions): Map<string, string> {
  const names = new Map<string, string>();
  if (!hasEnabledRenameField(settings)) return names;
  entries.forEach((entry, index) => {
    const name = buildRenameName(entry, settings, testing, regions, index + 1);
    if (name) names.set(entry.id, name);
  });
  return names;
}

export function renameNodes(options: RenameOperationOptions): number {
  if (options.isConversionRunning() || options.testing.isRunning() || options.regions.isLookupRunning()) return 0;
  if (!hasEnabledRenameField(options.settings)) return 0;
  return options.nodes.rename(buildRenameNames(options), options.encode);
}
