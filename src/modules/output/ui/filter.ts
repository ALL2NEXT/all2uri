
import { bindSettingSwitch, createSettingCheckbox } from "../../../shared/ui/settings-controls.ts";
import { countryNameForCode, UNKNOWN_REGION_CODE } from "../../location/api.ts";
import type { NodeRow } from "../../node/api.ts";
import { OUTPUT_PROTOCOLS } from "../domain/columns.ts";
import { matchesOutputFilter, type OutputFilter } from "../domain/filter.ts";
import type { OutputElements } from "./elements.ts";

interface OutputFilterDependencies {
  dom: OutputElements;
  getOutputEntries: () => readonly NodeRow[];
  getCountryCode: (id: string) => string | null;
  initial: OutputFilter;
  saveOutputFilter: (filter: OutputFilter) => void;
  renderOutputFilter: () => void;
  showToast: (message: string, isError?: boolean) => void;
}

export function createOutputFilter({
  dom, getOutputEntries, getCountryCode, initial, saveOutputFilter, renderOutputFilter, showToast,
}: OutputFilterDependencies) {
  let outputFilter = initial;
  const draft = { ...initial };
  function getFilteredOutputEntries(): NodeRow[] {
    return getOutputEntries().filter(entry => matchesOutputFilter(entry.protocol, getCountryCode(entry.id), outputFilter));
  }

  function getFilteredOutputUris(): string[] {
    return getFilteredOutputEntries()
      .map((entry) => entry.uri)
      .filter((uri): uri is string => typeof uri === "string" && uri.trim().length > 0);
  }

  function isOutputFilterActive(): boolean {
    return outputFilter.protocolsEnabled || outputFilter.countriesEnabled;
  }

  function availableOutputRegionCodes(): string[] {
    return [
      ...new Set([
        ...outputFilter.countries,
        ...draft.countries,
        ...getOutputEntries().map((entry) => getCountryCode(entry.id) ?? UNKNOWN_REGION_CODE),
      ]),
    ].sort((left, right) => {
      if (left === UNKNOWN_REGION_CODE) return 1;
      if (right === UNKNOWN_REGION_CODE) return -1;
      return countryNameForCode(left).localeCompare(countryNameForCode(right), "zh-CN");
    });
  }

  function updateSettingsSummaries() {
    dom.outputFilterProtocolSummary.textContent = !draft.protocolsEnabled
      ? "未启用"
      : draft.protocols.length ? `已选 ${draft.protocols.length} 种协议` : "未选择协议";
    dom.outputFilterRegionSummary.textContent = !draft.countriesEnabled
      ? "未启用"
      : draft.countries.length ? `已选 ${draft.countries.length} 个地区` : "未选择地区";
  }

  function updateDraft(patch: Partial<OutputFilter>) {
    Object.assign(draft, patch);
    updateSettingsSummaries();
    dom.outputFilterFeedback.textContent = "";
  }

  function renderOptions<Value extends string>(
    container: HTMLFieldSetElement,
    options: readonly { value: Value; label: string }[],
    selection: readonly Value[],
    onChange: (selected: Value[]) => void,
  ) {
    const items = options.map((item) => {
      const { label, input } = createSettingCheckbox(item.label, selection.includes(item.value));
      input.value = item.value;
      return { label, input, value: item.value };
    });
    for (const { input } of items) {
      input.addEventListener("change", () => {
        onChange(items.filter((item) => item.input.checked).map((item) => item.value));
      });
    }
    container.replaceChildren(...items.map((item) => item.label));
  }

  function renderOutputFilterSettingsOptions() {
    renderOptions(dom.outputFilterProtocolOptions, OUTPUT_PROTOCOLS, draft.protocols,
      (protocols) => updateDraft({ protocols }));
    const regionCodes = availableOutputRegionCodes();
    const regions = regionCodes.map((code) => ({ value: code, label: `${countryNameForCode(code)} · ${code}` }));
    renderOptions(dom.outputFilterRegionOptions, regions, draft.countries, (countries) => updateDraft({ countries }));
    if (!regionCodes.length) {
      const empty = document.createElement("p");
      empty.className = "settings-description";
      empty.textContent = "完成节点转换后，这里会显示识别到的地区。";
      dom.outputFilterRegionOptions.append(empty);
    }
    dom.outputFilterFeedback.textContent = "";
    updateSettingsSummaries();
  }

  function applyOutputFilter() {
    outputFilter = { ...draft };
    saveOutputFilter(outputFilter);
    renderOutputFilter();
    dom.outputFilterFeedback.textContent = "筛选已应用";
    showToast("筛选已应用");
  }

  function bindEvents() {
    dom.outputFilterApplyButton.addEventListener("click", applyOutputFilter);
    dom.outputFilterSettingsApply.addEventListener("click", applyOutputFilter);
    bindSettingSwitch(dom.outputFilterProtocolEnabled, draft.protocolsEnabled,
      (protocolsEnabled) => updateDraft({ protocolsEnabled }));
    bindSettingSwitch(dom.outputFilterRegionEnabled, draft.countriesEnabled,
      (countriesEnabled) => updateDraft({ countriesEnabled }));
  }

  return {
    getFilteredOutputEntries,
    getFilteredOutputUris,
    isOutputFilterActive,
    isCountryFilterEnabled: () => outputFilter.countriesEnabled,
    renderOutputFilterSettingsOptions,
    updateSettingsSummaries,
    bindEvents,
  };
}
