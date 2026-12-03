
import { bindSettingsSelectAll, createSettingCheckbox } from "../../../shared/ui/settings-controls.ts";
import { createSettingSelectionGroup } from "../../../shared/ui/settings-selection.ts";
import { UNLOCK_SERVICE_GROUPS } from "../../testing/api.ts";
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
  function groupFor(key: string): OutputColumnGroupId {
    return OUTPUT_COLUMN_GROUP_BY_KEY.get(key) ?? "basic";
  }

  function commitVisibility() {
    saveOutputColumnVisibility(outputColumnVisibility);
    renderOutputFilter();
  }

  function renderOutputColumnVisibilityOptions() {
    const columns = getOutputTableColumns().filter((column) => !column.key.startsWith("service:"));
    for (const group of OUTPUT_COLUMN_GROUPS) {
      const container = dom.outputColumnVisibilityGroups.find(
        (element) => element.dataset.outputColumnGroup === group.id,
      );
      if (!container) continue;
      if (group.id === "unlock") {
        container.replaceChildren(...UNLOCK_SERVICE_GROUPS.map(({ id, title, services }) => {
          const items = services.map((service) => ({
            value: `service:${service.id}`,
            title: service.name,
            icon: `/icons/services/${service.id}.svg`,
          }));
          const initial = items.filter((item) => outputColumnVisibility[item.value] !== false).map((item) => item.value);
          return createSettingSelectionGroup(`output-unlock-group-${id}`, title, items, initial, (selected) => {
            for (const { value } of items) outputColumnVisibility[value] = selected.includes(value);
            commitVisibility();
          }, "h5");
        }));
        continue;
      }
      const { label, input: master } = createSettingCheckbox("全部显示", false);
      label.classList.add("settings-master-option");
      master.setAttribute("aria-label", `显示全部${group.label}列`);

      const groupOptions = columns.filter((column) => groupFor(column.key) === group.id).map((column) => {
        const name = column.settingsLabel ?? column.label;
        const option = createSettingCheckbox(name, outputColumnVisibility[column.key] !== false);
        option.input.disabled = column.key === "conversionStatus";
        option.input.setAttribute("aria-label", `显示${name}列`);
        return { ...option, key: column.key };
      });

      bindSettingsSelectAll(master, groupOptions.filter((option) => !option.input.disabled).map((option) => option.input), () => {
        for (const option of groupOptions) outputColumnVisibility[option.key] = option.input.checked;
        commitVisibility();
      });
      container.replaceChildren(label, ...groupOptions.map((option) => option.label));
    }
  }
  return { renderOutputColumnVisibilityOptions, getVisibility: () => ({ ...outputColumnVisibility }) };
}
