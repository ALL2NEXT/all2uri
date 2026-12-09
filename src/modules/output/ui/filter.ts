import { createSettingCheckbox } from "../../../shared/ui/settings-controls.ts";
import { OUTPUT_PROTOCOLS } from "../domain/columns.ts";
import { matchesOutputFilter, type OutputFilter } from "../domain/filter.ts";
import type { OutputElements } from "./elements.ts";
import type { NodeRow } from "../../node/api.ts";

export interface OutputFilterOption<Value extends string> {
  value: Value;
  label: string;
}

export function createOutputFilter({
  dom,
  initialFilter,
  initialEnabled,
  regionOptions,
  getCountryCode,
  saveFilter,
  saveEnabled,
  onApply,
}: {
  dom: OutputElements;
  initialFilter: OutputFilter;
  initialEnabled: boolean;
  regionOptions: readonly OutputFilterOption<string>[];
  getCountryCode: (id: string) => string | null;
  saveFilter: (filter: OutputFilter) => void;
  saveEnabled: (enabled: boolean) => void;
  onApply: () => void;
}) {
  let enabled = initialEnabled;
  let filter: OutputFilter = {
    ...initialFilter,
    protocols: [...initialFilter.protocols],
    countries: [...initialFilter.countries],
  };
  let appliedEnabled = initialEnabled;
  let appliedFilter = cloneFilter(filter);
  function cloneFilter(value: OutputFilter): OutputFilter {
    return { ...value, protocols: [...value.protocols], countries: [...value.countries] };
  }

  function syncControls() {
    dom.outputFilterEnabled.checked = enabled;
    dom.outputFilterProtocolEnabled.checked = filter.protocolsEnabled;
    dom.outputFilterRegionEnabled.checked = filter.countriesEnabled;
    dom.outputFilterProtocolEnabled.disabled = !enabled;
    dom.outputFilterRegionEnabled.disabled = !enabled;
    dom.outputFilterProtocolOptions.disabled = !enabled || !filter.protocolsEnabled;
    dom.outputFilterRegionOptions.disabled = !enabled || !filter.countriesEnabled;
  }

  function renderProtocolOptions() {
    const options = OUTPUT_PROTOCOLS.map(({ value, label }) => ({ value, label }));
    dom.outputFilterProtocolOptions.replaceChildren(...options.map(({ value, label }) => {
      const option = createSettingCheckbox(label, filter.protocols.includes(value));
      option.input.value = value;
      option.input.addEventListener("change", () => {
        const selected = new Set(filter.protocols);
        if (option.input.checked) selected.add(value);
        else selected.delete(value);
        filter = { ...filter, protocols: [...selected] };
      });
      return option.label;
    }));
  }

  function renderRegionOptions() {
    const query = dom.outputFilterRegionSearch.value.trim().toLocaleLowerCase();
    const visible = regionOptions.filter(({ value, label }) =>
      !query || `${label} ${value}`.toLocaleLowerCase().includes(query));
    const options = visible.map(({ value, label }) => {
      const option = createSettingCheckbox(label, filter.countries.includes(value));
      option.input.value = value;
      option.input.addEventListener("change", () => {
        const selected = new Set(filter.countries);
        if (option.input.checked) selected.add(value);
        else selected.delete(value);
        filter = { ...filter, countries: [...selected] };
      });
      return option.label;
    });
    const empty = document.createElement("p");
    empty.className = "settings-description";
    empty.textContent = "没有匹配的国家或地区。";
    dom.outputFilterRegionOptions.replaceChildren(
      dom.outputFilterRegionSearch,
      ...options,
      ...(query && options.length === 0 ? [empty] : []),
    );
  }

  dom.outputFilterEnabled.checked = enabled;
  dom.outputFilterEnabled.addEventListener("change", () => {
    enabled = dom.outputFilterEnabled.checked;
    syncControls();
  });
  dom.outputFilterProtocolEnabled.addEventListener("change", () => {
    filter = { ...filter, protocolsEnabled: dom.outputFilterProtocolEnabled.checked };
    syncControls();
  });
  dom.outputFilterRegionEnabled.addEventListener("change", () => {
    filter = { ...filter, countriesEnabled: dom.outputFilterRegionEnabled.checked };
    syncControls();
  });
  dom.outputFilterRegionSearch.addEventListener("input", renderRegionOptions);
  dom.outputFilterApply.addEventListener("click", () => {
    appliedEnabled = enabled;
    appliedFilter = cloneFilter(filter);
    saveFilter(appliedFilter);
    saveEnabled(appliedEnabled);
    onApply();
  });

  renderProtocolOptions();
  renderRegionOptions();
  syncControls();

  return {
    filterEntries(entries: readonly NodeRow[]): readonly NodeRow[] {
      if (!appliedEnabled) return entries;
      return entries.filter(entry => matchesOutputFilter(
        entry.protocol,
        getCountryCode(entry.id),
        appliedFilter,
      ));
    },
    isActive: () => appliedEnabled &&
      (appliedFilter.protocolsEnabled || appliedFilter.countriesEnabled),
  };
}
