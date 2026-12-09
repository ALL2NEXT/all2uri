import { getElement } from "../../../shared/ui/element.ts";

export function getRenameElements() {
  return {
    button: getElement<HTMLButtonElement>("batch-rename-button"),
    preview: getElement<HTMLElement>("rename-preview"),
    simplifyDirectNodes: getElement<HTMLInputElement>("rename-simplify-direct"),
    entryType: getElement<HTMLInputElement>("rename-entry-type"),
    entryTcping: getElement<HTMLInputElement>("rename-entry-tcping"),
    exitType: getElement<HTMLInputElement>("rename-exit-type"),
    exitUnlock: getElement<HTMLInputElement>("rename-exit-unlock"),
    routeProtocol: getElement<HTMLInputElement>("rename-route-protocol"),
    route204: getElement<HTMLInputElement>("rename-route-204"),
    routeAverageSpeed: getElement<HTMLInputElement>("rename-route-average-speed"),
    routePeakSpeed: getElement<HTMLInputElement>("rename-route-peak-speed"),
    routeNumber: getElement<HTMLInputElement>("rename-route-number"),
  };
}

export type RenameElements = ReturnType<typeof getRenameElements>;
