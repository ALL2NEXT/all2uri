
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright-core";
import { preview } from "vite";

const testKey = "all2uri.node-test-settings";
const subscriptionKey = "all2uri.subscription-settings";
const rows = "#output-table-body tr[data-node-id]";
const node = "trojan://fixture@first.example.test:443#测试节点";
let server, browser, url;

before(async () => {
  server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
  url = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch({
    channel: process.env.ALL2URI_BROWSER_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chrome"),
  });
});

after(async () => {
  await browser?.close();
  await server?.close();
});

async function app(t, seed = {}) {
  const page = await browser.newPage({ viewport: { width: 1180, height: 780 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  t.after(async () => {
    await page.context().close();
    assert.deepEqual(errors, []);
  });
  page.setDefaultTimeout(6_000);
  await page.addInitScript(({ seed, node }) => {
    for (const [key, value] of Object.entries(seed)) {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    }
    window.settingWrites = [];
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      window.settingWrites.push(key);
      return set.call(this, key, value);
    };
    window.nativeCalls = [];
    window.__TAURI_INTERNALS__ = {
      metadata: { currentWebview: { label: "main" }, currentWindow: { label: "main" } },
      transformCallback: () => 0,
      async invoke(command, args) {
        window.nativeCalls.push({ command, args });
        if (command === "plugin:event|listen") return 0;
        if (command === "run_node_test") {
          return {
            success: true, latencyMs: 1500, downloadMbps: 42,
            entryIps: ["203.0.113.8"], exitIp: "203.0.113.8", cdnTypeDetected: args.request.detectCdnType,
          };
        }
        if (command === "lookup_node_regions") {
          return args.nodes.map(({ id, server }) => ({ id, countryCode: server.startsWith("second") ? "JP" : "US" }));
        }
        if (command === "fetch_subscription") {
          return { content: node, bytes: new TextEncoder().encode(node).length, finalUrl: args.url, usedUserAgent: args.userAgent };
        }
        if (command === "plugin:dialog|open") return "D:/fixtures/custom-geoip.dat";
        throw new Error(`Unexpected native command: ${command}`);
      },
    };
  }, { seed, node });
  await page.goto(url);
  return page;
}

async function openSettings(page, category, subsection) {
  if (!await page.locator("#app-settings-dialog").isVisible()) await page.locator("#settings-button").click();
  if (await page.locator("#settings-detail").isVisible()) await page.locator("#settings-back-home").click();
  await page.locator(`#settings-tab-${category}`).click();
  if (subsection) await subnav(page, subsection);
}

function subnav(page, name) {
  return page.getByRole("navigation", { name: "设置子菜单" }).getByRole("button", { name, exact: true }).click();
}

function closeSettings(page) {
  return page.getByRole("button", { name: "关闭设置" }).click();
}

async function edit(page, id, value) {
  const input = page.locator(`#${id}`);
  await input.fill(String(value));
  await input.press("Enter");
}

function number(page, id, value) {
  return edit(page, `${id}-number`, value);
}

function mode(page, id, title) {
  return page.locator(`#${id} .settings-segments`).getByText(title, { exact: true }).click();
}

function read(page, key) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
}

function nativeCalls(page, command) {
  return page.evaluate((command) => window.nativeCalls.filter((entry) => entry.command === command).map((entry) => entry.args), command);
}

async function convert(page, input, count) {
  await page.locator("#subscription-urls").fill(input);
  await page.locator("#convert-button").click();
  await page.waitForFunction(({ rows, count }) => document.querySelectorAll(rows).length === count &&
    !document.querySelector("#convert-button").disabled, { rows, count });
}

async function probe(page, kind) {
  await page.locator(`[data-node-test-kind="${kind}"]`).click();
  await page.waitForFunction((kind) => window.nativeCalls.some(({ command, args }) =>
    command === "run_node_test" && args.request.kind === kind) &&
    !document.querySelector(`[data-node-test-kind="${kind}"]`).disabled, kind);
  return (await nativeCalls(page, "run_node_test")).findLast(({ request }) => request.kind === kind).request;
}

test("speed settings commit on release, remember both modes and feed the performance probes", async (t) => {
  const page = await app(t, { [testKey]: JSON.stringify({ schemaVersion: 7, tcpingTimeoutMs: 735, tcpingConcurrency: 29 }) });
  await openSettings(page, "speed-test");
  const slider = page.getByRole("slider", { name: "超时", exact: true });
  assert.equal(await slider.inputValue(), "0.735");
  assert.equal(await slider.getAttribute("min"), "0.5");
  assert.equal(await slider.getAttribute("aria-valuetext"), "0.735 秒");
  await slider.press("Home");
  await page.evaluate(() => { window.settingWrites = []; });
  const { x, y, width, height } = await slider.boundingBox();
  await page.mouse.move(x + 8, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width * 0.4, y + height / 2, { steps: 6 });
  assert.ok(Number(await page.locator("#node-test-tcping-timeout-number").inputValue()) > 1);
  assert.equal(await page.evaluate(() => window.settingWrites.length), 0);
  await page.mouse.up();
  assert.deepEqual(await page.evaluate(() => window.settingWrites), [testKey]);
  await number(page, "node-test-tcping-timeout", 0.753);
  assert.equal(await slider.inputValue(), "0.753");

  const tcpingConcurrency = "node-test-tcping-concurrency";
  await number(page, tcpingConcurrency, 72);
  const percent = page.locator(`#${tcpingConcurrency}`).getByRole("radio", { name: "百分比" });
  await percent.press("ArrowRight");
  assert.equal(await page.locator(`#${tcpingConcurrency}-slider`).getAttribute("max"), "32");
  await number(page, tcpingConcurrency, 6);
  await mode(page, tcpingConcurrency, "百分比");
  assert.equal(await page.locator(`#${tcpingConcurrency}-number`).inputValue(), "72");

  await subnav(page, "204 URL");
  await edit(page, "node-test-url204", "https://first.example.test/204");
  await edit(page, "node-test-url204-backup", "https://second.example.test/204");
  await number(page, "node-test-url204-warmup-timeout", 2.75);
  await number(page, "node-test-url204-measurement-timeout", 1.125);
  await mode(page, "node-test-url204-concurrency", "固定数量");
  await number(page, "node-test-url204-concurrency", 12);

  await subnav(page, "带宽测试");
  await edit(page, "node-test-bandwidth-url", "https://first.example.test/download");
  await number(page, "node-test-bandwidth-duration", 4.125);
  await page.locator("#node-test-bandwidth-streams-slider").press("End");
  await mode(page, "node-test-bandwidth-concurrency", "固定数量");
  assert.equal(await page.locator("#node-test-bandwidth-concurrency-slider").getAttribute("max"), "3");
  await number(page, "node-test-bandwidth-concurrency", 2);

  await page.reload();
  await openSettings(page, "speed-test");
  assert.equal(await slider.inputValue(), "0.753");
  await mode(page, tcpingConcurrency, "固定数量");
  assert.equal(await page.locator(`#${tcpingConcurrency}-number`).inputValue(), "6");
  await closeSettings(page);
  await convert(page, node, 1);
  assert.equal((await probe(page, "tcping")).timeoutMs, 753);
  const url204 = await probe(page, "url204");
  assert.equal(url204.url, "https://first.example.test/204");
  assert.equal(url204.backupUrl, "https://second.example.test/204");
  assert.equal(url204.warmupTimeoutMs, 2750);
  assert.equal(url204.measurementTimeoutMs, 1125);
  const bandwidth = await probe(page, "bandwidth");
  assert.equal(bandwidth.url, "https://first.example.test/download");
  assert.equal(bandwidth.durationMs, 4125);
  assert.equal(bandwidth.bandwidthStreams, 8);
  const settings = await read(page, testKey);
  assert.equal(settings.url204Concurrency, 12);
  assert.equal(settings.bandwidthConcurrency, 2);
});

test("link switches preserve dependent values and both kinds of priority list affect requests", async (t) => {
  const page = await app(t);
  await openSettings(page, "ip-link-test");
  await page.locator("#node-test-entry-dns-mode").getByText("自定义 DoH", { exact: true }).click();
  await edit(page, "node-test-entry-dns-url", "https://first.example.test/dns-query");
  await page.locator("#node-test-entry-ip-family").getByText("仅 IPv4", { exact: true }).click();
  await number(page, "node-test-entry-dns-timeout", 4.5);
  await page.locator("#node-test-entry-dns-retries-slider").press("End");
  await page.getByRole("switch", { name: "入口 IP 检测", exact: true }).press("Space");
  assert.ok(await page.locator("#node-test-entry-dns-url").isDisabled());
  assert.equal(await page.locator("#node-test-entry-dns-url").inputValue(), "https://first.example.test/dns-query");
  await page.getByRole("switch", { name: "入口 IP 检测", exact: true }).press("Space");
  assert.ok(await page.locator("#node-test-entry-dns-url").isEnabled());

  const methods = page.locator("#entry-region-methods li");
  await methods.nth(1).locator(".settings-drag-handle").dragTo(methods.nth(0));
  assert.equal((await read(page, "all2uri.entry-region-methods"))[0], "LOCAL_GEOIP");
  await number(page, "entry-region-concurrency", 2048);
  await page.locator("#choose-entry-geoip-database").click();
  await page.waitForFunction(() => localStorage.getItem("all2uri.entry-geoip-database-path") === "D:/fixtures/custom-geoip.dat");
  const geoOption = page.locator("#entry-region-methods").getByRole("checkbox", { name: "本地 GeoIP 数据库" });
  await geoOption.uncheck();
  assert.ok(await page.locator("#choose-entry-geoip-database").isDisabled());
  await geoOption.check();
  await page.getByRole("button", { name: "上移本地 GeoIP 数据库" }).press("Space");
  await page.getByRole("button", { name: "上移本地 GeoIP 数据库" }).press("Space");
  await page.getByRole("switch", { name: "入口地区检测", exact: true }).press("Space");
  assert.ok(await page.locator("#entry-region-concurrency-number").isDisabled());
  await page.getByRole("switch", { name: "入口地区检测", exact: true }).press("Space");
  await page.getByRole("switch", { name: /入口类型检测/ }).press("Space");
  await mode(page, "node-test-entry-concurrency", "固定数量");
  await number(page, "node-test-entry-concurrency", 7);

  await subnav(page, "出口检测");
  const sources = page.locator("#node-test-exit-ip-sources li");
  await page.getByRole("button", { name: "上移ipify 双栈" }).press("Space");
  await sources.nth(1).locator(".settings-drag-handle").dragTo(sources.nth(0));
  assert.deepEqual((await read(page, testKey)).exitIpSources, ["ipify_dual", "ipify_ipv4", "ipify_ipv6"]);
  await number(page, "node-test-exit-ip-timeout", 3.25);
  await page.locator("#node-test-exit-ip-retries-slider").press("End");
  await page.locator("#node-test-exit-ip-family").getByText("仅 IPv6", { exact: true }).click();
  await number(page, "exit-region-concurrency", 105);
  await page.locator("#choose-exit-geoip-database").click();
  await page.locator("#clear-exit-geoip-database").click();
  assert.equal(await page.locator("#exit-geoip-database-name").textContent(), "内置 geoip.dat");
  const exitRegion = page.getByRole("switch", { name: "出口地区检测" });
  await exitRegion.press("Space");
  assert.ok(await page.locator("#exit-region-concurrency-slider").isDisabled());
  await exitRegion.press("Space");
  assert.equal(await page.locator("#exit-region-concurrency-number").inputValue(), "105");
  await mode(page, "node-test-exit-concurrency", "固定数量");
  await number(page, "node-test-exit-concurrency", 5);
  await subnav(page, "流媒体与 AI 解锁");
  await page.getByRole("checkbox", { name: "Netflix", exact: true }).uncheck();
  await mode(page, "node-test-unlock-concurrency", "固定数量");
  await number(page, "node-test-unlock-concurrency", 8);
  await page.locator("#node-test-unlock-request-concurrency-slider").press("End");
  await number(page, "node-test-service-timeout", 6.437);

  await page.reload();
  await openSettings(page, "ip-link-test");
  assert.equal(await page.locator("#entry-region-concurrency-slider").getAttribute("max"), "2048");
  assert.equal(await page.locator("#entry-region-concurrency-number").inputValue(), "2048");
  assert.equal(await page.locator("#entry-geoip-database-name").textContent(), "custom-geoip.dat");
  await subnav(page, "出口检测");
  assert.equal(await sources.first().locator("input").inputValue(), "ipify_dual");
  await closeSettings(page);
  await convert(page, node, 1);
  const region = (await nativeCalls(page, "lookup_node_regions"))[0];
  assert.equal(region.lookupMethod, "LOCAL_GEOIP");
  assert.equal(region.concurrency, 2048);
  assert.equal(region.geoIpDatabasePath, "D:/fixtures/custom-geoip.dat");
  const entry = await probe(page, "entry");
  assert.equal(entry.entryDnsUrl, "https://first.example.test/dns-query");
  assert.equal(entry.entryIpFamily, "ipv4");
  assert.equal(entry.timeoutMs, 4500);
  assert.equal(entry.entryDnsRetries, 5);
  assert.equal(entry.detectCdnType, false);
  const exit = await probe(page, "exit");
  assert.deepEqual(exit.exitIpSources, ["ipify_dual", "ipify_ipv4", "ipify_ipv6"]);
  assert.equal(exit.exitIpFamily, "ipv6");
  assert.equal(exit.timeoutMs, 3250);
  assert.equal(exit.exitIpRetries, 5);
  const unlock = await probe(page, "unlock");
  assert.equal(unlock.timeoutMs, 6437);
  assert.equal(unlock.unlockRequestConcurrency, 12);
  assert.ok(!unlock.unlockServiceIds.includes("netflix"));
});

test("subscription settings retain custom text and open-ended numbers across reloads and requests", async (t) => {
  const page = await app(t);
  await openSettings(page, "remote-fetch");
  await page.getByRole("combobox", { name: "User-Agent" }).selectOption("custom");
  await edit(page, "custom-user-agent", "UI-Test/1.0");
  await page.getByRole("switch", { name: "跳过证书验证" }).press("Space");
  await number(page, "remote-timeout-seconds", 540);
  await number(page, "max-redirects", 123);
  await number(page, "fetch-concurrency", 81);
  await mode(page, "fetch-concurrency", "固定数量");
  await number(page, "fetch-concurrency", 2305);
  assert.equal(await page.locator("#fetch-concurrency-slider").getAttribute("max"), "2305");
  assert.equal(await page.locator("#fetch-concurrency-number").getAttribute("max"), null);
  await mode(page, "fetch-concurrency", "百分比");
  assert.equal(await page.locator("#fetch-concurrency-slider").getAttribute("max"), "100");
  assert.equal(await page.locator("#fetch-concurrency-number").inputValue(), "81");
  await page.getByRole("switch", { name: "远程订阅拉取" }).press("Space");
  assert.ok(await page.getByRole("combobox").isDisabled());
  assert.ok(await page.locator("#fetch-concurrency-slider").isDisabled());
  await closeSettings(page);
  const remote = "https://first.example.test/sub";
  await convert(page, `${node}\n${remote}`, 1);
  assert.equal((await nativeCalls(page, "fetch_subscription")).length, 0);

  await page.reload();
  await openSettings(page, "remote-fetch");
  assert.equal(await page.getByRole("switch", { name: "远程订阅拉取" }).isChecked(), false);
  await page.getByRole("switch", { name: "远程订阅拉取" }).press("Space");
  assert.equal(await page.locator("#custom-user-agent").inputValue(), "UI-Test/1.0");
  await mode(page, "fetch-concurrency", "固定数量");
  assert.equal(await page.locator("#fetch-concurrency-number").inputValue(), "2305");
  assert.deepEqual((await read(page, subscriptionKey)).concurrencyValues, { percent: 81, fixed: 2305 });
  await closeSettings(page);
  await convert(page, remote, 1);
  const [request] = await nativeCalls(page, "fetch_subscription");
  assert.equal(request.userAgent, "UI-Test/1.0");
  assert.equal(request.maxRedirects, 123);
  assert.equal(request.timeoutSeconds, 540);
  assert.equal(request.skipCertificateVerification, false);
});

test("filters, tri-state columns, naming and cleaning affect the output and restore their settings", async (t) => {
  const page = await app(t);
  const other = "vless://123e4567-e89b-12d3-a456-426614174000@second.example.test:443#其他节点";
  await convert(page, `${node}\n${other}`, 2);
  await openSettings(page, "filter");
  const typeFilter = page.getByRole("switch", { name: "启用协议类型筛选" });
  await typeFilter.press("Space");
  const trojan = page.locator("#output-filter-protocol-options").getByRole("checkbox", { name: "Trojan", exact: true });
  await trojan.check();
  await typeFilter.press("Space");
  assert.ok(await trojan.isChecked());
  assert.ok(await trojan.isDisabled());
  await typeFilter.press("Space");
  await page.getByRole("switch", { name: "启用地区筛选" }).press("Space");
  await page.locator("#output-filter-region-options").getByRole("checkbox", { name: /US/ }).check();
  await page.locator("#output-filter-settings-apply").click();
  assert.equal(await page.locator(rows).count(), 1);

  await openSettings(page, "list");
  const group = page.locator('[data-output-column-group="basic"]');
  const master = group.getByRole("checkbox", { name: "显示全部基础信息列" });
  const type = group.getByRole("checkbox", { name: "显示类型列" });
  await type.uncheck();
  assert.equal(await master.evaluate((input) => input.indeterminate), true);
  await master.press("Space");
  assert.ok(await type.isChecked());
  await master.press("Space");
  assert.equal(await master.evaluate((input) => input.indeterminate), false);
  assert.equal(await master.isChecked(), false);
  assert.ok(await group.getByRole("checkbox", { name: "显示转换状态列" }).isChecked());
  assert.equal(await page.locator('col[data-column-key="protocol"]').count(), 0);
  await master.press("Space");
  await type.uncheck();

  await openSettings(page, "rename");
  const preview = page.locator("#rename-preview");
  const oldPreview = await preview.textContent();
  await page.getByRole("checkbox", { name: "自动编号" }).check();
  assert.notEqual(await preview.textContent(), oldPreview);
  await page.getByRole("switch", { name: "直连节点命名简化" }).press("Space");
  await closeSettings(page);
  await page.locator("#batch-rename-button").click();
  assert.match(await page.locator(rows).first().textContent(), /#1/);
  await probe(page, "tcping");

  await openSettings(page, "cleaning");
  await number(page, "clean-tcping-threshold", 1200);
  await number(page, "clean-url204-threshold", 980);
  await number(page, "clean-bandwidth-threshold", 6);
  await closeSettings(page);
  await page.locator("#clean-failed-nodes-button").click();
  assert.equal(await page.locator(rows).count(), 0);

  await page.reload();
  await convert(page, `${node}\n${other}`, 1);
  assert.equal(await page.locator('col[data-column-key="protocol"]').count(), 0);
  await openSettings(page, "list");
  assert.equal(await type.isChecked(), false);
  assert.equal(await master.evaluate((input) => input.indeterminate), true);
  await openSettings(page, "cleaning");
  assert.equal(await page.locator("#clean-tcping-threshold-number").inputValue(), "1200");
  assert.equal(await page.locator("#clean-url204-threshold-number").inputValue(), "980");
  assert.equal(await page.locator("#clean-bandwidth-threshold-number").inputValue(), "6");
  await openSettings(page, "rename");
  assert.ok(await page.getByRole("checkbox", { name: "自动编号" }).isChecked());
  assert.ok(await page.getByRole("switch", { name: "直连节点命名简化" }).isChecked());
});

test("settings navigation and control groups fit the desktop and narrow layouts", async (t) => {
  const page = await app(t);
  for (const width of [1180, 880, 390]) {
    await page.setViewportSize({ width, height: 780 });
    await page.locator("#settings-button").click();
    const search = page.getByRole("searchbox", { name: "查找设置分类" });
    await search.fill("速度测试");
    assert.equal(await page.locator(".settings-home-card:visible").count(), 1);
    await search.fill("");
    for (const category of ["remote-fetch", "speed-test", "ip-link-test", "cleaning", "filter", "list", "rename"]) {
      await openSettings(page, category);
      assert.equal(await page.locator(".settings-subnav-button[aria-current=location]:visible").count(), 1);
      assert.ok(await page.locator("#settings-content").evaluate((element) => element.scrollWidth <= element.clientWidth + 1), `${category} at ${width}px`);
    }
    await page.keyboard.press("Escape");
    assert.ok(!await page.locator("#app-settings-dialog").isVisible());
  }
});
