import { formatSpeed, type NodeTestResultState } from "../../testing/api.ts";
import type { RouteRenameSettings } from "./model.ts";
import type { NodeRow } from "../../node/api.ts";

function successful(state: NodeTestResultState | undefined) {
  return state?.state === "done" && state.result?.success === true ? state.result : undefined;
}

export function buildRouteTags(
  entry: NodeRow,
  settings: RouteRenameSettings,
  getResult: (id: string, kind: "url204" | "bandwidth") => NodeTestResultState | undefined,
  sequence: number,
): string[] {
  const tags: string[] = [];
  if (settings.protocol) tags.push(entry.protocol.toUpperCase());

  const url204 = successful(getResult(entry.id, "url204"));
  if (settings.url204 && typeof url204?.latencyMs === "number" && Number.isFinite(url204.latencyMs)) {
    tags.push(`204 ${url204.latencyMs}ms`);
  }

  const bandwidth = successful(getResult(entry.id, "bandwidth"));
  if (settings.averageSpeed && typeof bandwidth?.downloadMbps === "number" && Number.isFinite(bandwidth.downloadMbps)) {
    tags.push(`均 ${formatSpeed(bandwidth.downloadMbps)}`);
  }
  if (settings.peakSpeed && typeof bandwidth?.downloadMaxMbps === "number" && Number.isFinite(bandwidth.downloadMaxMbps)) {
    tags.push(`峰 ${formatSpeed(bandwidth.downloadMaxMbps)}`);
  }

  if (settings.originalName) tags.push(entry.originalName || entry.name);
  if (settings.number && Number.isInteger(sequence) && sequence > 0) tags.push(`#${sequence}`);
  return tags;
}
