import type { NodeRow } from "../../node/api.ts";
import { detectionIps, type NodeTestController } from "../../testing/api.ts";
import { countryCodeFromNodeName, countryNameForCode, UNKNOWN_REGION_CODE, nodeNameTakesPriority, type RegionView } from "../../location/api.ts";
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
    const state = testCellState(entry.id, kind);
    if (state.state === "running")
      return textCell(
        "\u67e5\u8be2\u4e2d",
        "output-table-result-cell is-running",
        state.title,
      );
    if (state.state === "error")
      return textCell(
        "\u5931\u8d25",
        "output-table-result-cell is-error",
        state.title,
      );
    if (state.state === "unavailable")
      return textCell(
        "\u4e0d\u5177\u5907\u6761\u4ef6",
        "output-table-result-cell is-unavailable",
        state.title,
      );

    const addresses = detectionIps(state.result, kind);
    if (state.state !== "done" || addresses.length === 0) {
      return textCell(
        state.state === "done" ? "\u672a\u77e5" : "\u2014",
        "output-table-text-cell",
        state.title,
      );
    }

    const methods = getRegionController().getMethods(kind);
    const ipRegions = addresses.map((address) => {
      const lookup = getRegionController().getIpLookup(kind, address);
      return {
        code: lookup.code,
        priority: lookup.method ? methods.indexOf(lookup.method) : -1,
        pending: lookup.pending,
      };
    });
    const nodeNameCode =
      kind === "entry" && methods.includes("NODE_NAME")
        ? countryCodeFromNodeName(entry.originalName || entry.name)
        : null;
    const nodeNamePriority = methods.indexOf("NODE_NAME");
    const firstIpPriority = ipRegions
      .filter((region) => region.code && region.priority >= 0)
      .reduce<
        number | null
      >((priority, region) => (priority === null ? region.priority : Math.min(priority, region.priority)), null);
    const pending = ipRegions.some((region) => region.pending);
    const nodeNameBeforeIp = nodeNameTakesPriority(methods);
    const useNodeName =
      Boolean(nodeNameCode) &&
      (nodeNameBeforeIp ||
        (!pending &&
          (firstIpPriority === null || nodeNamePriority < firstIpPriority)));
    const regionNames = useNodeName
      ? [countryNameForCode(nodeNameCode!)]
      : [
          ...new Set(
            ipRegions
              .map((region) => region.code)
              .filter(
                (code): code is string =>
                  Boolean(code) && code !== UNKNOWN_REGION_CODE,
              )
              .map(countryNameForCode),
          ),
        ];
    const label = pending
      ? regionNames.length > 0
        ? `${regionNames.join("\u3001")}（\u67e5\u8be2\u4e2d）`
        : "\u67e5\u8be2\u4e2d"
      : regionNames.join("\u3001") || "\u672a\u77e5";
    const title = useNodeName
      ? `节点名称：${countryNameForCode(nodeNameCode!)}`
      : addresses
          .map((address) => {
            const lookup = getRegionController().getIpLookup(kind, address);
            const region = lookup.pending
              ? "\u67e5\u8be2\u4e2d"
              : lookup.code
                ? countryNameForCode(lookup.code)
                : "\u672a\u77e5";
            return `${address}\uff1a${region}`;
          })
          .join("\n");
    return textCell(label, "output-table-text-cell", title);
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
      const isCloudflare = state.result?.cdnProvider === "Cloudflare";
      label = isCloudflare ? "CF" : "\u975eCF";
      title = isCloudflare
        ? "Cloudflare"
        : "\u672a\u68c0\u6d4b\u5230 Cloudflare";
    }
    return textCell(label, `output-table-result-cell is-${state.state}`, title);
  }


  return { detectionIpCell, detectionRegionCell, detectionTypeCell };
}
