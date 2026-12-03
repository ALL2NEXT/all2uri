import assert from "node:assert/strict";
import test from "node:test";
import { convertText, encodeProxyNode } from "../src/modules/conversion/api.ts";
import { conversionRows } from "../src/modules/conversion/application/results.ts";
import { createNodeCollection } from "../src/modules/node/api.ts";
import { duplicateRowIds, hasFailedTestResult } from "../src/modules/node/domain/maintenance.ts";
import { loadCleaningSettings } from "../src/modules/node/data/settings.ts";
import { loadRenameSettings } from "../src/modules/rename/data/settings.ts";
import { createTestScheduler } from "../src/modules/testing/application/scheduler.ts";
import { loadSettings as loadTestSettings } from "../src/modules/testing/data/settings.ts";
import { normalizeTestSettings, SETTINGS_SCHEMA_VERSION } from "../src/modules/testing/domain/settings.ts";
import { createRegionLookup } from "../src/modules/location/application/service.ts";
import { loadRegionSettings, migrateRegionSettings } from "../src/modules/location/data/settings.ts";
import { loadOutputColumnVisibility, loadOutputColumnWidths, loadOutputFilter } from "../src/modules/output/data/preferences.ts";
import { createSubscriptionFetcher } from "../src/modules/subscription/application/fetcher.ts";
import { resolveFetchConcurrency } from "../src/modules/subscription/api.ts";

const rawUri = "trojan://test@example.com:443#node";
const rowsFrom = input => conversionRows(convertText(input, "test", { deduplicate: false }));

test("node collection keeps selection-scoped changes and encodes a rename from ProxyNode", () => {
  const rows = rowsFrom(`${rawUri}\n${rawUri}\n${rawUri.replace("example.com", "other.example")}`);
  const nodes = createNodeCollection();
  nodes.replace(rows);
  const initial = nodes.list();
  assert.ok(Object.isFrozen(initial));
  assert.ok(Object.isFrozen(initial[0]));
  assert.deepEqual(duplicateRowIds(initial.slice(1)), []);
  assert.deepEqual(duplicateRowIds(initial), [rows[1].id]);
  assert.equal(nodes.rename(new Map([[rows[1].id, "renamed"]]), node => {
    const { uri, status, diagnostics } = encodeProxyNode(node);
    return { uri, conversionStatus: status, conversionDiagnostics: diagnostics };
  }), 1);
  assert.equal(nodes.list()[1].originalName, "node");
  assert.equal(new URL(nodes.list()[1].uri).hash, "#renamed");
  assert.equal(initial[1].name, "node");
  nodes.remove(duplicateRowIds(nodes.list()));
  assert.deepEqual(nodes.list().map(row => row.id), [rows[0].id, rows[2].id]);
});

test("cleanup distinguishes unavailable tests, failed probes, thresholds and service classification", () => {
  const thresholds = { tcpingFailureThresholdMs: 1000, url204FailureThresholdMs: 1000, bandwidthFailureThresholdMbps: 1 };
  const caseFor = (kind, state) => hasFailedTestResult("node", (_id, probe) => probe === kind ? state : undefined, thresholds);
  assert.equal(caseFor("url204", { state: "unavailable", error: "unsupported config" }), false);
  assert.equal(caseFor("tcping", { state: "running" }), false);
  assert.equal(caseFor("tcping", { state: "done", result: { success: true, latencyMs: 1000 } }), false);
  assert.equal(caseFor("url204", { state: "done", result: { success: true, latencyMs: 1001 } }), true);
  assert.equal(caseFor("bandwidth", { state: "done", result: { success: true, downloadMbps: 0.99 } }), true);
  assert.equal(caseFor("entry", { state: "error" }), true);
  assert.equal(caseFor("unlock", { state: "done", result: { success: true, unlock: [{ state: "blocked" }] } }), false);
});

test("test scheduler limits parallel work and keeps unavailable separate from failure", async () => {
  const rows = rowsFrom(Array.from({ length: 8 }, (_, i) => rawUri.replace("example.com", `example-${i}.test`)).join("\n"));
  const unavailable = { ...rows[0], id: "no-port", node: { ...rows[0].node, port: 0 } };
  let active = 0;
  let peak = 0;
  const scheduler = createTestScheduler(async request => {
    assert.equal(request.kind, "tcping");
    assert.equal(request.timeoutMs, 2000);
    peak = Math.max(peak, ++active);
    await new Promise(resolve => setImmediate(resolve));
    active--;
    return { success: request.server !== "example-7.test", latencyMs: 31 };
  });
  const seen = [];
  const result = await scheduler.run("tcping", [unavailable, ...rows], normalizeTestSettings({
    schemaVersion: 7, tcpingConcurrencyMode: "count", tcpingConcurrency: 2,
  }), {
    onStarted() { assert.ok(scheduler.isRunning()); },
    onProgress(done) { seen.push(done); },
  });
  assert.equal(peak, 2);
  assert.deepEqual(result, { succeeded: 7, failed: 1, unavailable: 1 });
  assert.deepEqual(seen, Array.from({ length: 10 }, (_, i) => i));
  assert.equal(scheduler.getResult("no-port", "tcping").state, "unavailable");
  assert.equal(scheduler.getResult(rows[7].id, "tcping").state, "error");
  assert.equal(scheduler.isRunning(), false);
});

test("resetting results during a test suppresses late writes for a reused row ID", async () => {
  const [entry] = rowsFrom(rawUri);
  let finish;
  const scheduler = createTestScheduler(() => new Promise(resolve => { finish = resolve; }));
  const run = scheduler.run("tcping", [entry], normalizeTestSettings(null), {
    onStarted() {}, onProgress() {},
  });
  assert.equal(scheduler.getResult(entry.id, "tcping").state, "running");
  scheduler.clearResults();
  finish({ success: true, latencyMs: 10 });
  await run;
  assert.equal(scheduler.getResult(entry.id, "tcping"), undefined);
});

test("settings retain legacy keys, values, ordering and independent migration", t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const values = new Map(Object.entries({
    "all2uri.node-test-settings": JSON.stringify({ tcpingTimeoutMs: 1000, bandwidthAutoDeleteThresholdMbps: 3, entryDnsRetries: 2 }),
    "all2uri.batch-rename-settings": JSON.stringify({ linkType: false, peakSpeed: true }),
    "all2uri.region-lookup-methods": JSON.stringify(["NODE_NAME", "REMOTE_API"]),
    "all2uri.detected-ip-region-methods": JSON.stringify(["LOCAL_GEOIP", "REMOTE_API"]),
    "all2uri.detected-ip-region-concurrency": "5",
    "all2uri.geoip-database-path": "D:/entry.dat",
    "all2uri.detected-ip-geoip-database-path": "D:/legacy-exit.dat",
    "all2uri.exit-geoip-database-path": "D:/exit.dat",
    "all2uri.output-filter": JSON.stringify({ protocols: ["trojan", "trojan", "invalid"], countries: ["jp", "JP"] }),
    "all2uri.output-table-column-widths.v2": JSON.stringify({ name: 318, port: 2, invalid: -1 }),
    "all2uri.output-table-column-visibility.v1": JSON.stringify({ port: false, invalid: 3 }),
  }));
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true, value: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) },
  });
  t.after(() => original ? Object.defineProperty(globalThis, "localStorage", original) : delete globalThis.localStorage);
  assert.deepEqual(loadCleaningSettings(), {
    tcpingFailureThresholdMs: 1000, url204FailureThresholdMs: 1000, bandwidthFailureThresholdMbps: 3,
  });
  const rename = loadRenameSettings();
  assert.equal(rename.entry.type, false);
  assert.equal(rename.exit.type, false);
  assert.equal("region" in rename.exit, false);
  assert.equal(rename.route.peakSpeed, true);
  assert.equal(JSON.parse(values.get("all2uri.batch-rename-settings")).schemaVersion, 3);
  const tests = loadTestSettings();
  assert.equal(tests.tcpingTimeoutMs, 2000);
  assert.equal(tests.entryDnsRetries, 2);
  assert.equal(JSON.parse(values.get("all2uri.node-test-settings")).schemaVersion, SETTINGS_SCHEMA_VERSION);
  assert.equal(loadCleaningSettings().bandwidthFailureThresholdMbps, 3);
  const location = loadRegionSettings();
  assert.deepEqual(location.entryMethods, ["NODE_NAME", "LOCAL_GEOIP", "REMOTE_API"]);
  assert.deepEqual(location.exitMethods, ["LOCAL_GEOIP", "REMOTE_API"]);
  assert.equal(location.entryConcurrency, 5);
  assert.equal(location.entryGeoIpDatabasePath, "D:/entry.dat");
  assert.equal(location.exitGeoIpDatabasePath, "D:/exit.dat");
  migrateRegionSettings(location);
  assert.deepEqual(loadRegionSettings(), location);
  assert.equal(values.get("all2uri.exit-geoip-database-path"), "D:/exit.dat");
  assert.deepEqual(loadOutputFilter(), {
    protocolsEnabled: true, protocols: ["trojan"], countriesEnabled: true, countries: ["JP"],
  });
  assert.deepEqual(loadOutputColumnWidths(), { name: 318, port: 36 });
  assert.deepEqual(loadOutputColumnVisibility(), { port: false });
});

test("region resolution prioritizes the configured source and sends only IDs and hosts", async () => {
  const nodes = rowsFrom(`${rawUri.replace("#node", "#%E6%97%A5%E6%9C%AC")}\n${rawUri.replace("example.com", "lookup.example")}`);
  const calls = [];
  const lookup = createRegionLookup({
    getOutputEntries: () => nodes,
    getSettings: () => ({
      entryMethods: ["NODE_NAME", "LOCAL_GEOIP", "REMOTE_API"], exitMethods: [],
      entryConcurrency: 5, exitConcurrency: 8, entryGeoIpDatabasePath: "D:/geo.dat", exitGeoIpDatabasePath: "",
    }),
    testing: { getResult() {}, getLinkDetectionSettings: () => ({}) },
    query: async args => {
      calls.push(args);
      return args.nodes.map(({ id }) => ({ id, countryCode: args.lookupMethod === "LOCAL_GEOIP" ? null : "us" }));
    },
    onNodesChanged() {}, onIpChanged() {}, appendLog() {},
  });
  await lookup.enrichOutputRegions();
  assert.equal(lookup.getCountryCode(nodes[0].id), "JP");
  assert.equal(lookup.getCountryCode(nodes[1].id), "US");
  assert.deepEqual(calls.map(call => call.lookupMethod), ["LOCAL_GEOIP", "REMOTE_API"]);
  assert.ok(calls.every(call => call.concurrency === 5));
  assert.deepEqual(calls[0].nodes, [{ id: nodes[1].id, server: "lookup.example" }]);
  assert.deepEqual(calls.map(call => call.geoIpDatabasePath), ["D:/geo.dat", null]);
  assert.equal(nodes[1].countryCode, undefined);
  lookup.resetLookupState();
  assert.equal(lookup.getCountryCode(nodes[1].id), null);
});

test("region summaries distinguish test states and keep entry and exit regions separate", async () => {
  const row = rowsFrom("trojan://secret@example.test:443#香港")[0];
  let entryState;
  let exitState;
  const testing = {
    getResult(_id, kind) { return kind === "entry" ? entryState : exitState; },
    getLinkDetectionSettings: () => ({ entryRegionEnabled: true, exitRegionEnabled: true }),
  };
  const lookup = createRegionLookup({
    getOutputEntries: () => [row],
    getSettings: () => ({
      entryMethods: ["REMOTE_API"], exitMethods: ["REMOTE_API"],
      entryConcurrency: 4, exitConcurrency: 4,
      entryGeoIpDatabasePath: "", exitGeoIpDatabasePath: "",
    }),
    testing,
    query: async ({ nodes }) => nodes.map(({ id, server }) => ({
      id,
      countryCode: server === "192.0.2.1" ? "HK" : server === "192.0.2.2" ? "TW" : "US",
    })),
    onNodesChanged() {}, onIpChanged() {}, appendLog() {},
  });

  assert.equal(lookup.getNodeRegionSummary(row.id, "entry").state, "not-tested");
  entryState = { state: "running" };
  assert.equal(lookup.getNodeRegionSummary(row.id, "entry").state, "pending");
  entryState = { state: "unavailable" };
  assert.equal(lookup.getNodeRegionSummary(row.id, "entry").state, "unavailable");
  entryState = { state: "error" };
  assert.equal(lookup.getNodeRegionSummary(row.id, "entry").state, "failed");
  entryState = { state: "done", result: { success: true, entryIps: [] } };
  assert.equal(lookup.getNodeRegionSummary(row.id, "entry").state, "unrecognized");

  entryState = { state: "done", result: { success: true, entryIps: ["192.0.2.1", "192.0.2.2", "192.0.2.1"] } };
  exitState = { state: "done", result: { success: true, exitIp: "198.51.100.1" } };
  lookup.queueDetectedIpRegionLookups();
  assert.equal(lookup.getNodeRegionSummary(row.id, "entry").state, "pending");
  const deadline = Date.now() + 1_000;
  while (lookup.isLookupRunning() && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert.equal(lookup.isLookupRunning(), false);
  assert.deepEqual(lookup.getNodeRegionSummary(row.id, "entry"), {
    state: "detected", names: ["中国香港", "中国台湾"], codes: ["HK", "TW"],
  });
  assert.deepEqual(lookup.getNodeRegionSummary(row.id, "exit"), {
    state: "detected", names: ["美国"], codes: ["US"],
  });
});

test("region query failures remain distinct from successful unknown IP lookups", async () => {
  const row = rowsFrom("trojan://secret@example.test:443#node")[0];
  const state = { current: { state: "done", result: { success: true, entryIps: ["192.0.2.5"] } } };
  const lookup = createRegionLookup({
    getOutputEntries: () => [row],
    getSettings: () => ({
      entryMethods: ["REMOTE_API"], exitMethods: [],
      entryConcurrency: 4, exitConcurrency: 4,
      entryGeoIpDatabasePath: "", exitGeoIpDatabasePath: "",
    }),
    testing: {
      getResult: () => state.current,
      getLinkDetectionSettings: () => ({ entryRegionEnabled: true, exitRegionEnabled: true }),
    },
    query: async () => { throw new Error("lookup failed"); },
    onNodesChanged() {}, onIpChanged() {}, appendLog() {},
  });
  lookup.queueDetectedIpRegionLookups();
  assert.equal(lookup.getNodeRegionSummary(row.id, "entry").state, "pending");
  const deadline = Date.now() + 1_000;
  while (lookup.isLookupRunning() && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert.equal(lookup.getNodeRegionSummary(row.id, "entry").state, "failed");

  const unknownLookup = createRegionLookup({
    getOutputEntries: () => [row],
    getSettings: () => ({
      entryMethods: ["REMOTE_API"], exitMethods: [],
      entryConcurrency: 4, exitConcurrency: 4,
      entryGeoIpDatabasePath: "", exitGeoIpDatabasePath: "",
    }),
    testing: {
      getResult: () => state.current,
      getLinkDetectionSettings: () => ({ entryRegionEnabled: true, exitRegionEnabled: true }),
    },
    query: async ({ nodes }) => nodes.map(({ id }) => ({ id, countryCode: null })),
    onNodesChanged() {}, onIpChanged() {}, appendLog() {},
  });
  unknownLookup.queueDetectedIpRegionLookups();
  const unknownDeadline = Date.now() + 1_000;
  while (unknownLookup.isLookupRunning() && Date.now() < unknownDeadline) {
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  assert.equal(unknownLookup.getNodeRegionSummary(row.id, "entry").state, "unrecognized");
});

test("subscription fallback uses one active request ID per attempt and aborts through that ID", async () => {
  const calls = [];
  const aborted = [];
  const create = request => createSubscriptionFetcher({
    request: async args => {
      calls.push(args);
      const content = await request(args);
      return { content, finalUrl: args.url, bytes: content.length, usedUserAgent: args.userAgent ?? "NekoBox/Android/1.4.2 (Prefer ClashMeta Format)" };
    },
    cancel: async id => { aborted.push(id); return true; },
    shouldRetryContent: async content => content === "unknown",
    appendLog() {},
  });
  const config = { userAgent: null, concurrency: { mode: "percent", value: 10 }, maxRedirects: 5, timeoutSeconds: 10, skipCertificateVerification: true };
  const fetcher = create(args => args.userAgent ? rawUri : "unknown");
  const controller = new AbortController();
  assert.equal(resolveFetchConcurrency(config.concurrency, 11), 2);
  const result = await fetcher.fetchSubscriptionWithFallback("https://example.com", config, "remote-1", "batch", controller.signal);
  assert.equal(result.content, rawUri);
  assert.deepEqual(calls.map(call => call.requestId), ["batch:1", "batch:2"]);
  assert.equal(calls[1].userAgent, "sing-box/1.15.0");
  assert.equal(calls[0].skipCertificateVerification, true);
  let deliver;
  const waiting = create(() => new Promise(resolve => { deliver = resolve; }));
  const processing = waiting.fetchSubscriptionWithFallback("https://example.com", { ...config, userAgent: "custom" }, "remote-2", "abort", controller.signal);
  controller.abort();
  assert.deepEqual(aborted, ["abort:1"]);
  deliver(rawUri);
  await processing;
});
