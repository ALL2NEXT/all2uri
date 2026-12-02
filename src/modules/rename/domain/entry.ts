import { detectionIps, type NodeTestResultState } from "../../testing/api.ts";
import type { RegionSummary } from "../../location/api.ts";
import type { EntryRenameSettings } from "./model.ts";
import type { NodeRow } from "../../node/api.ts";

function successful(state: NodeTestResultState | undefined) {
  return state?.state === "done" && state.result?.success === true ? state.result : undefined;
}

export function buildEntryTags(
  entry: NodeRow,
  settings: EntryRenameSettings,
  getResult: (id: string, kind: "entry" | "tcping") => NodeTestResultState | undefined,
  region: RegionSummary,
): string[] {
  const tags: string[] = [];
  if (settings.region && region.state === "detected") tags.push(...region.names);

  const link = successful(getResult(entry.id, "entry"));
  if (settings.type && link?.cdnTypeDetected === true) {
    tags.push(link.cdnProvider === "Cloudflare" ? "CF" : "非CF");
  }
  if (settings.ip && link) {
    const addresses = detectionIps(link, "entry");
    if (addresses.length) tags.push(`IP ${addresses.join(", ")}`);
  }

  const tcping = successful(getResult(entry.id, "tcping"));
  if (settings.tcping && typeof tcping?.latencyMs === "number" && Number.isFinite(tcping.latencyMs)) {
    tags.push(`TCP ${tcping.latencyMs}ms`);
  }
  return tags;
}
