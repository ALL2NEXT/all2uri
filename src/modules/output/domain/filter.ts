import type { ProxyProtocol } from "../../../shared/model/proxy-node.ts";
import { UNKNOWN_REGION_CODE } from "../../location/api.ts";

export interface OutputFilter {
  protocolsEnabled: boolean;
  protocols: ProxyProtocol[];
  countriesEnabled: boolean;
  countries: string[];
}

export function matchesOutputFilter(protocol: ProxyProtocol, country: string | null, filter: OutputFilter): boolean {
  return (!filter.protocolsEnabled || filter.protocols.includes(protocol)) &&
    (!filter.countriesEnabled || filter.countries.includes(country ?? UNKNOWN_REGION_CODE));
}
