import { getElement } from "../../../shared/ui/element.ts";

export function getExportElements() {
  return {
    copyButton: getElement<HTMLButtonElement>("copy-button"),
    exportTableButton: getElement<HTMLButtonElement>("export-table-button"),
    exportTablePngButton: getElement<HTMLButtonElement>(
      "export-table-png-button",
    ),
    exportRunLogButton: getElement<HTMLButtonElement>("export-run-log-button"),
    exportLossyLogButton: getElement<HTMLButtonElement>("export-lossy-log-button"),
    saveButton: getElement<HTMLButtonElement>("save-button"),
  };
}

export type ExportElements = ReturnType<typeof getExportElements>;
