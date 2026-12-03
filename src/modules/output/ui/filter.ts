
import { bindSettingSwitch, createSettingCheckbox } from "../../../shared/ui/settings-controls.ts";
import { countryNameForCode, REGION_FILTER_CODES } from "../../location/api.ts";
import type { NodeRow } from "../../node/api.ts";
import { OUTPUT_PROTOCOLS } from "../domain/columns.ts";
import { matchesOutputFilter, type OutputFilter } from "../domain/filter.ts";
import type { OutputElements } from "./elements.ts";

interface OutputFilterDependencies {
  dom: OutputElements;
  getOutputEntries: () => readonly NodeRow[];
  getCountryCode: (id: string) => string | null;
  initial: OutputFilter;
  initialEnabled: boolean;
  saveOutputFilter: (filter: OutputFilter) => void;
  saveEnabled: (enabled: boolean) => void;
  renderOutputFilter: () => void;
}

export function createOutputFilter({
  dom, getOutputEntries, getCountryCode, initial, initialEnabled, saveOutputFilter, saveEnabled, renderOutputFilter,
}: OutputFilterDependencies) {
  let outputFilter = initial;
  let filterEnabled = initialEnabled;
  function getFilteredOutputEntries(): NodeRow[] {
    if (!filterEnabled) return [...getOutputEntries()];
    return getOutputEntries().filter(entry => matchesOutputFilter(entry.protocol, getCountryCode(entry.id), outputFilter));
  }

  function getFilteredOutputUris(): string[] {
    return getFilteredOutputEntries()
      .map((entry) => entry.uri)
      .filter((uri): uri is string => typeof uri === "string" && uri.trim().length > 0);
  }

  function isOutputFilterActive(): boolean {
    return filterEnabled &&
      (outputFilter.protocolsEnabled || outputFilter.countriesEnabled);
  }

  function updateSettingsSummaries() {
    dom.outputFilterProtocolSummary.textContent = !outputFilter.protocolsEnabled
      ? "未启用"
      : outputFilter.protocols.length ? `已选 ${outputFilter.protocols.length} 种协议` : "未选择协议";
    dom.outputFilterRegionSummary.textContent = !outputFilter.countriesEnabled
      ? "未启用"
      : outputFilter.countries.length ? `已选 ${outputFilter.countries.length} 个地区` : "未选择地区";
  }

  function updateOutputFilter(patch: Partial<OutputFilter>) {
    outputFilter = { ...outputFilter, ...patch };
    saveOutputFilter(outputFilter);
    updateSettingsSummaries();
    renderOutputFilter();
  }

  function renderOptions<Value extends string>(
    container: HTMLFieldSetElement,
    options: readonly { value: Value; label: string }[],
    selection: readonly Value[],
    onChange: (selected: Value[]) => void,
    searchInput?: HTMLInputElement,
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
    const renderVisibleOptions = () => {
      const query = searchInput?.value.trim().toLocaleLowerCase() ?? "";
      const visible = query
        ? items.filter((item) => `${item.label.textContent} ${item.value}`.toLocaleLowerCase().includes(query))
        : items;
      const empty = document.createElement("p");
      empty.className = "settings-description";
      empty.textContent = "没有匹配的国家或地区。";
      container.replaceChildren(
        ...(searchInput ? [searchInput] : []),
        ...visible.map((item) => item.label),
        ...(query && visible.length === 0 ? [empty] : []),
      );
    };
    if (searchInput) searchInput.oninput = renderVisibleOptions;
    renderVisibleOptions();
  }

  function renderOutputFilterSettingsOptions() {
    renderOptions(dom.outputFilterProtocolOptions, OUTPUT_PROTOCOLS, outputFilter.protocols,
      (protocols) => updateOutputFilter({ protocols }));
    const regions = REGION_FILTER_CODES.map((code) => ({ value: code, label: `${countryNameForCode(code)} · ${code}` }));
    renderOptions(dom.outputFilterRegionOptions, regions, outputFilter.countries,
      (countries) => updateOutputFilter({ countries }), dom.outputFilterRegionSearch);
    updateSettingsSummaries();
  }

  function bindEvents() {
    bindSettingSwitch(dom.outputFilterEnabled, filterEnabled, (enabled) => {
      filterEnabled = enabled;
      saveEnabled(enabled);
      renderOutputFilter();
    });
    bindSettingSwitch(dom.outputFilterProtocolEnabled, outputFilter.protocolsEnabled,
      (protocolsEnabled) => updateOutputFilter({ protocolsEnabled }));
    bindSettingSwitch(dom.outputFilterRegionEnabled, outputFilter.countriesEnabled,
      (countriesEnabled) => updateOutputFilter({ countriesEnabled }));
  }

  return {
    getFilteredOutputEntries,
    getFilteredOutputUris,
    isOutputFilterActive,
    isCountryFilterEnabled: () => filterEnabled && outputFilter.countriesEnabled,
    renderOutputFilterSettingsOptions,
    updateSettingsSummaries,
    bindEvents,
  };
}
