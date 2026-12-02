import { formatSpeed, type NodeTestResultState } from "../../testing/api.ts";
import type { RenameNode, RouteRenameSettings } from "./model.ts";
import { successfulTestResult } from "./test-result.ts";

export function buildRouteTags(
  node: RenameNode,
  settings: RouteRenameSettings,
  getResult: (id: string, kind: "url204" | "bandwidth") => NodeTestResultState | undefined,
  sequence: number,
): string[] {
  const tags: string[] = [];
  if (settings.protocol) tags.push(node.protocol.toUpperCase());

  const url204 = successfulTestResult(getResult(node.id, "url204"));
  if (settings.url204 && typeof url204?.latencyMs === "number" && Number.isFinite(url204.latencyMs)) {
    tags.push(`204 ${url204.latencyMs}ms`);
  }

  const bandwidth = successfulTestResult(getResult(node.id, "bandwidth"));
  if (settings.averageSpeed && typeof bandwidth?.downloadMbps === "number" && Number.isFinite(bandwidth.downloadMbps)) {
    tags.push(`均 ${formatSpeed(bandwidth.downloadMbps)}`);
  }
  if (settings.peakSpeed && typeof bandwidth?.downloadMaxMbps === "number" && Number.isFinite(bandwidth.downloadMaxMbps)) {
    tags.push(`峰 ${formatSpeed(bandwidth.downloadMaxMbps)}`);
  }

  if (settings.originalName) tags.push(node.originalName || node.name);
  if (settings.number && Number.isInteger(sequence) && sequence > 0) tags.push(`#${sequence}`);
  return tags;
}
