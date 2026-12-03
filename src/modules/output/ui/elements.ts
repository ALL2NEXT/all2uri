import { getElement } from "../../../shared/ui/element.ts";

export function getOutputElements() {
  return {
    outputColumnVisibilityGroups: Array.from(
      document.querySelectorAll<HTMLDivElement>("[data-output-column-group]"),
    ),
    outputColumnAutoFitButton: getElement<HTMLButtonElement>(
      "output-column-auto-fit-button",
    ),
    outputTableWrap: getElement<HTMLDivElement>("output-table-wrap"),
    outputTable: getElement<HTMLTableElement>("output-table"),
    outputTableColumns: getElement<HTMLElement>("output-table-columns"),
    outputTableHead: getElement<HTMLTableSectionElement>("output-table-head"),
    outputTableBody: getElement<HTMLTableSectionElement>("output-table-body"),
    outputTableFoot: getElement<HTMLTableSectionElement>("output-table-foot"),
    outputFilterApplyButton: getElement<HTMLButtonElement>(
      "output-filter-apply-button",
    ),
    outputFilterSettingsApply: getElement<HTMLButtonElement>("output-filter-settings-apply"),
    outputFilterFeedback: getElement("output-filter-feedback"),
    outputFilterProtocolEnabled: getElement<HTMLInputElement>(
      "output-filter-protocol-enabled",
    ),
    outputFilterProtocolOptions: getElement<HTMLFieldSetElement>(
      "output-filter-protocol-options",
    ),
    outputFilterProtocolSummary: getElement<HTMLSpanElement>(
      "output-filter-protocol-summary",
    ),
    outputFilterRegionEnabled: getElement<HTMLInputElement>(
      "output-filter-region-enabled",
    ),
    outputFilterRegionOptions: getElement<HTMLFieldSetElement>(
      "output-filter-region-options",
    ),
    outputFilterRegionSummary: getElement<HTMLSpanElement>(
      "output-filter-region-summary",
    ),
  };
}

export type OutputElements = ReturnType<typeof getOutputElements>;
