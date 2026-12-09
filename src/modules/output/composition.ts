import type { NodeRow } from "../node/api.ts";
import type { NodeTestController } from "../testing/api.ts";
import type { RegionView } from "../location/api.ts";
import { loadOutputColumnAutoFitEnabled, loadOutputColumnGroupVisibility, loadOutputColumnVisibility, loadOutputColumnWidths,
  loadOutputFilter, loadOutputFilterEnabled, saveOutputColumnAutoFitEnabled, saveOutputColumnGroupVisibility,
  saveOutputColumnVisibility, saveOutputColumnWidths, saveOutputFilter, saveOutputFilterEnabled,
} from "./data/preferences.ts";
import { createOutputLayout } from "./ui/column-widths.ts";
import { createColumnProjection } from "./ui/columns-view.ts";
import { createColumnVisibility } from "./ui/visibility.ts";
import { createOutputTableView } from "./ui/table.ts";
import { createOutputFilter, type OutputFilterOption } from "./ui/filter.ts";
import { getOutputElements } from "./ui/elements.ts";

export function mountOutput({
  getNodes, getTesting, getRegions, regionOptions, onRendered,
}: {
  getNodes: () => readonly NodeRow[];
  getTesting: () => NodeTestController | undefined;
  getRegions: () => RegionView;
  regionOptions: readonly OutputFilterOption<string>[];
  onRendered: () => void;
}) {
  const dom = getOutputElements();
  const filter = createOutputFilter({
    dom,
    initialFilter: loadOutputFilter(),
    initialEnabled: loadOutputFilterEnabled(),
    regionOptions,
    getCountryCode: id => getRegions().getCountryCode(id),
    saveFilter: saveOutputFilter,
    saveEnabled: saveOutputFilterEnabled,
    onApply: () => render(),
  });
  const getFilteredOutputEntries = () => filter.filterEntries(getNodes());
  const outputTableColumns = createColumnProjection(getTesting, getRegions);
  const columns = createColumnVisibility(dom, loadOutputColumnVisibility(), loadOutputColumnGroupVisibility(),
    saveOutputColumnVisibility, saveOutputColumnGroupVisibility, outputTableColumns, render);
  const layout = createOutputLayout({
    dom, initialWidths: loadOutputColumnWidths(), saveOutputColumnWidths,
    initialAutoFitEnabled: loadOutputColumnAutoFitEnabled(),
    saveAutoFitEnabled: saveOutputColumnAutoFitEnabled,
    getRenderedOutputColumns: () => table.getRenderedOutputColumns(),
    getFilteredOutputEntries,
    renderOutputTableRow: (entry, index) => table.renderOutputTableRow(entry, index),
    handleOutputTableScroll: () => table.handleOutputTableScroll(),
    scheduleOutputTableRows: () => table.scheduleOutputTableRows(),
  });
  const table = createOutputTableView({
    dom, outputTableColumns, getColumnVisibility: columns.getVisibility, applyColumnWidths: layout.applyOutputColumnWidths,
    getFilteredOutputEntries, renderOutputFilter: render,
    hasUnlockResult: id => getTesting()?.getResult(id, "unlock")?.state === "done",
  });
  function render(updateSummary = true) {
    const entries = getFilteredOutputEntries();
    const columnsChanged = table.renderOutputTableHeader();
    if (updateSummary || columnsChanged) table.renderOutputTableFooter(entries);
    table.renderOutputTableRows(true);
    dom.outputTableWrap.hidden = false;
    layout.scheduleAutoFitOutputColumnWidths();
    onRendered();
  }
  return {
    render,
    scheduleRender: table.scheduleOutputFilterRender,
    withTableForExport: table.withTableForExport,
    getOutputEntries: getNodes,
    getFilteredOutputEntries,
    getFilteredOutputUris: () => getFilteredOutputEntries()
      .map((entry) => entry.uri)
      .filter((uri): uri is string => typeof uri === "string" && uri.trim().length > 0),
    isOutputFilterActive: filter.isActive,
    showColumnSettings: columns.renderOutputColumnVisibilityOptions,
    bind() {
      layout.bindOutputTableColumnResizers();
    },
  };
}
