import type { NodeTestKind } from "../../../shared/model/native-contracts.ts";
import { getElement } from "../../../shared/ui/element.ts";
import { createTestScheduler, type ExecuteTest } from "../application/scheduler.ts";
import type { NodeTestEntry } from "../domain/model.ts";
import { kindLabel } from "../domain/presentation.ts";
import { testEnabled } from "../domain/plans.ts";
import { TEST_KINDS, UNLOCK_SERVICES, type TestSettings } from "../domain/settings.ts";
import { bindTestSettings } from "./settings.ts";

export interface NodeTestUiOptions {
  getEntries: () => readonly NodeTestEntry[];
  onResultsChanged: (entryId?: string, kind?: NodeTestKind) => void;
  onTestStarted: (kind: NodeTestKind) => void;
  onTestProgress: (done: number, total: number, label: string) => void;
}

export function initNodeTestUi(
  options: NodeTestUiOptions,
  initial: TestSettings,
  saveSettings: (settings: TestSettings) => void,
  execute: ExecuteTest,
) {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-node-test-kind]"));
  const status = getElement<HTMLSpanElement>("node-test-status");
  const scheduler = createTestScheduler(execute);
  const setStatus = (text: string) => { status.textContent = text; };
  let settings = initial;
  const { readSettings } = bindTestSettings(initial, next => {
    settings = next;
    saveSettings(settings);
    refreshButtons(options.getEntries().length > 0);
    options.onResultsChanged();
  }, setStatus);

  function refreshButtons(enabled: boolean): void {
    for (const button of buttons) {
      button.disabled = !enabled || scheduler.isRunning() ||
        !testEnabled(button.dataset.nodeTestKind ?? "", settings);
    }
  }

  async function run(kind: NodeTestKind): Promise<void> {
    const entries = options.getEntries();
    settings = readSettings();
    const label = kindLabel(kind);
    const result = await scheduler.run(kind, entries, settings, {
      onStarted() {
        saveSettings(settings);
        options.onTestStarted(kind);
        refreshButtons(true);
        setStatus("");
      },
      onProgress(done, entryId) {
        options.onTestProgress(done, entries.length, `正在测试 ${label}`);
        options.onResultsChanged(entryId, entryId === undefined ? undefined : kind);
      },
    });
    if (!result) return;
    refreshButtons(options.getEntries().length > 0);
    options.onTestProgress(entries.length, entries.length, `${label} 测试完成`);
    setStatus(`测试完成：成功 ${result.succeeded}，失败 ${result.failed}，不具备条件 ${result.unavailable}`);
    options.onResultsChanged();
  }

  for (const button of buttons) {
    const kind = button.dataset.nodeTestKind as NodeTestKind | undefined;
    if (kind && TEST_KINDS.includes(kind)) button.addEventListener("click", () => void run(kind));
  }
  refreshButtons(options.getEntries().length > 0);

  return {
    getResult: scheduler.getResult,
    isRunning: scheduler.isRunning,
    clearResults: scheduler.clearResults,
    refreshButtons,
    getLinkDetectionSettings: () => {
      const { entryIpEnabled, entryRegionEnabled, entryTypeEnabled, exitIpEnabled, exitRegionEnabled, exitTypeEnabled } = settings;
      return { entryIpEnabled, entryRegionEnabled, entryTypeEnabled, exitIpEnabled, exitRegionEnabled, exitTypeEnabled };
    },
    getUnlockServices: () => settings.unlockTestIds
      .flatMap(id => UNLOCK_SERVICES.filter(service => service.id === id).map(service => ({ ...service }))),
  };
}
