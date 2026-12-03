import type { NodeRow } from "../node/api.ts";
import type { NodeTestController } from "../testing/api.ts";
import type { RegionView } from "../location/api.ts";
import { loadOutputColumnAutoFitEnabled, loadOutputColumnGroupVisibility, loadOutputColumnVisibility, loadOutputColumnWidths, loadOutputFilter, loadOutputFilterEnabled,
  saveOutputColumnAutoFitEnabled, saveOutputColumnGroupVisibility, saveOutputColumnVisibility, saveOutputColumnWidths, saveOutputFilter, saveOutputFilterEnabled,
} from "./data/preferences.ts";
import { createOutputFilter } from "./ui/filter.ts";
import { createOutputLayout } from "./ui/column-widths.ts";
import { createColumnProjection } from "./ui/columns-view.ts";
import { createColumnVisibility } from "./ui/visibility.ts";
import { createOutputTableView } from "./ui/table.ts";
import { getOutputElements } from "./ui/elements.ts";

export function mountOutput({
  getNodes, getTesting, getRegions, onRendered,
}: {
  getNodes: () => readonly NodeRow[];
  getTesting: () => NodeTestController | undefined;
  getRegions: () => RegionView;
  onRendered: () => void;
}) {
  const dom = getOutputElements();
  const filter = createOutputFilter({
    dom, getOutputEntries: getNodes, getCountryCode: id => getRegions().getCountryCode(id),
    initial: loadOutputFilter(), initialEnabled: loadOutputFilterEnabled(),
    saveOutputFilter, saveEnabled: saveOutputFilterEnabled, renderOutputFilter: render,
  });
  const outputTableColumns = createColumnProjection(getTesting, getRegions);
  const columns = createColumnVisibility(dom, loadOutputColumnVisibility(), loadOutputColumnGroupVisibility(),
    saveOutputColumnVisibility, saveOutputColumnGroupVisibility, outputTableColumns, render);
  const layout = createOutputLayout({
    dom, initialWidths: loadOutputColumnWidths(), saveOutputColumnWidths,
    initialAutoFitEnabled: loadOutputColumnAutoFitEnabled(),
    saveAutoFitEnabled: saveOutputColumnAutoFitEnabled,
    getRenderedOutputColumns: () => table.getRenderedOutputColumns(),
    getFilteredOutputEntries: filter.getFilteredOutputEntries,
    renderOutputTableRow: (entry, index) => table.renderOutputTableRow(entry, index),
    handleOutputTableScroll: () => table.handleOutputTableScroll(),
    scheduleOutputTableRows: () => table.scheduleOutputTableRows(),
  });
  const table = createOutputTableView({
    dom, outputTableColumns, getColumnVisibility: columns.getVisibility, applyColumnWidths: layout.applyOutputColumnWidths,
    getFilteredOutputEntries: filter.getFilteredOutputEntries, renderOutputFilter: render,
    hasUnlockResult: id => getTesting()?.getResult(id, "unlock")?.state === "done",
  });
  function render(updateSummary = true) {
    const entries = filter.getFilteredOutputEntries();
    const columnsChanged = table.renderOutputTableHeader();
    if (updateSummary || columnsChanged) table.renderOutputTableFooter(entries);
    table.renderOutputTableRows(true);
    dom.outputTableWrap.hidden = false;
    layout.scheduleAutoFitOutputColumnWidths();
    filter.updateSettingsSummaries();
    onRendered();
  }
  return {
    render,
    scheduleRender: table.scheduleOutputFilterRender,
    withTableForExport: table.withTableForExport,
    getFilteredOutputEntries: filter.getFilteredOutputEntries,
    getFilteredOutputUris: filter.getFilteredOutputUris,
    isOutputFilterActive: filter.isOutputFilterActive,
    isCountryFilterEnabled: filter.isCountryFilterEnabled,
    showFilterSettings: filter.renderOutputFilterSettingsOptions,
    showColumnSettings: columns.renderOutputColumnVisibilityOptions,
    bind() {
      filter.bindEvents();
      layout.bindOutputTableColumnResizers();
    },
  };
}
