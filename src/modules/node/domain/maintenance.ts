import { formatSpeed, TEST_KINDS, type NodeTestController } from "../../testing/api.ts";
import { semanticFingerprint } from "./identity.ts";
import type { BatchRenameSettings, CleaningSettings, NodeRow } from "./model.ts";

function cdnRenameLabel(provider: string | undefined, kind: "entry" | "exit"): string {
  const role = kind === "entry" ? "\u5165\u53e3" : "\u51fa\u53e3";
  return (provider === "Cloudflare" ? "CF" : "\u975eCF") + role;
}

export function buildBatchRenameName(
  entry: NodeRow,
  settings: BatchRenameSettings,
  getResult: NodeTestController["getResult"],
  regionName: string | null,
): string | null {
  const parts: string[] = [];
  if (settings.region && regionName) parts.push(regionName);

  if (settings.entry) {
    const state = getResult(entry.id, "entry");
    if (state?.state === "running")
      parts.push("\u5165\u53e3\u68c0\u6d4b\u4e2d");
    else if (state?.state === "error" || state?.result?.success === false)
      parts.push("\u5165\u53e3\u5931\u8d25");
    else if (state?.result?.success)
      parts.push(cdnRenameLabel(state.result.cdnProvider, "entry"));
  }

  if (settings.exit) {
    const state = getResult(entry.id, "exit");
    if (state?.state === "running")
      parts.push("\u51fa\u53e3\u68c0\u6d4b\u4e2d");
    else if (state?.state === "error" || state?.result?.success === false)
      parts.push("\u51fa\u53e3\u5931\u8d25");
    else if (state?.result?.success)
      parts.push(cdnRenameLabel(state.result.cdnProvider, "exit"));
  }

  if (settings.tcping) {
    const state = getResult(entry.id, "tcping");
    if (state?.state === "running") parts.push("TCP检测中");
    else if (state?.state === "error" || state?.result?.success === false)
      parts.push("TCP失败");
    else if (state?.result?.latencyMs !== undefined)
      parts.push(`TCP ${state.result.latencyMs}ms`);
  }

  if (settings.url204) {
    const state = getResult(entry.id, "url204");
    if (state?.state === "running") parts.push("204检测中");
    else if (state?.state === "error" || state?.result?.success === false)
      parts.push("204失败");
    else if (state?.result?.latencyMs !== undefined)
      parts.push(`204 ${state.result.latencyMs}ms`);
  }

  if (settings.averageSpeed || settings.peakSpeed) {
    const state = getResult(entry.id, "bandwidth");
    if (state?.state === "running") parts.push("测速中");
    else if (state?.state === "error" || state?.result?.success === false)
      parts.push("测速失败");
    else if (state?.result) {
      if (settings.averageSpeed && state.result.downloadMbps !== undefined) {
        parts.push(`均 ${formatSpeed(state.result.downloadMbps)}`);
      }
      if (settings.peakSpeed) {
        const peak =
          state.result.downloadMaxMbps ?? state.result.downloadMbps;
        if (peak !== undefined) parts.push(`峰 ${formatSpeed(peak)}`);
      }
    }
  }

  if (settings.unlockSummary) {
    const state = getResult(entry.id, "unlock");
    if (state?.state === "running") parts.push("解锁检测中");
    else if (state?.state === "error" || state?.result?.success === false)
      parts.push("解锁失败");
    else if (state?.result?.unlock) {
      const services = state.result.unlock;
      const unlocked = services.filter(
        (item) => item.state === "unlocked",
      ).length;
      parts.push(`解锁 ${unlocked}/${services.length}`);
    }
  }

  if (settings.keepOriginalName) parts.push(entry.originalName || entry.name);
  const name = [
    ...new Set(parts.map((part) => part.trim()).filter(Boolean)),
  ].join(" · ");
  return name || null;
}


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
