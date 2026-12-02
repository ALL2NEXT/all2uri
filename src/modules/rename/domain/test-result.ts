import type { NodeTestResultState } from "../../testing/api.ts";

export function successfulTestResult(state: NodeTestResultState | undefined) {
  return state?.state === "done" && state.result?.success === true ? state.result : undefined;
}
