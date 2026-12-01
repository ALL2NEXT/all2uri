import { OUTPUT_COLUMN_GROUPS, OUTPUT_COLUMN_GROUP_BY_KEY, type OutputColumnGroupId } from "../domain/columns.ts";
import type { OutputElements } from "./elements.ts";
import type { OutputTableColumn } from "./column.ts";

export function createColumnVisibility(
  dom: OutputElements,
  initial: Record<string, boolean>,
  saveOutputColumnVisibility: (visibility: Record<string, boolean>) => void,
  getOutputTableColumns: () => OutputTableColumn[],
  renderOutputFilter: () => void,
) {
  const outputColumnVisibility: Record<string, boolean> = { ...initial, conversionStatus: true };
  function outputColumnGroupForKey(key: string): OutputColumnGroupId {
    if (key.startsWith("service:")) return "unlock";
    return OUTPUT_COLUMN_GROUP_BY_KEY.get(key) ?? "basic";
  }

  function renderOutputColumnVisibilityOptions() {
    const columns = getOutputTableColumns();
    outputColumnVisibility.conversionStatus = true;
    const columnsByGroup = new Map<OutputColumnGroupId, OutputTableColumn[]>(
      OUTPUT_COLUMN_GROUPS.map((group) => [group.id, []]),
    );
    for (const column of columns)
      columnsByGroup.get(outputColumnGroupForKey(column.key))?.push(column);

    for (const group of OUTPUT_COLUMN_GROUPS) {
      const options = dom.outputColumnVisibilityGroups.find(
        (container) => container.dataset.outputColumnGroup === group.id,
      );
      if (!options) continue;
      const groupColumns = columnsByGroup.get(group.id) ?? [];
      const groupToggleLabel = document.createElement("label");
      groupToggleLabel.className = "settings-row output-column-master-option";
      const groupToggleText = document.createElement("span");
      groupToggleText.textContent = "全部显示";
      const groupToggle = document.createElement("input");
      groupToggle.type = "checkbox";
      groupToggle.className = "settings-toggle";
      groupToggle.disabled = groupColumns.length === 0;
      groupToggle.setAttribute("aria-label", `显示全部${group.label}列`);
      const syncGroupToggle = () => {
        const visibleCount = groupColumns.filter(
          (column) =>
            column.key === "conversionStatus" ||
            outputColumnVisibility[column.key] !== false,
        ).length;
        groupToggle.checked =
          groupColumns.length > 0 && visibleCount === groupColumns.length;
        groupToggle.indeterminate =
          visibleCount > 0 && visibleCount < groupColumns.length;
      };
      syncGroupToggle();
      groupToggle.addEventListener("change", () => {
        for (const column of groupColumns)
          outputColumnVisibility[column.key] =
            column.key === "conversionStatus" || groupToggle.checked;
        options
          .querySelectorAll<HTMLInputElement>("input[data-output-column-key]")
          .forEach((checkbox) => {
            checkbox.checked =
              checkbox.dataset.outputColumnKey === "conversionStatus" ||
              groupToggle.checked;
          });
        groupToggle.indeterminate = false;
        saveOutputColumnVisibility(outputColumnVisibility);
        renderOutputFilter();
      });
      groupToggleLabel.append(groupToggleText, groupToggle);
      const groupOptions = groupColumns.map((column) => {
        const option = document.createElement("label");
        option.className = "test-service-option";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked =
          column.key === "conversionStatus" ||
          outputColumnVisibility[column.key] !== false;
        checkbox.disabled = column.key === "conversionStatus";
        checkbox.dataset.outputColumnKey = column.key;
        checkbox.setAttribute(
          "aria-label",
          `显示${column.settingsLabel ?? column.label}列`,
        );
        checkbox.addEventListener("change", () => {
          outputColumnVisibility[column.key] = checkbox.checked;
          syncGroupToggle();
          saveOutputColumnVisibility(outputColumnVisibility);
          renderOutputFilter();
        });
        const name = document.createElement("span");
        name.textContent = column.settingsLabel ?? column.label;
        option.append(checkbox, name);
        return option;
      });
      options.replaceChildren(groupToggleLabel, ...groupOptions);
    }
  }
  return { renderOutputColumnVisibilityOptions, getVisibility: () => ({ ...outputColumnVisibility }) };
}
