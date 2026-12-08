import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const read = filename => readFileSync(new URL(filename, import.meta.url), "utf8");
const sites = JSON.parse(read("sites.json"));
const sdk = new vm.Script(read("vibeloft-0.4.4.js"));
const loader = new vm.Script(read("landing.js"));
const origin = "https://pmrichq.com";

// The real pinned SDK runs here. The only available transport records requests in memory.
function scene(path, changes = {}) {
  const scripts = [];
  const requests = [];
  const listeners = new Map();
  const storage = new Map();
  const navigator = { language: "en", languages: ["en"], platform: "test", ...changes.navigator };
  const document = {
    currentScript: { dataset: { landing: path, ...sites[path] } },
    visibilityState: "visible", readyState: "loading",
    addEventListener(key, callback) { listeners.set(key, callback); },
    removeEventListener(key) { listeners.delete(key); },
    createElement() { return {}; },
    head: { appendChild(tag) { scripts.push(tag); } },
    ...changes.document,
  };
  const window = vm.createContext({
    document, navigator, URL, crypto: webcrypto, Intl, TextEncoder, Blob,
    location: new URL(changes.url || origin + path),
    addEventListener() {}, screen: { width: 800, height: 600, colorDepth: 24 },
    setTimeout, clearTimeout, queueMicrotask,
    localStorage: {
      getItem(key) { return storage.get(key) || null; },
      setItem(key, value) { storage.set(key, value); },
    },
    async fetch(url, options) {
      requests.push({ url, options, body: JSON.parse(options.body) });
      return { ok: true, status: 200, async json() { return { code: 0, data: { items: [] } }; } };
    },
    ...changes.window,
  }, { codeGeneration: { strings: false, wasm: false } });
  window.window = window;
  window.self = window;
  window.top = changes.framed ? {} : window;
  const run = () => loader.runInContext(window);
  async function loadSDK() {
    assert.equal(scripts.length, 1);
    const tag = scripts[0];
    assert.match(tag.src, /^\/visit-assets\/vibeloft-0\.4\.4\.[a-f0-9]+\.js$/);
    assert.match(tag.integrity, /^sha384-/);
    assert.equal(tag.referrerPolicy, "no-referrer");
    document.currentScript = tag;
    tag.dataset = {};
    sdk.runInContext(window, { timeout: 60000 });
    document.currentScript = null;
    tag.onload();
    // Crypto for the SDK's device digest and protocol signature is asynchronous.
    for (let i = 0; i < 60 && !requests.length; i++) {
      await new Promise(resolve => setTimeout(resolve, 5));
    }
  }
  return { run, loadSDK, listeners, scripts, requests, storage, window, document };
}

for (const path of Object.keys(sites)) {
  test(path + " reports one canonical visit with its historical product identity", async () => {
    const page = scene(path, { url: origin + path + "?secret=private#private" });
    page.run();
    page.run();
    await page.loadSDK();
    assert.equal(page.requests.length, 1);
    const [{ url, options, body }] = page.requests;
    assert.equal(url, "https://api.vibeloft.ai/api/v1/telemetry/events");
    assert.equal(options.credentials, "omit");
    assert.equal(options.referrerPolicy, "no-referrer");
    assert.equal(options.redirect, "error");
    assert.equal(body.events.length, 1);
    assert.equal(body.events[0].page_url, origin + path);
    assert.equal(body.events[0].event_type, "page_view");
    assert.equal(body.product_id === sites[path].productId && body.auth_key === sites[path].authKey, true);
    assert(!options.body.includes("private"));
    assert.deepEqual([...page.storage.keys()], ["pmrichq." + sites[path].productId + ".vibeloft.telemetry.device.v1"]);
  });
}

test("opt-outs, automation, embedded pages, aliases and other routes never load the SDK", () => {
  for (const changes of [
    { navigator: { globalPrivacyControl: true } }, { navigator: { doNotTrack: "1" } },
    { window: { doNotTrack: "yes" } }, { navigator: { msDoNotTrack: "1" } },
    { navigator: { webdriver: true } }, { framed: true },
    ...["http://pmrichq.com/", "https://www.pmrichq.com/", origin + "/index.html",
      origin + "/visit-privacy/", origin + "/project/neo/", origin + "/project/wrider/"].map(url => ({ url })),
  ]) {
    const page = scene("/", changes);
    page.run();
    assert.equal(page.scripts.length + page.storage.size + page.requests.length, 0);
  }
  for (const pathname of ["/", "/project/neo", "/project/neo/index.html", "/project/neo/details/"]) {
    const page = scene("/project/neo/", { url: origin + pathname });
    page.run();
    assert.equal(page.scripts.length, 0);
  }
});

test("prerender waits for activation and privacy changes win while the SDK loads", async () => {
  const page = scene("/", { document: { prerendering: true, visibilityState: "hidden" } });
  page.run();
  assert.equal(page.scripts.length, 0);
  page.document.prerendering = false;
  page.document.visibilityState = "visible";
  page.listeners.get("visibilitychange")();
  page.window.navigator.globalPrivacyControl = true;
  await page.loadSDK();
  assert.equal(page.requests.length + page.storage.size, 0);
});

test("blocked device storage suppresses the report", async () => {
  const page = scene("/", { window: { localStorage: { getItem() { throw Error("denied"); } } } });
  page.run();
  await page.loadSDK();
  assert.equal(page.requests.length, 0);
});
