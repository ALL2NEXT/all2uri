import { formatSpeed, type NodeTestController, type NodeTestKind } from "../../testing/api.ts";
import { latencyCellColor, lossCellColor, speedCellColor, setTableCellColor, TABLE_CELL_COLORS } from "./cell-colors.ts";
import { textCell } from "./column.ts";

export type TestCellStateReader = ReturnType<typeof createTestCells>["testCellState"];

export function createTestCells(getNodeTestController: () => NodeTestController | undefined) {
  function testCellState(
    entryId: string,
    kind: NodeTestKind,
  ): {
    state: string;
    title: string;
    result?: NonNullable<ReturnType<NodeTestController["getResult"]>>["result"];
  } {
    const value = getNodeTestController()?.getResult(entryId, kind);
    if (!value) return { state: "idle", title: "尚未测试" };
    if (value.state === "running")
      return { state: "running", title: `${kind === "loss" ? "丢包率" : kind}测试中` };
    if (value.state === "error")
      return { state: "error", title: value.error ?? "测试失败" };
    if (value.state === "unavailable")
      return { state: "unavailable", title: value.error ?? "不具备该项测试条件" };
    const result = value.result;
    if (!result?.success)
      return { state: "error", title: result?.error ?? "测试失败", result };
    return { state: "done", title: "", result };
  }

  function measureCell(
    entryId: string,
    kind: "tcping" | "url204",
    valueKey: "latencyMs",
  ): HTMLTableCellElement {
    const state = testCellState(entryId, kind);
    const cell = textCell("—", `output-table-result-cell is-${state.state}`);
    if (state.title) cell.title = state.title;
    if (state.state === "running") cell.textContent = "测试中";
    else if (state.state === "error") cell.textContent = "失败";
    else if (state.state === "unavailable") cell.textContent = "不具备条件";
    else if (state.result?.[valueKey] !== undefined) {
      const latency = state.result[valueKey]!;
      cell.textContent = `${latency}ms`;
      cell.title = `${kind === "tcping" ? "TCPing RTT" : "204 URL 延迟"}：${latency}ms${state.result.statusCode ? ` · HTTP ${state.result.statusCode}` : ""}`;
      setTableCellColor(
        cell,
        latency > 0 ? latencyCellColor(latency) : TABLE_CELL_COLORS.failure,
      );
    } else if (state.state === "done") {
      setTableCellColor(cell, TABLE_CELL_COLORS.neutral);
    }
    return cell;
  }

  function lossCell(entryId: string): HTMLTableCellElement {
    const state = testCellState(entryId, "loss");
    const cell = textCell("—", `output-table-result-cell is-${state.state}`);
    if (state.title) cell.title = state.title;
    if (state.state === "running") cell.textContent = "测试中";
    else if (state.state === "error") cell.textContent = "失败";
    else if (state.state === "unavailable") cell.textContent = "不具备条件";
    else if (typeof state.result?.lossRate === "number" && Number.isFinite(state.result.lossRate)) {
      const rate = Math.max(0, Math.min(100, state.result.lossRate));
      const formattedRate = rate.toFixed(1).replace(/\.0$/, "");
      const attempts = state.result.lossAttempts;
      const successes = state.result.lossSuccesses;
      const sampleSummary = attempts !== undefined && successes !== undefined
        ? `（${successes}/${attempts} 次连接成功）`
        : "";
      cell.textContent = `${formattedRate}%`;
      cell.title = `丢包率：${formattedRate}%${sampleSummary}`;
      setTableCellColor(cell, lossCellColor(rate));
    } else if (state.state === "done") {
      setTableCellColor(cell, TABLE_CELL_COLORS.neutral);
    }
    return cell;
  }

  function speedCell(
    entryId: string,
    valueKey: "downloadMbps" | "downloadMaxMbps",
  ): HTMLTableCellElement {
    const state = testCellState(entryId, "bandwidth");
    const cell = textCell("—", `output-table-result-cell is-${state.state}`);
    if (state.title) cell.title = state.title;
    if (state.state === "running") cell.textContent = "测速中";
    else if (state.state === "error") cell.textContent = "失败";
    else if (state.state === "unavailable") cell.textContent = "不具备条件";
    else if (state.result) {
      const value =
        state.result[valueKey] ??
        (valueKey === "downloadMaxMbps"
          ? state.result.downloadMbps
          : undefined);
      if (value !== undefined) {
        cell.textContent = formatSpeed(value);
        cell.title = `${valueKey === "downloadMbps" ? "平均速度" : "最大速度"}：${formatSpeed(value)}`;
        const hasMeasuredSpeed = (state.result.downloadMbps ?? 0) > 0;
        setTableCellColor(
          cell,
          hasMeasuredSpeed
            ? speedCellColor(value)
            : TABLE_CELL_COLORS.zeroSpeed,
        );
      } else {
        setTableCellColor(cell, TABLE_CELL_COLORS.neutral);
      }
    }
    return cell;
  }

  function speedSamplesCell(entryId: string): HTMLTableCellElement {
    const state = testCellState(entryId, "bandwidth");
    const cell = document.createElement("td");
    cell.className = `output-table-result-cell output-table-spark-cell is-${state.state}`;
    if (state.state === "running") {
      cell.textContent = "测速中";
      return cell;
    }
    if (state.state === "error") {
      cell.textContent = "失败";
      cell.title = state.title;
      return cell;
    }
    if (state.state === "unavailable") {
      cell.textContent = "不具备条件";
      cell.title = state.title;
      return cell;
    }
    const samples = state.result?.downloadSamples ?? [];
    if (!samples.length) {
      cell.textContent = "—";
      cell.title = state.title || "没有逐秒样本";
      return cell;
    }
    const chart = document.createElement("span");
    chart.className = "speed-sparkline";
    chart.setAttribute("role", "img");
    chart.setAttribute("aria-label", "每秒下载速度趋势");
    const peak = Math.max(...samples.map((sample) => sample.mbps), 0.01);
    for (const sample of samples) {
      const bar = document.createElement("i");
      bar.className = "speed-sparkline-bar";
      bar.style.height = `${Math.max(8, (sample.mbps / peak) * 100)}%`;
      chart.append(bar);
    }
    cell.title = samples
      .map((sample) => `${sample.durationMs}ms：${formatSpeed(sample.mbps)}`)
      .join("\n");
    cell.append(chart);
    return cell;
  }

  function unlockResultCell(
    entryId: string,
    serviceId: string,
  ): HTMLTableCellElement {
    const testState = getNodeTestController()?.getResult(entryId, "unlock");
    const cell = document.createElement("td");
    cell.className = "output-table-unlock-cell";
    if (!testState) {
      cell.classList.add("is-idle");
      cell.textContent = "—";
      return cell;
    }
    if (testState.state === "running") {
      cell.classList.add("is-running");
      cell.textContent = "检测中";
      return cell;
    }
    if (testState.state === "unavailable") {
      cell.classList.add("is-unavailable");
      cell.textContent = "不具备条件";
      cell.title = testState.error ?? "不具备该项测试条件";
      return cell;
    }
    if (testState.state === "error" || !testState.result?.success) {
      cell.classList.add("is-request-failed");
      cell.textContent = "请求失败";
      cell.title = testState.error ?? testState.result?.error ?? "解锁检测失败";
      return cell;
    }
    const item = testState.result.unlock?.find(
      (result) => result.id === serviceId,
    );
    if (!item) {
      cell.classList.add("is-unknown");
      cell.textContent = "未测";
      return cell;
    }
    const region = /(?:出口)?地区\s*([A-Z]{2})\b/i
      .exec(item.detail)?.[1]
      ?.toUpperCase();
    // 送中单独使用橄榄黄；warning/partial 为待确认黄；网络请求错误用深红。
    const sentToChina =
      item.state === "senttocn" ||
      (item.state === "blocked" && /(送中|google\.cn)/i.test(item.detail));
    const stateClass =
      item.state === "unlocked"
        ? "is-unlocked"
        : item.state === "partial" || item.state === "warning"
          ? "is-partial"
          : sentToChina
            ? "is-sent-to-cn"
            : item.state === "blocked"
              ? "is-blocked"
              : item.state === "error"
                ? "is-request-failed"
                : "is-unknown";
    const label =
      item.state === "unlocked"
        ? `解锁${region ? `(${region})` : ""}`
        : item.state === "partial"
          ? "部分"
          : item.state === "warning"
            ? "待确认"
            : sentToChina
              ? "送中"
              : item.state === "blocked"
                ? "失败"
                : item.state === "error"
                  ? "请求失败"
                  : "未知";
    cell.classList.add(stateClass);
    cell.textContent = label;
    cell.title = `${item.detail}${item.statusCode ? ` · HTTP ${item.statusCode}` : ""}`;
    return cell;
  }

  function ipRiskCell(entryId: string): HTMLTableCellElement {
    const state = getNodeTestController()?.getResult(entryId, "unlock");
    const item = state?.result?.unlock?.find(
      (result) => result.id === "chatgpt",
    );
    const cell = document.createElement("td");
    cell.className = "output-table-unlock-cell";
    if (state?.state === "running") {
      cell.classList.add("is-running");
      cell.textContent = "检测中";
    } else if (state?.state === "unavailable") {
      cell.classList.add("is-unavailable");
      cell.textContent = "不具备条件";
      cell.title = state.error ?? "不具备该项测试条件";
    } else if (
      state?.state === "error" ||
      (state?.state === "done" && !state.result?.success)
    ) {
      cell.classList.add("is-request-failed");
      cell.textContent = "请求失败";
      cell.title = state.error ?? state.result?.error ?? "IP 风险检测失败";
    } else if (item?.ipRisk === "high") {
      cell.classList.add("is-blocked");
      cell.textContent = "高风险";
      cell.title = item.detail;
    } else if (item?.ipRisk === "low") {
      cell.classList.add("is-unlocked");
      cell.textContent = "低风险";
      cell.title = "OpenAI IP 接口未将出口识别为 VPN 或代理";
    } else {
      cell.classList.add(state ? "is-unknown" : "is-idle");
      cell.textContent = state ? "未知" : "未检测";
      cell.title = item?.detail ?? "随 ChatGPT 解锁检测获取 IP 风险结果";
    }
    return cell;
  }


  return { testCellState, measureCell, lossCell, speedCell, speedSamplesCell, unlockResultCell, ipRiskCell };
}
