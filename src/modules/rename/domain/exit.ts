import { detectionIps, type NodeTestResultState } from "../../testing/api.ts";
import type { ExitRenameSettings } from "./model.ts";
import { successfulTestResult } from "./test-result.ts";

export function buildExitTags(
  id: string,
  settings: ExitRenameSettings,
  getResult: (id: string, kind: "exit" | "unlock") => NodeTestResultState | undefined,
): string[] {
  const tags: string[] = [];

  const link = successfulTestResult(getResult(id, "exit"));
  if (settings.type && link?.cdnTypeDetected === true) {
    tags.push(link.cdnProvider === "Cloudflare" ? "CF" : "非CF");
  }
  if (settings.ip && link) {
    const addresses = detectionIps(link, "exit");
    if (addresses.length) tags.push(`IP ${addresses.join(", ")}`);
  }

  const unlock = successfulTestResult(getResult(id, "unlock"))?.unlock;
  if (settings.unlockSummary && unlock?.length) {
    const count = unlock.filter(item => item.state === "unlocked").length;
    tags.push(`解锁 ${count}/${unlock.length}`);
  }
  return tags;
}
