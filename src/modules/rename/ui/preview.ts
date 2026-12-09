import type { RegionSummary } from "../../location/api.ts";
import type { NodeTestKind, NodeTestResponse } from "../../testing/api.ts";
import { buildRenameName } from "../domain/engine.ts";
import type { RenameNode, RenameSettings } from "../domain/model.ts";

const previewNode: RenameNode = {
  id: "rename-preview",
  protocol: "vless",
  name: "Node-01",
  originalName: "Node-01",
};

const previewRegions: Record<"entry" | "exit", RegionSummary> = {
  entry: { state: "detected", names: ["中国香港"], codes: ["HK"] },
  exit: { state: "detected", names: ["美国"], codes: ["US"] },
};

const previewResults: Record<NodeTestKind, NodeTestResponse> = {
  entry: {
    success: true,
    entryIps: ["104.16.0.1"],
    cdnTypeDetected: true,
    cdnProvider: "Cloudflare",
  },
  tcping: { success: true, latencyMs: 30 },
  loss: { success: true, lossRate: 0, lossAttempts: 10, lossSuccesses: 10 },
  exit: { success: true, exitIp: "203.0.113.10", cdnTypeDetected: true, cdnProvider: "Cloudflare" },
  unlock: {
    success: true,
    unlock: Array.from({ length: 8 }, (_, index) => ({
      id: `service-${index + 1}`,
      name: `服务 ${index + 1}`,
      state: index < 5 ? "unlocked" : "blocked",
      detail: "",
    })),
  },
  url204: { success: true, latencyMs: 150, statusCode: 204 },
  bandwidth: { success: true, downloadMbps: 25, downloadMaxMbps: 48 },
};

export function buildRenamePreview(settings: RenameSettings): string {
  return buildRenameName(
    previewNode,
    settings,
    { getResult: (_id, kind) => ({ state: "done", result: previewResults[kind] }) },
    { getNodeRegionSummary: (_id, side) => previewRegions[side] },
    1,
  );
}
