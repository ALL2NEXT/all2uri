import { REGION_LOOKUP_OPTIONS, type RegionLookupMethod } from "../domain/region.ts";
import type { NodeRow } from "../../node/api.ts";
import type { NodeTestController } from "../../testing/api.ts";
import { failureFrom } from "../../../shared/util/failure.ts";
import { MIN_REGION_LOOKUP_CONCURRENCY, type RegionSettings } from "../domain/preferences.ts";
import { createRegionLookup, type QueryRegions } from "../application/service.ts";
import type { LocationElements } from "./elements.ts";

export interface RegionPanelOptions {
  dom: LocationElements;
  getOutputEntries: () => readonly NodeRow[];
  testing: NodeTestController;
  isRunning: () => boolean;
  isCountryFilterEnabled: () => boolean;
  renderOutputFilter: (updateSummary?: boolean) => void;
  scheduleOutputFilterRender: () => void;
  appendLog: (message: string, isError?: boolean) => void;
  showToast: (message: string, isError?: boolean) => void;
}

interface Dependencies {
  initialSettings: RegionSettings;
  query: QueryRegions;
  selectDatabase: () => Promise<string | null>;
  saveEntryRegionMethods: (methods: RegionLookupMethod[]) => void;
  saveExitRegionMethods: (methods: RegionLookupMethod[]) => void;
  saveEntryRegionConcurrency: (concurrency: number) => void;
  saveExitRegionConcurrency: (concurrency: number) => void;
  saveEntryGeoIpDatabasePath: (path: string) => void;
  saveExitGeoIpDatabasePath: (path: string) => void;
}

export function mountRegionPanel({
  dom, getOutputEntries, testing, isRunning, isCountryFilterEnabled, renderOutputFilter,
  scheduleOutputFilterRender, appendLog, showToast,
}: RegionPanelOptions, {
  initialSettings, query, selectDatabase, saveEntryRegionMethods, saveExitRegionMethods,
  saveEntryRegionConcurrency, saveExitRegionConcurrency, saveEntryGeoIpDatabasePath, saveExitGeoIpDatabasePath,
}: Dependencies) {
  let entryRegionMethods = initialSettings.entryMethods;
  let entryRegionConcurrency = initialSettings.entryConcurrency;
  let exitRegionMethods = initialSettings.exitMethods;
  let exitRegionConcurrency = initialSettings.exitConcurrency;
  let entryGeoIpDatabasePath = initialSettings.entryGeoIpDatabasePath;
  let exitGeoIpDatabasePath = initialSettings.exitGeoIpDatabasePath;

  const lookup = createRegionLookup({
    getOutputEntries, testing, query, appendLog,
    onNodesChanged: () => renderOutputFilter(isCountryFilterEnabled()),
    onIpChanged: scheduleOutputFilterRender,
    getSettings: () => ({
      entryMethods: entryRegionMethods, exitMethods: exitRegionMethods,
      entryConcurrency: entryRegionConcurrency, exitConcurrency: exitRegionConcurrency,
      entryGeoIpDatabasePath, exitGeoIpDatabasePath,
    }),
  });
  const { enrichOutputRegions, queueDetectedIpRegionLookups } = lookup;

  function renderRegionLookupOptions(
    container: HTMLDivElement,
    methods: RegionLookupMethod[],
    availableOptions: typeof REGION_LOOKUP_OPTIONS,
    updateMethods: (methods: RegionLookupMethod[]) => void,
  ) {
    container.replaceChildren();
    const orderedOptions = [
      ...methods
        .map(
          (method) =>
            availableOptions.find((option) => option.value === method)!,
        )
        .filter(Boolean),
      ...availableOptions.filter((option) => !methods.includes(option.value)),
    ];
    for (const option of orderedOptions) {
      const priority = methods.indexOf(option.value);
      const row = document.createElement("div");
      row.className = "region-lookup-method-row";

      const label = document.createElement("label");
      label.className = "region-lookup-method-label";
      label.title = option.description;

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "settings-checkbox";
      checkbox.checked = priority >= 0;
      checkbox.setAttribute("aria-label", option.title);
      checkbox.addEventListener("change", () => {
        updateMethods(
          checkbox.checked
            ? [...methods, option.value]
            : methods.filter((method) => method !== option.value),
        );
      });

      const title = document.createElement("span");
      title.textContent = option.title;
      label.append(checkbox, title);

      const priorityLabel = document.createElement("span");
      priorityLabel.className = "region-lookup-priority";
      priorityLabel.textContent = priority >= 0 ? String(priority + 1) : "–";

      const moveUp = document.createElement("button");
      moveUp.className = "settings-link-button";
      moveUp.type = "button";
      moveUp.textContent = "↑";
      moveUp.disabled = priority <= 0;
      moveUp.setAttribute("aria-label", `提高${option.title}优先级`);
      moveUp.addEventListener("click", () => {
        if (priority <= 0) return;
        const reordered = [...methods];
        [reordered[priority - 1], reordered[priority]] = [
          reordered[priority],
          reordered[priority - 1],
        ];
        updateMethods(reordered);
      });

      const moveDown = document.createElement("button");
      moveDown.className = "settings-link-button";
      moveDown.type = "button";
      moveDown.textContent = "↓";
      moveDown.disabled = priority < 0 || priority >= methods.length - 1;
      moveDown.setAttribute("aria-label", `降低${option.title}优先级`);
      moveDown.addEventListener("click", () => {
        if (priority < 0 || priority >= methods.length - 1) return;
        const reordered = [...methods];
        [reordered[priority], reordered[priority + 1]] = [
          reordered[priority + 1],
          reordered[priority],
        ];
        updateMethods(reordered);
      });

      const controls = document.createElement("div");
      controls.className = "region-lookup-order-controls";
      controls.append(priorityLabel, moveUp, moveDown);
      row.append(label, controls);
      container.append(row);
    }
  }

  function updateEntryRegionMethods(methods: RegionLookupMethod[]) {
    entryRegionMethods = [...new Set(methods)];
    saveEntryRegionMethods(entryRegionMethods);
    renderEntryRegionSettings();
    queueDetectedIpRegionLookups();
    if (!isRunning() && getOutputEntries().length > 0) {
      void enrichOutputRegions();
    }
  }

  function updateExitRegionMethods(methods: RegionLookupMethod[]) {
    exitRegionMethods = [
      ...new Set(methods.filter((method) => method !== "NODE_NAME")),
    ];
    saveExitRegionMethods(exitRegionMethods);
    renderExitRegionSettings();
    queueDetectedIpRegionLookups();
    renderOutputFilter();
  }

  function renderEntryRegionSettings() {
    renderRegionLookupOptions(
      dom.entryRegionMethods,
      entryRegionMethods,
      REGION_LOOKUP_OPTIONS,
      updateEntryRegionMethods,
    );
    const databaseName = entryGeoIpDatabasePath.split(/[\\/]/).pop();
    dom.entryGeoIpDatabaseName.textContent = databaseName || "内置 geoip.dat";
    dom.entryGeoIpDatabaseName.title =
      entryGeoIpDatabasePath || "自动使用安装包内置数据库";
    dom.clearEntryGeoIpDatabaseButton.disabled = !entryGeoIpDatabasePath;
    dom.entryRegionConcurrency.value = String(entryRegionConcurrency);
  }

  function renderExitRegionSettings() {
    const methods = REGION_LOOKUP_OPTIONS.filter(
      (option) => option.value !== "NODE_NAME",
    );
    renderRegionLookupOptions(
      dom.exitRegionMethods,
      exitRegionMethods,
      methods,
      updateExitRegionMethods,
    );
    const databaseName = exitGeoIpDatabasePath.split(/[\\/]/).pop();
    dom.exitGeoIpDatabaseName.textContent = databaseName || "内置 geoip.dat";
    dom.exitGeoIpDatabaseName.title =
      exitGeoIpDatabasePath || "自动使用安装包内置数据库";
    dom.clearExitGeoIpDatabaseButton.disabled = !exitGeoIpDatabasePath;
    dom.exitRegionConcurrency.value = String(exitRegionConcurrency);
  }

  function renderLinkRegionSettings() {
    renderEntryRegionSettings();
    renderExitRegionSettings();
  }

  function updateEntryRegionConcurrency() {
    const value = dom.entryRegionConcurrency.valueAsNumber;
    if (!Number.isInteger(value) || value < MIN_REGION_LOOKUP_CONCURRENCY) {
      dom.entryRegionConcurrency.value = String(entryRegionConcurrency);
      return;
    }
    if (entryRegionConcurrency === value) return;
    entryRegionConcurrency = value;
    saveEntryRegionConcurrency(entryRegionConcurrency);
    queueDetectedIpRegionLookups();
    if (!isRunning() && getOutputEntries().length > 0) {
      void enrichOutputRegions();
    }
  }

  function updateExitRegionConcurrency() {
    const value = dom.exitRegionConcurrency.valueAsNumber;
    if (!Number.isInteger(value) || value < MIN_REGION_LOOKUP_CONCURRENCY) {
      dom.exitRegionConcurrency.value = String(exitRegionConcurrency);
      return;
    }
    if (exitRegionConcurrency === value) return;
    exitRegionConcurrency = value;
    saveExitRegionConcurrency(exitRegionConcurrency);
    queueDetectedIpRegionLookups();
    renderOutputFilter();
  }

  async function chooseEntryGeoIpDatabase() {
    try {
      const selected = await selectDatabase();
      if (typeof selected !== "string") return;
      entryGeoIpDatabasePath = selected;
      saveEntryGeoIpDatabasePath(entryGeoIpDatabasePath);
      renderEntryRegionSettings();
      queueDetectedIpRegionLookups();
      if (!isRunning() && getOutputEntries().length > 0) {
          void enrichOutputRegions();
      }
      renderOutputFilter();
    } catch (error) {
      showToast(failureFrom(error).message || "选择 GeoIP 数据库失败", true);
    }
  }

  async function chooseExitGeoIpDatabase() {
    try {
      const selected = await selectDatabase();
      if (typeof selected !== "string") return;
      exitGeoIpDatabasePath = selected;
      saveExitGeoIpDatabasePath(exitGeoIpDatabasePath);
      renderExitRegionSettings();
      queueDetectedIpRegionLookups();
      renderOutputFilter();
    } catch (error) {
      showToast(failureFrom(error).message || "选择 GeoIP 数据库失败", true);
    }
  }

  function clearEntryGeoIpDatabase() {
    entryGeoIpDatabasePath = "";
    saveEntryGeoIpDatabasePath(entryGeoIpDatabasePath);
    renderEntryRegionSettings();
    queueDetectedIpRegionLookups();
    if (!isRunning() && getOutputEntries().length > 0) {
      void enrichOutputRegions();
    }
    renderOutputFilter();
  }

  function clearExitGeoIpDatabase() {
    exitGeoIpDatabasePath = "";
    saveExitGeoIpDatabasePath(exitGeoIpDatabasePath);
    renderExitRegionSettings();
    queueDetectedIpRegionLookups();
    renderOutputFilter();
  }


  dom.entryRegionConcurrency.addEventListener("change", updateEntryRegionConcurrency);
  dom.exitRegionConcurrency.addEventListener("change", updateExitRegionConcurrency);
  dom.chooseEntryGeoIpDatabaseButton.addEventListener("click", () => void chooseEntryGeoIpDatabase());
  dom.chooseExitGeoIpDatabaseButton.addEventListener("click", () => void chooseExitGeoIpDatabase());
  dom.clearEntryGeoIpDatabaseButton.addEventListener("click", clearEntryGeoIpDatabase);
  dom.clearExitGeoIpDatabaseButton.addEventListener("click", clearExitGeoIpDatabase);
  renderLinkRegionSettings();

  return {
    ...lookup,
    refreshInputs(conversionRunning: boolean) {
      const disabled = conversionRunning || lookup.isLookupRunning();
      dom.entryRegionConcurrency.disabled = disabled;
      dom.exitRegionConcurrency.disabled = disabled;
    },
  };
}
