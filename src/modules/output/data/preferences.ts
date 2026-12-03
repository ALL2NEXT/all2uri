import { readPreference, writePreference } from "../../../core/storage/preferences.ts";
import type { ProxyProtocol } from "../../../shared/model/proxy-node.ts";
import { normalizeRegionCode } from "../../location/api.ts";
import { OUTPUT_COLUMN_MIN_WIDTH, OUTPUT_PROTOCOLS } from "../domain/columns.ts";
import type { OutputFilter } from "../domain/filter.ts";

const OUTPUT_FILTER_STORAGE_KEY = "all2uri.output-filter";
const OUTPUT_FILTER_ENABLED_STORAGE_KEY = "all2uri.output-filter-enabled.v1";
const OUTPUT_COLUMN_WIDTHS_STORAGE_KEY =
  "all2uri.output-table-column-widths.v2";
const OUTPUT_COLUMN_AUTO_FIT_STORAGE_KEY =
  "all2uri.output-table-auto-fit-enabled.v1";
const OUTPUT_COLUMN_VISIBILITY_STORAGE_KEY =
  "all2uri.output-table-column-visibility.v1";
const OUTPUT_COLUMN_GROUP_VISIBILITY_STORAGE_KEY =
  "all2uri.output-table-column-group-visibility.v1";

function isProxyProtocol(value: unknown): value is ProxyProtocol {
  return (
    typeof value === "string" &&
    OUTPUT_PROTOCOLS.some((item) => item.value === value)
  );
}

export function loadOutputFilter(): OutputFilter {
  const empty = (): OutputFilter => ({
    protocolsEnabled: false,
    protocols: [],
    countriesEnabled: false,
    countries: [],
  });
  try {
    const stored = readPreference(OUTPUT_FILTER_STORAGE_KEY);
    if (stored === null) return empty();
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== "object" || parsed === null) return empty();
    const candidate = parsed as Partial<OutputFilter>;
    const protocols = Array.isArray(candidate.protocols)
      ? [...new Set(candidate.protocols.filter(isProxyProtocol))]
      : [];
    const countries = Array.isArray(candidate.countries)
      ? [
          ...new Set(
            candidate.countries
              .map(normalizeRegionCode)
              .filter((code): code is string => code !== null),
          ),
        ]
      : [];
    return {
      protocolsEnabled:
        typeof candidate.protocolsEnabled === "boolean"
          ? candidate.protocolsEnabled
          : protocols.length > 0,
      protocols,
      countriesEnabled:
        typeof candidate.countriesEnabled === "boolean"
          ? candidate.countriesEnabled
          : countries.length > 0,
      countries,
    };
  } catch {
    return empty();
  }
}

export function saveOutputFilter(filter: OutputFilter) {
  writePreference(
    OUTPUT_FILTER_STORAGE_KEY,
    JSON.stringify(filter),
  );
}

export function loadOutputFilterEnabled(): boolean {
  try {
    const stored = readPreference(OUTPUT_FILTER_ENABLED_STORAGE_KEY);
    return stored === null ? true : stored === "true";
  } catch {
    return true;
  }
}

export function saveOutputFilterEnabled(enabled: boolean) {
  writePreference(OUTPUT_FILTER_ENABLED_STORAGE_KEY, String(enabled));
}

export function loadOutputColumnWidths(): Record<string, number> {
  try {
    const storedWidths = readPreference(
      OUTPUT_COLUMN_WIDTHS_STORAGE_KEY,
    );
    if (storedWidths !== null) {
      const parsed: unknown = JSON.parse(storedWidths);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        !Array.isArray(parsed)
      ) {
        return Object.fromEntries(
          Object.entries(parsed)
            .filter(
              (entry): entry is [string, number] =>
                typeof entry[1] === "number" &&
                Number.isFinite(entry[1]) &&
                entry[1] > 0,
            )
            .map(([key, width]) => [
              key,
              Math.max(OUTPUT_COLUMN_MIN_WIDTH, width),
            ]),
        );
      }
    }
  } catch {
    return {};
  }
  return {};
}

export function saveOutputColumnWidths(widths: Record<string, number>) {
  writePreference(
    OUTPUT_COLUMN_WIDTHS_STORAGE_KEY,
    JSON.stringify(widths),
  );
}

export function loadOutputColumnAutoFitEnabled(): boolean {
  try {
    const stored = readPreference(OUTPUT_COLUMN_AUTO_FIT_STORAGE_KEY);
    return stored === null ? true : stored === "true";
  } catch {
    return true;
  }
}

export function saveOutputColumnAutoFitEnabled(enabled: boolean) {
  writePreference(OUTPUT_COLUMN_AUTO_FIT_STORAGE_KEY, String(enabled));
}

export function loadOutputColumnVisibility(): Record<string, boolean> {
  try {
    const storedVisibility = readPreference(
      OUTPUT_COLUMN_VISIBILITY_STORAGE_KEY,
    );
    if (storedVisibility !== null) {
      const parsed: unknown = JSON.parse(storedVisibility);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        !Array.isArray(parsed)
      ) {
        return Object.fromEntries(
          Object.entries(parsed).filter(
            (entry): entry is [string, boolean] =>
              typeof entry[1] === "boolean",
          ),
        );
      }
    }
  } catch {
    return {};
  }
  return {};
}

export function saveOutputColumnVisibility(
  visibility: Record<string, boolean>,
) {
  writePreference(
    OUTPUT_COLUMN_VISIBILITY_STORAGE_KEY,
    JSON.stringify(visibility),
  );
}

export function loadOutputColumnGroupVisibility(): Record<string, boolean> {
  try {
    const storedVisibility = readPreference(
      OUTPUT_COLUMN_GROUP_VISIBILITY_STORAGE_KEY,
    );
    if (storedVisibility !== null) {
      const parsed: unknown = JSON.parse(storedVisibility);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        !Array.isArray(parsed)
      ) {
        return Object.fromEntries(
          Object.entries(parsed).filter(
            (entry): entry is [string, boolean] =>
              typeof entry[1] === "boolean",
          ),
        );
      }
    }
  } catch {
    return {};
  }
  return {};
}

export function saveOutputColumnGroupVisibility(
  visibility: Record<string, boolean>,
) {
  writePreference(
    OUTPUT_COLUMN_GROUP_VISIBILITY_STORAGE_KEY,
    JSON.stringify(visibility),
  );
}
