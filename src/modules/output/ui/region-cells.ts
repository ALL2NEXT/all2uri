import type { NodeRow } from "../../node/api.ts";
import { detectionIps, type NodeTestController } from "../../testing/api.ts";
import type { RegionView } from "../../location/api.ts";
import { textCell } from "./column.ts";
import type { TestCellStateReader } from "./test-cells.ts";

export function createRegionCells(
  getNodeTestController: () => NodeTestController | undefined,
  getRegionController: () => RegionView,
  testCellState: TestCellStateReader,
) {
  function isLinkDetectionEnabled(
    kind: "entry" | "exit",
    category: "ip" | "region" | "type",
  ): boolean {
    const settings = getNodeTestController()?.getLinkDetectionSettings();
    if (!settings) return true;
    if (kind === "entry") {
      if (category === "ip") return settings.entryIpEnabled;
      if (category === "region") return settings.entryRegionEnabled;
      return settings.entryTypeEnabled;
    }
    if (category === "ip") return settings.exitIpEnabled;
    if (category === "region") return settings.exitRegionEnabled;
    return settings.exitTypeEnabled;
  }

  function detectionIpCell(
    entry: NodeRow,
    kind: "entry" | "exit",
  ): HTMLTableCellElement {
    if (!isLinkDetectionEnabled(kind, "ip"))
      return textCell("—", "output-table-ip is-left");
    const state = testCellState(entry.id, kind);
    if (state.state === "running")
      return textCell(
        "\u68c0\u6d4b\u4e2d",
        "output-table-ip is-left output-table-result-cell is-running",
        state.title,
      );
    if (state.state === "error")
      return textCell(
        "\u5931\u8d25",
        "output-table-ip is-left output-table-result-cell is-error",
        state.title,
      );
    if (state.state === "unavailable")
      return textCell(
        "\u4e0d\u5177\u5907\u6761\u4ef6",
        "output-table-ip is-left output-table-result-cell is-unavailable",
        state.title,
      );
    const addresses = detectionIps(state.result, kind);
    return textCell(
      addresses.join(", ") ||
        (state.state === "done" ? "\u672a\u77e5" : "\u2014"),
      "output-table-ip is-left",
      addresses.join("\n") || state.title,
    );
  }

  function detectionRegionCell(
    entry: NodeRow,
    kind: "entry" | "exit",
  ): HTMLTableCellElement {
    if (!isLinkDetectionEnabled(kind, "region"))
      return textCell("—", "output-table-text-cell");
    const summary = getRegionController().getNodeRegionSummary(entry.id, kind);
    const label = summary.state === "detected"
      ? summary.names.join("、") || "未知"
      : summary.state === "pending"
        ? summary.names.length ? `${summary.names.join("、")}（查询中）` : "查询中"
        : summary.state === "failed"
          ? "失败"
          : summary.state === "unavailable"
            ? "不具备条件"
            : summary.state === "unrecognized"
              ? "未知"
              : "—";
    const title = summary.state === "detected"
      ? `识别地区：${summary.names.join("、")}`
      : summary.state === "pending"
        ? "地区查询中"
        : summary.state === "failed"
          ? "地区查询失败"
          : summary.state === "unrecognized"
            ? "检测已完成，但没有识别到地区"
            : summary.state === "unavailable"
              ? "不具备地区检测条件"
              : "尚未检测地区";
    return textCell(label, `output-table-result-cell is-${summary.state}`, title);
  }

  // 当前网段检测只判断 Cloudflare，因此类型列只标记 CF 或非 CF。
  function detectionTypeCell(
    entry: NodeRow,
    kind: "entry" | "exit",
  ): HTMLTableCellElement {
    if (!isLinkDetectionEnabled(kind, "type"))
      return textCell("—", "output-table-result-cell state-idle");
    const state = testCellState(entry.id, kind);
    let label = "\u2014";
    let title = state.title;
    if (state.state === "running") label = "\u68c0\u6d4b\u4e2d";
    else if (state.state === "error") label = "\u5931\u8d25";
    else if (state.state === "unavailable") label = "\u4e0d\u5177\u5907\u6761\u4ef6";
    else if (state.state === "done") {
      if (state.result?.cdnTypeDetected !== true) {
        label = "未检测";
        title = "此结果没有执行 CDN 类型检测";
      } else {
        const isCloudflare = state.result.cdnProvider === "Cloudflare";
        label = isCloudflare ? "CF" : "非CF";
        title = isCloudflare ? "Cloudflare" : "已检测，未识别到 Cloudflare";
      }
    }
    return textCell(label, `output-table-result-cell is-${state.state}`, title);
  }


  return { detectionIpCell, detectionRegionCell, detectionTypeCell };
}
