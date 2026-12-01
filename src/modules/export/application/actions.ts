import { invokeNative } from "../../../core/ipc/transport.ts";
import { save } from "../../../core/desktop/dialog.ts";
import { MAX_BATCH_INPUT_BYTES } from "../../../shared/model/limits.ts";
import { failureFrom } from "../../../shared/util/failure.ts";
import type { NodeRow } from "../../node/api.ts";
import { copyText } from "../data/clipboard.ts";
import { captureOutputTableSnapshot } from "../data/table-snapshot.ts";
import { buildLossyConversionLog } from "../domain/lossy-log.ts";

export interface OutputActionsDependencies {
  getFilteredOutputEntries: () => readonly NodeRow[];
  getFilteredOutputUris: () => string[];
  isOutputFilterActive: () => boolean;
  withTableForExport: <T>(capture: (table: HTMLTableElement) => T) => T | null;
  setExportInProgress: (inProgress: boolean) => void;
  showToast: (message: string, isError?: boolean) => void;
}

export function createOutputActions({
  getFilteredOutputEntries,
  getFilteredOutputUris,
  isOutputFilterActive,
  withTableForExport,
  setExportInProgress,
  showToast,
}: OutputActionsDependencies) {
  function safeFilePart(value: string): string {
    return value.replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 48) || "output";
  }

  function defaultSaveName(fileName = "all"): string {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, "0");
    return `chimera-subscriptions-${safeFilePart(fileName)}-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.txt`;
  }

  function defaultExcelSaveName(fileName = "all"): string {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, "0");
    return `all2uri-${safeFilePart(fileName)}-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.xlsx`;
  }

  function defaultPngSaveName(fileName = "all"): string {
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, "0");
    return `all2uri-table-${safeFilePart(fileName)}-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.png`;
  }

  function bytesToBase64(bytes: Uint8Array): string {
    const chunks: string[] = [];
    const chunkSize = 0x8000;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      chunks.push(
        String.fromCharCode(...bytes.subarray(offset, offset + chunkSize)),
      );
    }
    return btoa(chunks.join(""));
  }

  async function copyUris(uris: string[], label: string) {
    if (uris.length === 0) return;
    try {
      await copyText(uris.join("\n"));
      showToast(`已复制${label}的 ${uris.length} 个节点 URI`);
    } catch {
      showToast("复制失败，请手动选择文本框内容", true);
    }
  }

  async function copyFilteredOutput() {
    const uris = getFilteredOutputUris();
    await copyUris(uris, isOutputFilterActive() ? "筛选结果" : "全部输出");
  }

  async function saveUris(uris: string[], fileName: string, label: string) {
    if (uris.length === 0) return;
    try {
      const path = await save({
        defaultPath: defaultSaveName(fileName),
        filters: [{ name: "文本文件", extensions: ["txt"] }],
      });
      if (!path) return;
      await invokeNative("save_text_file", {
        path,
        content: uris.join("\n"),
      });
      showToast(`已保存${label}的 ${uris.length} 个节点 URI`);
    } catch (error) {
      showToast(failureFrom(error).message || "保存文件失败", true);
    }
  }

  async function saveFilteredOutput() {
    const uris = getFilteredOutputUris();
    const filtered = isOutputFilterActive();
    await saveUris(
      uris,
      filtered ? "filtered" : "all",
      filtered ? "筛选结果" : "全部输出",
    );
  }

  async function saveOutputTableAsExcel() {
    if (getFilteredOutputEntries().length === 0) return;

    const filtered = isOutputFilterActive();
    try {
      const path = await save({
        defaultPath: defaultExcelSaveName(filtered ? "filtered" : "all"),
        filters: [{ name: "Excel 工作簿", extensions: ["xlsx"] }],
      });
      if (!path) return;

      setExportInProgress(true);
      const snapshot = withTableForExport(captureOutputTableSnapshot);
      if (!snapshot || snapshot.rows.length === 0) return;
      const { writeOutputTableWorkbook } = await import(
        "../data/table-excel.ts"
      );
      const bytes = await writeOutputTableWorkbook(snapshot);
      if (bytes.byteLength > MAX_BATCH_INPUT_BYTES) {
        throw new Error("Excel 文件超过 64 MiB，无法保存");
      }
      await invokeNative("save_xlsx_file", {
        path,
        contentBase64: bytesToBase64(bytes),
      });
      showToast(`已保存 ${snapshot.rows.length} 个节点的 Excel 表格`);
    } catch (error) {
      showToast(failureFrom(error).message || "导出 Excel 表格失败", true);
    } finally {
      setExportInProgress(false);
    }
  }

  async function saveOutputTableAsPng() {
    if (getFilteredOutputEntries().length === 0) return;

    const filtered = isOutputFilterActive();
    try {
      const path = await save({
        defaultPath: defaultPngSaveName(filtered ? "filtered" : "all"),
        filters: [{ name: "PNG 图片", extensions: ["png"] }],
      });
      if (!path) return;

      setExportInProgress(true);
      const snapshot = withTableForExport(captureOutputTableSnapshot);
      if (!snapshot || snapshot.rows.length === 0) return;
      const { renderOutputTablePng } = await import(
        "../data/table-png.ts"
      );
      const bytes = await renderOutputTablePng(snapshot);
      if (bytes.byteLength > MAX_BATCH_INPUT_BYTES) {
        throw new Error("PNG 图片超过 64 MiB，无法保存");
      }
      await invokeNative("save_png_file", {
        path,
        contentBase64: bytesToBase64(bytes),
      });
      showToast(`已保存 ${snapshot.rows.length} 个节点的 PNG 表格图片`);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : failureFrom(error).message;
      showToast(message || "导出 PNG 表格失败", true);
    } finally {
      setExportInProgress(false);
    }
  }

  async function saveLossyConversionLog() {
    const entries = getFilteredOutputEntries().filter(
      (entry) => entry.conversionStatus === "lossy",
    );
    if (entries.length === 0) return;

    const filtered = isOutputFilterActive();
    const now = new Date();
    const pad = (value: number) => String(value).padStart(2, "0");
    const timePart = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
    try {
      const path = await save({
        defaultPath: `all2uri-lossy-conversion-${filtered ? "filtered-" : ""}${timePart}.json`,
        filters: [{ name: "JSON 文件", extensions: ["json"] }],
      });
      if (!path) return;

      setExportInProgress(true);
      const report = buildLossyConversionLog(entries, {
        scope: filtered ? "filtered" : "all",
      });
      const content = JSON.stringify(report, null, 2);
      if (new TextEncoder().encode(content).byteLength > MAX_BATCH_INPUT_BYTES)
        throw new Error("有损转换日志超过 64 MiB，无法保存");
      await invokeNative("save_diagnostics_file", { path, content });
      showToast(`已导出 ${entries.length} 个有损节点的转换日志`);
    } catch (error) {
      showToast(failureFrom(error).message || "导出有损转换日志失败", true);
    } finally {
      setExportInProgress(false);
    }
  }

  return {
    copyFilteredOutput,
    saveFilteredOutput,
    saveOutputTableAsExcel,
    saveOutputTableAsPng,
    saveLossyConversionLog,
  };
}
