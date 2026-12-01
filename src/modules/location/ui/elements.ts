import { getElement } from "../../../shared/ui/element.ts";

export function getLocationElements() {
  return {
    entryRegionMethods: getElement<HTMLDivElement>("entry-region-methods"),
    entryRegionConcurrency: getElement<HTMLInputElement>(
      "entry-region-concurrency",
    ),
    entryGeoIpDatabaseName: getElement<HTMLSpanElement>(
      "entry-geoip-database-name",
    ),
    chooseEntryGeoIpDatabaseButton: getElement<HTMLButtonElement>(
      "choose-entry-geoip-database",
    ),
    clearEntryGeoIpDatabaseButton: getElement<HTMLButtonElement>(
      "clear-entry-geoip-database",
    ),
    exitRegionMethods: getElement<HTMLDivElement>("exit-region-methods"),
    exitRegionConcurrency: getElement<HTMLInputElement>(
      "exit-region-concurrency",
    ),
    exitGeoIpDatabaseName: getElement<HTMLSpanElement>(
      "exit-geoip-database-name",
    ),
    chooseExitGeoIpDatabaseButton: getElement<HTMLButtonElement>(
      "choose-exit-geoip-database",
    ),
    clearExitGeoIpDatabaseButton: getElement<HTMLButtonElement>(
      "clear-exit-geoip-database",
    ),
  };
}

export type LocationElements = ReturnType<typeof getLocationElements>;
