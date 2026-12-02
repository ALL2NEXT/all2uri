import assert from "node:assert/strict";
import test from "node:test";
import { convertText } from "../src/modules/conversion/api.ts";
import { conversionRows } from "../src/modules/conversion/application/results.ts";
import { semanticFingerprint } from "../src/modules/node/api.ts";
import { createNodeCollection } from "../src/modules/node/api.ts";
import { buildRenameName, renameNodes } from "../src/modules/rename/api.ts";
import { DEFAULT_RENAME_SETTINGS, hasEnabledRenameField } from "../src/modules/rename/domain/preferences.ts";
import { normalizeLegacyRenameSettings, normalizeRenameSettings } from "../src/modules/rename/domain/preferences.ts";
import { loadRenameSettings, saveRenameSettings } from "../src/modules/rename/data/settings.ts";
import { encodeProxyNode } from "../src/modules/conversion/api.ts";

function rowFrom(uri) {
  return conversionRows(convertText(uri, "rename-test", { deduplicate: false }))[0];
}

function renameSettings(overrides = {}) {
  return {
    entry: { ...DEFAULT_RENAME_SETTINGS.entry, ...overrides.entry },
    exit: { ...DEFAULT_RENAME_SETTINGS.exit, ...overrides.exit },
    route: { ...DEFAULT_RENAME_SETTINGS.route, ...overrides.route },
  };
}

function readers(results = new Map(), summaries = {}) {
  return {
    testing: { getResult: (_id, kind) => results.get(kind), isRunning: () => false },
    regions: {
      getNodeRegionSummary: (_id, kind) => summaries[kind] ?? { state: "not-tested", names: [], codes: [] },
      isLookupRunning: () => false,
    },
  };
}

test("builds the three route segments from successful, side-specific results", () => {
  const row = rowFrom("vless://12345678-1234-1234-1234-123456789abc@example.test:443?encryption=none#原始节点");
  const results = new Map([
    ["entry", { state: "done", result: { success: true, entryIps: ["1.2.3.4", "5.6.7.8", "1.2.3.4"], cdnTypeDetected: true, cdnProvider: "Cloudflare" } }],
    ["exit", { state: "done", result: { success: true, exitIp: "9.10.11.12", cdnTypeDetected: true } }],
    ["tcping", { state: "done", result: { success: true, latencyMs: 30 } }],
    ["url204", { state: "done", result: { success: true, latencyMs: 150 } }],
    ["bandwidth", { state: "done", result: { success: true, downloadMbps: 25, downloadMaxMbps: 40 } }],
    ["unlock", { state: "done", result: { success: true, unlock: Array.from({ length: 8 }, (_, index) => ({ state: index < 5 ? "unlocked" : "blocked" })) } }],
  ]);
  const { testing, regions } = readers(results, {
    entry: { state: "detected", names: ["中国香港"], codes: ["HK"] },
    exit: { state: "detected", names: ["美国"], codes: ["US"] },
  });
  const settings = renameSettings({
    entry: { ip: true },
    exit: { ip: true, unlockSummary: true },
    route: { peakSpeed: true, number: true },
  });

  assert.equal(
    buildRenameName(row, settings, testing, regions, 7),
    "中国香港 CF IP 1.2.3.4, 5.6.7.8 TCP 30ms → 美国 非CF IP 9.10.11.12 解锁 5/8 | VLESS 204 150ms 均 25.00Mbps 峰 40.00Mbps 原始节点 #7",
  );
});

test("does not invent failure, CDN, region, or peak-speed labels from missing and unfinished results", () => {
  const row = rowFrom("trojan://secret@example.test:443#node");
  const results = new Map([
    ["entry", { state: "done", result: { success: true, entryIps: ["203.0.113.1"], cdnTypeDetected: false, cdnProvider: "Cloudflare" } }],
    ["exit", { state: "running" }],
    ["tcping", { state: "error", error: "timeout" }],
    ["url204", { state: "unavailable" }],
    ["bandwidth", { state: "done", result: { success: true, downloadMbps: 3.5 } }],
    ["unlock", undefined],
  ]);
  const { testing, regions } = readers(results, {
    entry: { state: "unrecognized", names: [], codes: [] },
    exit: { state: "failed", names: [], codes: [] },
  });
  const settings = renameSettings({
    entry: { region: true, type: true, ip: true, tcping: true },
    exit: { region: true, type: true, ip: true, unlockSummary: true },
    route: { url204: true, averageSpeed: true, peakSpeed: true, originalName: false },
  });

  assert.equal(buildRenameName(row, settings, testing, regions, 1), "IP 203.0.113.1 | TROJAN 均 3.50Mbps");
});

test("keeps separators conditional and returns no name when every field is disabled", () => {
  const row = rowFrom("trojan://secret@example.test:443#name");
  const none = {
    entry: { region: false, type: false, ip: false, tcping: false },
    exit: { region: false, type: false, ip: false, unlockSummary: false },
    route: { protocol: false, url204: false, averageSpeed: false, peakSpeed: false, originalName: false, number: false },
  };
  const { testing, regions } = readers();
  assert.equal(hasEnabledRenameField(none), false);
  assert.equal(buildRenameName(row, none, testing, regions, 1), null);
  const collection = createNodeCollection();
  collection.replace([row]);
  assert.equal(renameNodes({
    entries: collection.list(), settings: none, nodes: collection, testing, regions,
    encode: () => { throw new Error("disabled fields must not encode"); },
    isConversionRunning: () => false,
  }), 0);

  const onlyExit = renameSettings({
    entry: { region: false, type: false, ip: false, tcping: false },
    exit: { type: false, ip: false, region: false, unlockSummary: false },
    route: { protocol: true, url204: false, averageSpeed: false, originalName: false },
  });
  assert.equal(buildRenameName(row, onlyExit, testing, regions, 1), "TROJAN");
});

test("migrates old flat preferences and normalizes versioned settings", () => {
  const migrated = normalizeLegacyRenameSettings({
    region: false, linkType: false, tcping: false, url204: false,
    averageSpeed: false, peakSpeed: true, unlockSummary: true, keepOriginalName: false,
  });
  assert.deepEqual(migrated, {
    entry: { region: false, type: false, ip: false, tcping: false },
    exit: { region: false, type: false, ip: false, unlockSummary: true },
    route: { protocol: true, url204: false, averageSpeed: false, peakSpeed: true, originalName: false, number: false },
  });
  assert.equal(normalizeLegacyRenameSettings({}, false).entry.type, false);
  assert.equal(normalizeLegacyRenameSettings({}, false).exit.type, false);
  assert.equal(normalizeRenameSettings({ schemaVersion: 2, entry: { ip: true } }).entry.ip, true);
  assert.equal(normalizeRenameSettings({ schemaVersion: 2, entry: { ip: true } }).entry.type, DEFAULT_RENAME_SETTINGS.entry.type);
});

test("loads old settings once and persists the migrated schema", t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const values = new Map([["all2uri.batch-rename-settings", JSON.stringify({ linkType: false, peakSpeed: true })]]);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) },
  });
  t.after(() => original
    ? Object.defineProperty(globalThis, "localStorage", original)
    : delete globalThis.localStorage);

  const settings = loadRenameSettings();
  assert.equal(settings.entry.type, false);
  assert.equal(settings.exit.type, false);
  assert.equal(settings.route.peakSpeed, true);
  assert.equal(JSON.parse(values.get("all2uri.batch-rename-settings")).schemaVersion, 2);

  saveRenameSettings(settings);
  assert.deepEqual(loadRenameSettings(), settings);
});

test("migrates the historical linkType stored with node test preferences", t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const values = new Map([["all2uri.node-test-settings", JSON.stringify({ linkType: false })]]);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) },
  });
  t.after(() => original
    ? Object.defineProperty(globalThis, "localStorage", original)
    : delete globalThis.localStorage);

  const settings = loadRenameSettings();
  assert.equal(settings.entry.type, false);
  assert.equal(settings.exit.type, false);
  assert.equal(settings.exit.region, false);
  assert.equal(JSON.parse(values.get("all2uri.batch-rename-settings")).schemaVersion, 2);
});

test("renames are repeatable, preserve identity and diagnostics, and encode Unicode in the URI", () => {
  const initial = rowFrom("trojan://secret@example.test:443#%E5%8E%9F%E5%A7%8B%20%E2%86%92%20%E8%8A%82%E7%82%B9%20%7C%20%E4%B8%AD%E6%96%87");
  const parseDiagnostic = {
    sourceId: "fixture", nodeId: initial.node.id, stage: "parse", code: "original_parse_note",
    severity: "warning", message: "Keep this source parse note",
  };
  const row = { ...initial, conversionDiagnostics: [...initial.conversionDiagnostics, parseDiagnostic] };
  const nodes = createNodeCollection();
  nodes.replace([row]);
  const beforeFingerprint = semanticFingerprint(row.node);
  const beforeSettings = structuredClone(row.node.settings);
  const { testing, regions } = readers();
  const settings = renameSettings({
    entry: { region: false, type: false, ip: false, tcping: false },
    exit: { region: false, type: false, ip: false, unlockSummary: false },
    route: { protocol: true, url204: false, averageSpeed: false, peakSpeed: false, originalName: true, number: true },
  });
  const encode = node => {
    const result = encodeProxyNode(node);
    return { uri: result.uri, conversionStatus: result.status, conversionDiagnostics: result.diagnostics };
  };

  assert.equal(renameNodes({ entries: nodes.list(), settings, nodes, testing, regions, encode, isConversionRunning: () => false }), 1);
  const renamed = nodes.list()[0];
  assert.equal(renamed.name, "TROJAN 原始 → 节点 | 中文 #1");
  assert.equal(renamed.originalName, "原始 → 节点 | 中文");
  assert.equal(decodeURIComponent(new URL(renamed.uri).hash.slice(1)), renamed.name);
  assert.equal(renamed.id, row.id);
  assert.equal(semanticFingerprint(renamed.node), beforeFingerprint);
  assert.deepEqual(renamed.node.settings, beforeSettings);
  assert.ok(renamed.conversionDiagnostics.some(item => item.code === "original_parse_note"));

  assert.equal(renameNodes({ entries: nodes.list(), settings, nodes, testing, regions, encode, isConversionRunning: () => false }), 0);
  assert.equal(nodes.list()[0].name, renamed.name);

  assert.equal(renameNodes({
    entries: nodes.list(),
    settings: renameSettings({
      entry: { region: false, type: false, ip: false, tcping: false },
      exit: { region: false, type: false, ip: false, unlockSummary: false },
      route: { protocol: true, url204: false, averageSpeed: false, peakSpeed: false, originalName: false, number: false },
    }),
    nodes, testing,
    regions: { ...regions, isLookupRunning: () => true }, encode,
    isConversionRunning: () => false,
  }), 0);
  assert.equal(nodes.list()[0].name, renamed.name);
});

test("the rename operation rejects conversion, test, and region work that is still running", () => {
  const row = rowFrom("trojan://secret@example.test:443#node");
  const settings = renameSettings({
    entry: { region: false, type: false, ip: false, tcping: false },
    exit: { region: false, type: false, ip: false, unlockSummary: false },
    route: { protocol: true, url204: false, averageSpeed: false, peakSpeed: false, originalName: false, number: false },
  });
  const idle = readers();

  for (const busy of ["conversion", "testing", "regions"]) {
    const nodes = createNodeCollection();
    nodes.replace([row]);
    let encoded = false;
    const result = renameNodes({
      entries: nodes.list(), settings, nodes,
      testing: { ...idle.testing, isRunning: () => busy === "testing" },
      regions: { ...idle.regions, isLookupRunning: () => busy === "regions" },
      encode: node => { encoded = true; return { ...encodeProxyNode(node), conversionStatus: "complete", conversionDiagnostics: [] }; },
      isConversionRunning: () => busy === "conversion",
    });
    assert.equal(result, 0, busy);
    assert.equal(encoded, false, busy);
    assert.equal(nodes.list()[0].name, "node", busy);
  }
});
