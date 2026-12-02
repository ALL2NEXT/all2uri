import { detectionIps, type NodeTestResultState } from "../../testing/api.ts";
import type { RegionSummary } from "../../location/api.ts";
import type { NodeRow } from "../../node/api.ts";
import type { ExitRenameSettings } from "./model.ts";

function successful(state: NodeTestResultState | undefined) {
  return state?.state === "done" && state.result?.success === true ? state.result : undefined;
}

export function buildExitTags(
  entry: NodeRow,
  settings: ExitRenameSettings,
  getResult: (id: string, kind: "exit" | "unlock") => NodeTestResultState | undefined,
  region: RegionSummary,
): string[] {
  const tags: string[] = [];
  if (settings.region && region.state === "detected") tags.push(...region.names);

  const link = successful(getResult(entry.id, "exit"));
  if (settings.type && link?.cdnTypeDetected === true) {
    tags.push(link.cdnProvider === "Cloudflare" ? "CF" : "非CF");
  }
  if (settings.ip && link) {
    const addresses = detectionIps(link, "exit");
    if (addresses.length) tags.push(`IP ${addresses.join(", ")}`);
  }

  const unlock = successful(getResult(entry.id, "unlock"))?.unlock;
  if (settings.unlockSummary && unlock?.length) {
    const count = unlock.filter(item => item.state === "unlocked").length;
    tags.push(`解锁 ${count}/${unlock.length}`);
  }
  return tags;
}
