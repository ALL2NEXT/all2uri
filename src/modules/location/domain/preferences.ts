import type { RegionLookupMethod } from "./region.ts";

export const MIN_REGION_LOOKUP_CONCURRENCY = 1;

export interface RegionSettings {
  entryMethods: RegionLookupMethod[];
  exitMethods: RegionLookupMethod[];
  entryConcurrency: number;
  exitConcurrency: number;
  entryGeoIpDatabasePath: string;
  exitGeoIpDatabasePath: string;
}
