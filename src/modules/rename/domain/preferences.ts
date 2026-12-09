import type { RenameSettings } from "./model.ts";

export const RENAME_SETTINGS_SCHEMA_VERSION = 4;

export const DEFAULT_RENAME_SETTINGS: RenameSettings = {
  simplifyDirectNodes: false,
  entry: { type: true, tcping: true },
  exit: { type: true, unlockSummary: false },
  route: {
    protocol: true,
    url204: true,
    averageSpeed: true,
    peakSpeed: false,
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
    simplifyDirectNodes: readBoolean(value, "simplifyDirectNodes", DEFAULT_RENAME_SETTINGS.simplifyDirectNodes),
    entry: {
      type: readBoolean(entry, "type", DEFAULT_RENAME_SETTINGS.entry.type),
      tcping: readBoolean(entry, "tcping", DEFAULT_RENAME_SETTINGS.entry.tcping),
    },
    exit: {
      type: readBoolean(exit, "type", DEFAULT_RENAME_SETTINGS.exit.type),
      unlockSummary: readBoolean(exit, "unlockSummary", DEFAULT_RENAME_SETTINGS.exit.unlockSummary),
    },
    route: {
      protocol: readBoolean(route, "protocol", DEFAULT_RENAME_SETTINGS.route.protocol),
      url204: readBoolean(route, "url204", DEFAULT_RENAME_SETTINGS.route.url204),
      averageSpeed: readBoolean(route, "averageSpeed", DEFAULT_RENAME_SETTINGS.route.averageSpeed),
      peakSpeed: readBoolean(route, "peakSpeed", DEFAULT_RENAME_SETTINGS.route.peakSpeed),
      number: readBoolean(route, "number", DEFAULT_RENAME_SETTINGS.route.number),
    },
  };
}

function normalizeLegacyRenameSettings(old: RecordValue, legacyLinkType: unknown): RenameSettings {
  const linkType = typeof old.linkType === "boolean"
    ? old.linkType
    : typeof legacyLinkType === "boolean"
      ? legacyLinkType
      : DEFAULT_RENAME_SETTINGS.entry.type;
  return {
    simplifyDirectNodes: DEFAULT_RENAME_SETTINGS.simplifyDirectNodes,
    entry: {
      type: readBoolean(old, "entry", linkType),
      tcping: readBoolean(old, "tcping", DEFAULT_RENAME_SETTINGS.entry.tcping),
    },
    exit: {
      type: readBoolean(old, "exit", linkType),
      unlockSummary: readBoolean(old, "unlockSummary", DEFAULT_RENAME_SETTINGS.exit.unlockSummary),
    },
    route: {
      protocol: DEFAULT_RENAME_SETTINGS.route.protocol,
      url204: readBoolean(old, "url204", DEFAULT_RENAME_SETTINGS.route.url204),
      averageSpeed: readBoolean(old, "averageSpeed", DEFAULT_RENAME_SETTINGS.route.averageSpeed),
      peakSpeed: readBoolean(old, "peakSpeed", DEFAULT_RENAME_SETTINGS.route.peakSpeed),
      number: DEFAULT_RENAME_SETTINGS.route.number,
    },
  };
}

export function normalizeRenameSettings(value: unknown, legacyLinkType?: unknown): RenameSettings {
  const stored = isRecord(value) ? value : {};
  if (stored.schemaVersion === 2 || stored.schemaVersion === 3 ||
      stored.schemaVersion === RENAME_SETTINGS_SCHEMA_VERSION) {
    return normalizeVersioned(stored);
  }
  return normalizeLegacyRenameSettings(stored, legacyLinkType);
}
