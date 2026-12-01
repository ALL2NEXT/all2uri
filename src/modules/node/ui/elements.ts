import { getElement } from "../../../shared/ui/element.ts";

export function getNodeElements() {
  return {
    cleanTcpingThreshold: getElement<HTMLInputElement>("clean-tcping-threshold"),
    cleanUrl204Threshold: getElement<HTMLInputElement>("clean-url204-threshold"),
    cleanBandwidthThreshold: getElement<HTMLInputElement>(
      "clean-bandwidth-threshold",
    ),
    cleanFailedNodesButton: getElement<HTMLButtonElement>(
      "clean-failed-nodes-button",
    ),
    cleanDuplicateNodesButton: getElement<HTMLButtonElement>(
      "clean-duplicate-nodes-button",
    ),
    batchRenameButton: getElement<HTMLButtonElement>("batch-rename-button"),
    batchRenameRegion: getElement<HTMLInputElement>("batch-rename-region"),
    batchRenameEntry: getElement<HTMLInputElement>("batch-rename-entry"),
    batchRenameExit: getElement<HTMLInputElement>("batch-rename-exit"),
    batchRenameTcping: getElement<HTMLInputElement>("batch-rename-tcping"),
    batchRenameUrl204: getElement<HTMLInputElement>("batch-rename-url204"),
    batchRenameAverageSpeed: getElement<HTMLInputElement>(
      "batch-rename-average-speed",
    ),
    batchRenamePeakSpeed: getElement<HTMLInputElement>("batch-rename-peak-speed"),
    batchRenameUnlockSummary: getElement<HTMLInputElement>(
      "batch-rename-unlock-summary",
    ),
    batchRenameKeepOriginalName: getElement<HTMLInputElement>(
      "batch-rename-keep-original-name",
    ),
  };
}

export type NodeElements = ReturnType<typeof getNodeElements>;
