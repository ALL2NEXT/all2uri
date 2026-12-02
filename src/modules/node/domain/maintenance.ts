import { TEST_KINDS, type NodeTestController } from "../../testing/api.ts";
import { semanticFingerprint } from "./identity.ts";
import type { CleaningSettings, NodeRow } from "./model.ts";


// 仅按已完成的节点级测试结果清理；TCPing/204 延迟超限或带宽低于阈值也按不合格处理。
export function hasFailedTestResult(
  entryId: string,
  getResult: NodeTestController["getResult"],
  settings: CleaningSettings,
): boolean {
  return TEST_KINDS.some((kind) => {
    const result = getResult(entryId, kind);
    if (!result) return false;
    if (result.state === "error" || result.result?.success === false)
      return true;
    if (result.state !== "done") return false;
    if (kind === "tcping") {
      return (
        typeof result.result?.latencyMs === "number" &&
        result.result.latencyMs >
          settings.tcpingFailureThresholdMs
      );
    }
    if (kind === "url204") {
      return (
        typeof result.result?.latencyMs === "number" &&
        result.result.latencyMs >
          settings.url204FailureThresholdMs
      );
    }
    return (
      kind === "bandwidth" &&
      (result.result?.downloadMbps ?? 0) <
        settings.bandwidthFailureThresholdMbps
    );
  });
}

// 在当前筛选出的全部节点中按语义指纹识别重复项，并保留每组第一条。
export function duplicateRowIds(rows: readonly NodeRow[]): string[] {
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const entry of rows) {
    const fingerprint = semanticFingerprint(entry.node);
    if (seen.has(fingerprint)) duplicates.push(entry.id);
    else seen.add(fingerprint);
  }
  return duplicates;
}
