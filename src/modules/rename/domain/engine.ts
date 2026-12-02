import type { NodeTestController } from "../../testing/api.ts";
import type { RegionView } from "../../location/api.ts";
import type { NodeRow } from "../../node/api.ts";
import type { RenameSettings } from "./model.ts";
import { buildEntryTags } from "./entry.ts";
import { buildExitTags } from "./exit.ts";
import { buildRouteTags } from "./route.ts";

export function buildRenameName(
  entry: NodeRow,
  settings: RenameSettings,
  testing: Pick<NodeTestController, "getResult">,
  regions: Pick<RegionView, "getNodeRegionSummary">,
  sequence: number,
): string | null {
  const entryTags = buildEntryTags(
    entry,
    settings.entry,
    testing.getResult,
    regions.getNodeRegionSummary(entry.id, "entry"),
  );
  const exitTags = buildExitTags(
    entry,
    settings.exit,
    testing.getResult,
    regions.getNodeRegionSummary(entry.id, "exit"),
  );
  const routeTags = buildRouteTags(entry, settings.route, testing.getResult, sequence);

  const entrySegment = cleanSegment(entryTags);
  const exitSegment = cleanSegment(exitTags);
  const routeSegment = cleanSegment(routeTags);
  const linkSegment = entrySegment && exitSegment
    ? `${entrySegment} → ${exitSegment}`
    : entrySegment || exitSegment;
  const result = [linkSegment, routeSegment].filter(Boolean).join(" | ");
  return result || null;
}

function cleanSegment(tags: readonly string[]): string {
  const seen = new Set<string>();
  return tags.map(tag => tag
    .replace(/\s+/g, " ")
    .trim())
    .filter(tag => {
      if (!tag || seen.has(tag)) return false;
      seen.add(tag);
      return true;
    })
    .join(" ");
}
