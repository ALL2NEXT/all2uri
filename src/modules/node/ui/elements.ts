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
    cleanNodesButton: getElement<HTMLButtonElement>("clean-nodes-button"),
    cleanFailedTcpingEnabled: getElement<HTMLInputElement>("clean-failed-tcping-enabled"),
    cleanFailedLossEnabled: getElement<HTMLInputElement>("clean-failed-loss-enabled"),
    cleanFailedUrl204Enabled: getElement<HTMLInputElement>("clean-failed-url204-enabled"),
    cleanFailedBandwidthEnabled: getElement<HTMLInputElement>("clean-failed-bandwidth-enabled"),
    cleanDuplicatesEnabled: getElement<HTMLInputElement>("clean-duplicates-enabled"),
    cleanTcpingThreshold: getElement("clean-tcping-threshold"),
    cleanLossThreshold: getElement("clean-loss-threshold"),
    cleanUrl204Threshold: getElement("clean-url204-threshold"),
    cleanBandwidthThreshold: getElement(
      "clean-bandwidth-threshold",
    ),
  };
}

export type NodeElements = ReturnType<typeof getNodeElements>;
