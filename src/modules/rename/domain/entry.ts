import { detectionIps, type NodeTestResultState } from "../../testing/api.ts";
import type { EntryRenameSettings } from "./model.ts";
import { successfulTestResult } from "./test-result.ts";

export function buildEntryTags(
  id: string,
  settings: EntryRenameSettings,
  getResult: (id: string, kind: "entry" | "tcping") => NodeTestResultState | undefined,
): string[] {
  const tags: string[] = [];

  const link = successfulTestResult(getResult(id, "entry"));
  if (settings.type && link?.cdnTypeDetected === true) {
    if (link.cdnProvider === "Cloudflare") tags.push("CF");
  }
  if (settings.ip && link) {
    const addresses = detectionIps(link, "entry");
    if (addresses.length) tags.push(`IP ${addresses.join(", ")}`);
  }

  const tcping = successfulTestResult(getResult(id, "tcping"));
  if (settings.tcping && typeof tcping?.latencyMs === "number" && Number.isFinite(tcping.latencyMs)) {
    tags.push(`${tcping.latencyMs}ms`);
  }
  return tags;
}
