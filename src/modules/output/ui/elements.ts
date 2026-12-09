import { getElement } from "../../../shared/ui/element.ts";

export function getOutputElements() {
  return {
    outputColumnVisibilityGroups: Array.from(
      document.querySelectorAll<HTMLDivElement>("[data-output-column-group]"),
    ),
    outputColumnAutoFitEnabled: getElement<HTMLInputElement>(
      "output-column-auto-fit-enabled",
    ),
    outputFilterEnabled: getElement<HTMLInputElement>("output-filter-enabled"),
    outputFilterProtocolEnabled: getElement<HTMLInputElement>("output-filter-protocol-enabled"),
    outputFilterProtocolOptions: getElement<HTMLFieldSetElement>("output-filter-protocol-options"),
    outputFilterRegionEnabled: getElement<HTMLInputElement>("output-filter-region-enabled"),
    outputFilterRegionOptions: getElement<HTMLFieldSetElement>("output-filter-region-options"),
    outputFilterRegionSearch: getElement<HTMLInputElement>("output-filter-region-search"),
    outputFilterApply: getElement<HTMLButtonElement>("output-filter-settings-apply"),
    outputTableWrap: getElement<HTMLDivElement>("output-table-wrap"),
    outputTable: getElement<HTMLTableElement>("output-table"),
    outputTableColumns: getElement<HTMLElement>("output-table-columns"),
    outputTableHead: getElement<HTMLTableSectionElement>("output-table-head"),
    outputTableBody: getElement<HTMLTableSectionElement>("output-table-body"),
    outputTableFoot: getElement<HTMLTableSectionElement>("output-table-foot"),
  };
}

export type OutputElements = ReturnType<typeof getOutputElements>;
