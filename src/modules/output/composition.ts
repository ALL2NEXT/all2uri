import type { NodeRow } from "../node/api.ts";
import type { NodeTestController } from "../testing/api.ts";
import type { RegionView } from "../location/api.ts";
import { loadOutputColumnAutoFitEnabled, loadOutputColumnGroupVisibility, loadOutputColumnVisibility, loadOutputColumnWidths,
  saveOutputColumnAutoFitEnabled, saveOutputColumnGroupVisibility, saveOutputColumnVisibility, saveOutputColumnWidths,
} from "./data/preferences.ts";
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
  const outputTableColumns = createColumnProjection(getTesting, getRegions);
  const columns = createColumnVisibility(dom, loadOutputColumnVisibility(), loadOutputColumnGroupVisibility(),
    saveOutputColumnVisibility, saveOutputColumnGroupVisibility, outputTableColumns, render);
  const layout = createOutputLayout({
    dom, initialWidths: loadOutputColumnWidths(), saveOutputColumnWidths,
    initialAutoFitEnabled: loadOutputColumnAutoFitEnabled(),
    saveAutoFitEnabled: saveOutputColumnAutoFitEnabled,
    getRenderedOutputColumns: () => table.getRenderedOutputColumns(),
    getFilteredOutputEntries: getNodes,
    renderOutputTableRow: (entry, index) => table.renderOutputTableRow(entry, index),
    handleOutputTableScroll: () => table.handleOutputTableScroll(),
    scheduleOutputTableRows: () => table.scheduleOutputTableRows(),
  });
  const table = createOutputTableView({
    dom, outputTableColumns, getColumnVisibility: columns.getVisibility, applyColumnWidths: layout.applyOutputColumnWidths,
    getFilteredOutputEntries: getNodes, renderOutputFilter: render,
    hasUnlockResult: id => getTesting()?.getResult(id, "unlock")?.state === "done",
  });
  function render(updateSummary = true) {
    const entries = getNodes();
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
    getFilteredOutputEntries: getNodes,
    getFilteredOutputUris: () => getNodes()
      .map((entry) => entry.uri)
      .filter((uri): uri is string => typeof uri === "string" && uri.trim().length > 0),
    isOutputFilterActive: () => false,
    showColumnSettings: columns.renderOutputColumnVisibilityOptions,
    bind() {
      layout.bindOutputTableColumnResizers();
    },
  };
}
