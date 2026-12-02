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
  };
}

export type NodeElements = ReturnType<typeof getNodeElements>;
