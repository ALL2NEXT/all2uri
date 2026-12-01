import type { NodeTestKind, NodeTestRequest, NodeTestResponse } from "../../../shared/model/native-contracts.ts";
import { runWithConcurrency } from "../../../shared/util/pool.ts";
import type { NodeTestEntry, NodeTestResultState } from "../domain/model.ts";
import { testConcurrency, testEnabled, testParameters } from "../domain/plans.ts";
import type { TestSettings } from "../domain/settings.ts";
import { assessNodeTestReadiness } from "./readiness.ts";

export type ExecuteTest = (request: NodeTestRequest) => Promise<NodeTestResponse>;

export function createTestScheduler(execute: ExecuteTest) {
  const results = new Map<string, Map<NodeTestKind, NodeTestResultState>>();
  let running = false;
  let generation = 0;

  function setResult(id: string, kind: NodeTestKind, value: NodeTestResultState) {
    const states = results.get(id) ?? new Map();
    states.set(kind, Object.freeze(value));
    results.set(id, states);
  }

  async function run(kind: NodeTestKind, entries: readonly NodeTestEntry[], settings: TestSettings, events: {
    onStarted: () => void;
    onProgress: (done: number, entryId?: string) => void;
  }) {
    if (running || !entries.length || !testEnabled(kind, settings)) return;
    running = true;
    const runGeneration = generation;
    const counts = { succeeded: 0, failed: 0, unavailable: 0 };
    let done = 0;
    try {
      events.onStarted();
      for (const entry of entries) setResult(entry.id, kind, { state: "running" });
      events.onProgress(0);
      await runWithConcurrency(entries, testConcurrency(kind, settings, entries.length), async (entry) => {
        const readiness = assessNodeTestReadiness(kind, entry.node);
        let state: NodeTestResultState;
        if (!readiness.available) {
          state = { state: "unavailable", error: readiness.reason ?? "不具备该项测试条件" };
          counts.unavailable++;
        } else {
          try {
            const result = await execute({
              server: entry.server, port: entry.port, kind,
              core: readiness.profile?.core ?? null,
              outbound: readiness.profile?.outbound ?? null,
              endpoint: readiness.profile?.endpoint ?? null,
              ...testParameters(kind, settings),
            });
            state = { state: result.success ? "done" : "error", result,
              error: result.success ? undefined : result.error ?? "测试失败" };
            if (result.success) counts.succeeded++;
            else counts.failed++;
          } catch (error) {
            state = { state: "error", error: error instanceof Error ? error.message : String(error) };
            counts.failed++;
          }
        }
        if (runGeneration === generation) {
          setResult(entry.id, kind, state);
          events.onProgress(++done, entry.id);
        }
      });
    } finally {
      running = false;
    }
    return counts;
  }

  return {
    run,
    getResult: (id: string, kind: NodeTestKind) => results.get(id)?.get(kind),
    isRunning: () => running,
    clearResults() {
      generation++;
      results.clear();
    },
  };
}
