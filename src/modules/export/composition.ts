import { createOutputActions, type OutputActionsDependencies } from "./application/actions.ts";
import { getExportElements } from "./ui/elements.ts";

export function mountExport(options: Omit<OutputActionsDependencies, "setExportInProgress">) {
  const dom = getExportElements();
  let exporting = false;
  function refreshButtons() {
    const entries = options.getFilteredOutputEntries();
    const hasUris = entries.some(entry => !!entry.uri?.trim());
    dom.copyButton.disabled = !hasUris;
    dom.saveButton.disabled = !hasUris;
    dom.exportTableButton.disabled = exporting || !entries.length;
    dom.exportTablePngButton.disabled = exporting || !entries.length;
    dom.exportLossyLogButton.disabled = exporting || !entries.some(entry => entry.conversionStatus === "lossy");
  }
  const actions = createOutputActions({
    ...options,
    setExportInProgress(inProgress) {
      exporting = inProgress;
      refreshButtons();
    },
  });
  dom.copyButton.addEventListener("click", () => void actions.copyFilteredOutput());
  dom.saveButton.addEventListener("click", () => void actions.saveFilteredOutput());
  dom.exportTableButton.addEventListener("click", () => void actions.saveOutputTableAsExcel());
  dom.exportTablePngButton.addEventListener("click", () => void actions.saveOutputTableAsPng());
  dom.exportLossyLogButton.addEventListener("click", () => void actions.saveLossyConversionLog());
  return { refreshButtons };
}
