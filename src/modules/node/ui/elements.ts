import { getElement } from "../../../shared/ui/element.ts";

export function getNodeElements() {
  return {
    cleanListMode: getElement("clean-list-mode"),
    cleanProtocolsEnabled: getElement<HTMLInputElement>("clean-protocols-enabled"),
    cleanProtocolsOptions: getElement<HTMLFieldSetElement>("clean-protocol-options"),
    cleanProtocolsSummary: getElement<HTMLSpanElement>("clean-protocols-summary"),
    cleanRegionsEnabled: getElement<HTMLInputElement>("clean-regions-enabled"),
    cleanRegionsOptions: getElement<HTMLFieldSetElement>("clean-region-options"),
    cleanRegionsSearch: getElement<HTMLInputElement>("clean-region-search"),
    cleanRegionsSummary: getElement<HTMLSpanElement>("clean-regions-summary"),
    cleanByListButton: getElement<HTMLButtonElement>("clean-by-list-button"),
    cleanTcpingThreshold: getElement("clean-tcping-threshold"),
    cleanUrl204Threshold: getElement("clean-url204-threshold"),
    cleanBandwidthThreshold: getElement(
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
