import type { RenameSettings } from "./model.ts";

export const RENAME_SETTINGS_SCHEMA_VERSION = 2;

export const DEFAULT_RENAME_SETTINGS: RenameSettings = {
  entry: { region: true, type: true, ip: false, tcping: true },
  exit: { region: true, type: true, ip: false, unlockSummary: false },
  route: {
    protocol: true,
    url204: true,
    averageSpeed: true,
    peakSpeed: false,
    originalName: true,
    number: false,
  },
};

type RecordValue = Record<string, unknown>;

function isRecord(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readBoolean(record: RecordValue, key: string, fallback: boolean): boolean {
  return typeof record[key] === "boolean" ? record[key] as boolean : fallback;
}

function normalizeVersioned(value: RecordValue): RenameSettings {
  const entry = isRecord(value.entry) ? value.entry : {};
  const exit = isRecord(value.exit) ? value.exit : {};
  const route = isRecord(value.route) ? value.route : {};
  return {
    entry: {
      region: readBoolean(entry, "region", DEFAULT_RENAME_SETTINGS.entry.region),
      type: readBoolean(entry, "type", DEFAULT_RENAME_SETTINGS.entry.type),
      ip: readBoolean(entry, "ip", DEFAULT_RENAME_SETTINGS.entry.ip),
      tcping: readBoolean(entry, "tcping", DEFAULT_RENAME_SETTINGS.entry.tcping),
    },
    exit: {
      region: readBoolean(exit, "region", DEFAULT_RENAME_SETTINGS.exit.region),
      type: readBoolean(exit, "type", DEFAULT_RENAME_SETTINGS.exit.type),
      ip: readBoolean(exit, "ip", DEFAULT_RENAME_SETTINGS.exit.ip),
      unlockSummary: readBoolean(exit, "unlockSummary", DEFAULT_RENAME_SETTINGS.exit.unlockSummary),
    },
    route: {
      protocol: readBoolean(route, "protocol", DEFAULT_RENAME_SETTINGS.route.protocol),
      url204: readBoolean(route, "url204", DEFAULT_RENAME_SETTINGS.route.url204),
      averageSpeed: readBoolean(route, "averageSpeed", DEFAULT_RENAME_SETTINGS.route.averageSpeed),
      peakSpeed: readBoolean(route, "peakSpeed", DEFAULT_RENAME_SETTINGS.route.peakSpeed),
      originalName: readBoolean(route, "originalName", DEFAULT_RENAME_SETTINGS.route.originalName),
      number: readBoolean(route, "number", DEFAULT_RENAME_SETTINGS.route.number),
    },
  };
}

export function normalizeLegacyRenameSettings(
  value: unknown,
  legacyLinkType?: unknown,
): RenameSettings {
  const old = isRecord(value) ? value : {};
  const linkType = typeof old.linkType === "boolean"
    ? old.linkType
    : typeof legacyLinkType === "boolean"
      ? legacyLinkType
      : DEFAULT_RENAME_SETTINGS.entry.type;
  return {
    entry: {
      region: readBoolean(old, "region", DEFAULT_RENAME_SETTINGS.entry.region),
      type: readBoolean(old, "entry", linkType),
      ip: DEFAULT_RENAME_SETTINGS.entry.ip,
      tcping: readBoolean(old, "tcping", DEFAULT_RENAME_SETTINGS.entry.tcping),
    },
    exit: {
      // The old single region field only described the entry side.
      region: false,
      type: readBoolean(old, "exit", linkType),
      ip: DEFAULT_RENAME_SETTINGS.exit.ip,
      unlockSummary: readBoolean(old, "unlockSummary", DEFAULT_RENAME_SETTINGS.exit.unlockSummary),
    },
    route: {
      protocol: DEFAULT_RENAME_SETTINGS.route.protocol,
      url204: readBoolean(old, "url204", DEFAULT_RENAME_SETTINGS.route.url204),
      averageSpeed: readBoolean(old, "averageSpeed", DEFAULT_RENAME_SETTINGS.route.averageSpeed),
      peakSpeed: readBoolean(old, "peakSpeed", DEFAULT_RENAME_SETTINGS.route.peakSpeed),
      originalName: readBoolean(old, "keepOriginalName", DEFAULT_RENAME_SETTINGS.route.originalName),
      number: DEFAULT_RENAME_SETTINGS.route.number,
    },
  };
}

export function normalizeRenameSettings(value: unknown): RenameSettings {
  if (!isRecord(value)) return structuredClone(DEFAULT_RENAME_SETTINGS);
  if (value.schemaVersion === RENAME_SETTINGS_SCHEMA_VERSION) return normalizeVersioned(value);
  return normalizeLegacyRenameSettings(value);
}

export function hasEnabledRenameField(settings: RenameSettings): boolean {
  return Object.values(settings.entry).some(Boolean) ||
    Object.values(settings.exit).some(Boolean) ||
    Object.values(settings.route).some(Boolean);
}
