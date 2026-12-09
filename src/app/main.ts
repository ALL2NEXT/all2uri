import { encodeProxyNode } from "../modules/conversion/api.ts";
import { createConversionRunner, mountConversion } from "../modules/conversion/composition.ts";
import { mountExport } from "../modules/export/composition.ts";
import { mountImport } from "../modules/import/composition.ts";
import { countryNameForCode, REGION_FILTER_CODES, UNKNOWN_REGION_CODE, type RegionView } from "../modules/location/api.ts";
import { mountLocation } from "../modules/location/composition.ts";
import { createNodeCollection } from "../modules/node/api.ts";
import { prepareNodeMaintenance } from "../modules/node/composition.ts";
import { prepareRename } from "../modules/rename/composition.ts";
import { mountOutput } from "../modules/output/composition.ts";
import { mountSettings } from "../modules/settings/composition.ts";
import { mountSubscription } from "../modules/subscription/composition.ts";
import { mountTesting } from "../modules/testing/composition.ts";
import { createStatusUi } from "./ui/status.ts";
import { mountWorkspace } from "./ui/workspace.ts";

function mountApp() {
  const nodes = createNodeCollection();
  // Cleaning reads the legacy bandwidth threshold before testing upgrades its stored schema.
  const mountMaintenance = prepareNodeMaintenance();
  const mountRename = prepareRename();
  const status = createStatusUi(isRunning);
  const runner = createConversionRunner(
    () => new Worker(new URL("../workers/conversion.worker.ts", import.meta.url), { type: "module" }),
  );
  const subscriptions = mountSubscription({
    ...status,
    shouldRetryContent: runner.shouldRetryContent,
  });
  const input = mountImport({
    ...status, isRunning,
    onConvert: () => { void conversion.startConversion(); },
  });
  const regionFilterOptions = REGION_FILTER_CODES.map((code) => ({
    value: code,
    label: `${countryNameForCode(code)} · ${code}`,
  }));

  const output = mountOutput({
    getNodes: nodes.list,
    getTesting: () => testing,
    getRegions: (): RegionView => regions,
    regionOptions: regionFilterOptions,
    onRendered: refreshResultControls,
  });
  const testing: ReturnType<typeof mountTesting> = mountTesting({
    getEntries: output.getFilteredOutputEntries,
    onResultsChanged: (id, kinds) => {
      output.scheduleRender();
      maintenance.refreshButtons();
      if (id) {
        for (const kind of kinds ?? []) regions.queueDetectedIpRegionLookups(id, kind);
      }
      rename.refresh();
    },
    onTestStarted: () => {
      output.scheduleRender();
      maintenance.refreshButtons();
      rename.refresh();
    },
    onTestProgress: status.updateNodeTestProgress,
  });
  const regions = mountLocation({
    getOutputEntries: nodes.list,
    testing,
    isRunning,
    renderOutputFilter: output.render,
    scheduleOutputFilterRender: output.scheduleRender,
    appendLog: status.appendLog,
    showToast: status.showToast,
  });
  const maintenance = mountMaintenance({
    nodes, testing, isRunning,
    isRegionLookupRunning: regions.isLookupRunning,
    getOutputEntries: output.getOutputEntries,
    getCountryCode: (id) => regions.getCountryCode(id) ?? UNKNOWN_REGION_CODE,
    regionOptions: regionFilterOptions,
    renderOutput: output.render,
    showToast: status.showToast,
  });
  const exporter = mountExport({ ...output, showToast: status.showToast });
  const conversion = mountConversion({
    ...status,
    readImportInput: input.readImportInput,
    isRemoteEnabled: subscriptions.preferences.isEnabled,
    readRemoteSettings: subscriptions.preferences.read,
    fetcher: subscriptions.fetcher,
    convert: runner.convert,
    onConversionReset() {
      nodes.replace([]);
      regions.resetLookupState();
    },
    onConversionResult(rows) {
      testing.clearResults();
      nodes.replace(rows);
      output.render();
      void regions.enrichOutputRegions();
    },
    setBusy(busy) {
      input.setDisabled(busy);
      subscriptions.preferences.setDisabled(busy);
      conversion.refreshButton(busy);
      regions.refreshInputs(busy);
      maintenance.refreshButtons();
      rename.refresh();
      status.setProcessingStatus(busy ? "处理中" : "已完成", busy ? "running" : "done");
    },
    onRunningChange: output.render,
  });

  const rename = mountRename({
    nodes, testing, regions,
    encode: (node) => {
      const { uri, status: conversionStatus, diagnostics } = encodeProxyNode(node);
      return { uri, conversionStatus, conversionDiagnostics: diagnostics };
    },
    isConversionRunning: isRunning,
    getFilteredOutputEntries: output.getFilteredOutputEntries,
    renderOutput: output.render,
    showToast: status.showToast,
  });

  function isRunning(): boolean {
    return conversion.isRunning();
  }

  function refreshResultControls() {
    testing.refreshButtons();
    regions.refreshInputs(isRunning());
    exporter.refreshButtons();
    maintenance.refreshButtons();
    rename.refresh();
  }

  mountSettings(() => {
    output.showColumnSettings();
  }, (category) => {
    if (category === "remote-fetch") subscriptions.preferences.setRequestCount(input.countRemoteRequests());
  });
  output.render();
  output.bind();
  mountWorkspace();
}

mountApp();
