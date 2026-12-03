
import { createSettingCheckbox } from "../../../shared/ui/settings-controls.ts";
import { createSettingSelectionGroup } from "../../../shared/ui/settings-selection.ts";
import { UNLOCK_SERVICE_GROUPS } from "../../testing/api.ts";
import { OUTPUT_COLUMN_GROUPS, OUTPUT_COLUMN_GROUP_BY_KEY, type OutputColumnGroupId } from "../domain/columns.ts";
import type { OutputElements } from "./elements.ts";
import type { OutputTableColumn } from "./column.ts";

export function createColumnVisibility(
  dom: OutputElements,
  initial: Record<string, boolean>,
  initialGroupVisibility: Record<string, boolean>,
  saveOutputColumnVisibility: (visibility: Record<string, boolean>) => void,
  saveOutputColumnGroupVisibility: (visibility: Record<string, boolean>) => void,
  getOutputTableColumns: () => OutputTableColumn[],
  renderOutputFilter: () => void,
) {
  const outputColumnVisibility: Record<string, boolean> = { ...initial, conversionStatus: true };
  const outputColumnGroupVisibility = { ...initialGroupVisibility };
  function groupFor(key: string): OutputColumnGroupId {
    if (key.startsWith("service:")) return "unlock";
    return OUTPUT_COLUMN_GROUP_BY_KEY.get(key) ?? "basic";
  }

  function commitVisibility() {
    saveOutputColumnVisibility(outputColumnVisibility);
    renderOutputFilter();
  }

  function getTableVisibility() {
    const visibility = { ...outputColumnVisibility };
    for (const column of getOutputTableColumns()) {
      if (outputColumnGroupVisibility[groupFor(column.key)] === false)
        visibility[column.key] = false;
    }
    return visibility;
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
      const groupOptions = columns.filter((column) => groupFor(column.key) === group.id).map((column) => {
        const name = column.settingsLabel ?? column.label;
        const option = createSettingCheckbox(name, outputColumnVisibility[column.key] !== false);
        option.input.disabled = column.key === "conversionStatus";
        option.input.setAttribute("aria-label", `显示${name}列`);
        return { ...option, key: column.key };
      });

      const toggleHost = container.closest(".settings-page-group")?.querySelector<HTMLElement>("[data-output-column-toggle]");
      if (!toggleHost) continue;
      const toggle = document.createElement("input");
      toggle.type = "checkbox";
      toggle.className = "settings-switch settings-column-group-toggle";
      toggle.setAttribute("role", "switch");
      toggle.setAttribute("aria-label", `在结果列表显示${group.label}`);
      toggle.title = `在结果列表显示${group.label}`;
      toggle.checked = outputColumnGroupVisibility[group.id] !== false;
      toggle.addEventListener("change", () => {
        outputColumnGroupVisibility[group.id] = toggle.checked;
        saveOutputColumnGroupVisibility(outputColumnGroupVisibility);
        renderOutputFilter();
      });
      for (const option of groupOptions) {
        option.input.addEventListener("change", () => {
          outputColumnVisibility[option.key] = option.input.checked;
          commitVisibility();
        });
      }
      toggleHost.replaceChildren(toggle);
      container.replaceChildren(...groupOptions.map((option) => option.label));
    }
  }
  return { renderOutputColumnVisibilityOptions, getVisibility: getTableVisibility };
}
