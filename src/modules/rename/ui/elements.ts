import { getElement } from "../../../shared/ui/element.ts";

export function getRenameElements() {
  return {
    button: getElement<HTMLButtonElement>("batch-rename-button"),
    preview: getElement<HTMLElement>("rename-preview"),
    entryRegion: getElement<HTMLInputElement>("rename-entry-region"),
    entryType: getElement<HTMLInputElement>("rename-entry-type"),
    entryIp: getElement<HTMLInputElement>("rename-entry-ip"),
    entryTcping: getElement<HTMLInputElement>("rename-entry-tcping"),
    exitRegion: getElement<HTMLInputElement>("rename-exit-region"),
    exitType: getElement<HTMLInputElement>("rename-exit-type"),
    exitIp: getElement<HTMLInputElement>("rename-exit-ip"),
    exitUnlock: getElement<HTMLInputElement>("rename-exit-unlock"),
    routeProtocol: getElement<HTMLInputElement>("rename-route-protocol"),
    route204: getElement<HTMLInputElement>("rename-route-204"),
    routeAverageSpeed: getElement<HTMLInputElement>("rename-route-average-speed"),
    routePeakSpeed: getElement<HTMLInputElement>("rename-route-peak-speed"),
    routeOriginalName: getElement<HTMLInputElement>("rename-route-original-name"),
    routeNumber: getElement<HTMLInputElement>("rename-route-number"),
  };
}

export type RenameElements = ReturnType<typeof getRenameElements>;
