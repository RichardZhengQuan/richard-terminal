(() => {
  "use strict";

  const tag = document.currentScript;
  const path = tag?.dataset.landing;
  if (path !== "/" && path !== "/project/neo/") return;
  const canonical = "https://pmrichq.com" + path;
  const endpoint = "https://api.vibeloft.ai/api/v1/telemetry/events";
  const sdkURL = "/visit-assets/vibeloft-0.4.4.090137471593.js";
  const sdkIntegrity = "sha384-Z9OLjEic9v4OjzcmKJ0GcqTSsyUGs2IW7GB01LghQ+KF7xBHzSajOLqMv95jUXVs";
  const { productId, authKey } = tag.dataset;

  function onLanding() {
    const url = new URL(location.href);
    return window === window.top && !url.username && !url.password &&
      url.origin + url.pathname === canonical;
  }

  function canMeasure() {
    const dnt = [navigator.doNotTrack, navigator.msDoNotTrack, window.doNotTrack];
    return onLanding() && document.visibilityState === "visible" &&
      !document.prerendering && !navigator.webdriver && !navigator.globalPrivacyControl &&
      !dnt.some(value => ["1", "yes"].includes(String(value).trim().toLowerCase()));
  }

  if (!onLanding()) return;

  function showPrivacyLink() {
    const links = document.querySelector(path === "/" ? ".foot-in" : ".topnav");
    if (!links || links.querySelector('a[rel="privacy-policy"]')) return;
    const link = document.createElement("a");
    link.href = "/visit-privacy/";
    link.rel = "privacy-policy";
    link.textContent = "Privacy / 隐私";
    links.insertBefore(link, links.lastElementChild);
  }
  if (document.readyState === "complete") showPrivacyLink();
  else window.addEventListener("load", showPrivacyLink, { once: true });

  // The SDK gets a canonical URL, product-scoped storage and one fetch transport.
  // Its device features, clock, crypto and automation signals come from this browser.
  function browserRuntime() {
    const storageKey = "pmrichq." + productId + ".vibeloft.telemetry.device.v1";
    const sdkStorageKey = "vibeloft.telemetry.device.v1";
    let storageAvailable = true;
    let submitted = false;
    function checkStorage(key) {
      if (key !== sdkStorageKey || !canMeasure()) throw new Error("Visit storage unavailable");
    }
    return {
      location: { href: canonical },
      crypto: window.crypto,
      Intl: window.Intl,
      screen: window.screen,
      navigator: {
        language: navigator.language,
        languages: navigator.languages,
        platform: navigator.platform,
        userAgentData: navigator.userAgentData && { platform: navigator.userAgentData.platform },
        hardwareConcurrency: navigator.hardwareConcurrency,
        deviceMemory: navigator.deviceMemory,
        maxTouchPoints: navigator.maxTouchPoints,
        webdriver: navigator.webdriver,
        get doNotTrack() { return navigator.doNotTrack; },
        get msDoNotTrack() { return navigator.msDoNotTrack; },
        get globalPrivacyControl() { return navigator.globalPrivacyControl; },
      },
      localStorage: {
        getItem(key) {
          checkStorage(key);
          try { return window.localStorage.getItem(storageKey); }
          catch { storageAvailable = false; throw new Error("Visit storage unavailable"); }
        },
        setItem(key, value) {
          checkStorage(key);
          try { window.localStorage.setItem(storageKey, value); }
          catch { storageAvailable = false; throw new Error("Visit storage unavailable"); }
        },
      },
      setTimeout: window.setTimeout.bind(window),
      clearTimeout: window.clearTimeout.bind(window),
      queueMicrotask: window.queueMicrotask.bind(window),
      async fetch(url, options) {
        if (url !== endpoint || options?.method !== "POST" || submitted ||
            !storageAvailable || !canMeasure()) throw new Error("Visit unavailable");
        const body = JSON.parse(options.body);
        const [event] = body.events;
        if (body.product_id !== productId || body.auth_key !== authKey ||
            body.events.length !== 1 || event.event_type !== "page_view" ||
            event.page_url !== canonical) throw new Error("Unexpected visit");
        submitted = true;
        return window.fetch(endpoint, {
          method: "POST", body: options.body, headers: { "Content-Type": "application/json" },
          mode: "cors", credentials: "omit", referrerPolicy: "no-referrer",
          redirect: "error", cache: "no-store", keepalive: true,
        });
      },
    };
  }

  async function recordVisit() {
    if (!canMeasure()) return;
    document.removeEventListener("visibilitychange", recordVisit);
    document.removeEventListener("prerenderingchange", recordVisit);
    const once = Symbol.for("pmrichq.landingVisit");
    if (document[once]) return;
    document[once] = true;

    let client;
    try {
      await new Promise((resolve, reject) => {
        const sdk = document.createElement("script");
        sdk.src = sdkURL;
        sdk.integrity = sdkIntegrity;
        sdk.crossOrigin = "anonymous";
        sdk.referrerPolicy = "no-referrer";
        sdk.onload = resolve;
        sdk.onerror = reject;
        document.head.appendChild(sdk);
      });
      if (!canMeasure() || window.VibeLoftTelemetry?.VERSION !== "0.4.4") return;
      client = window.VibeLoftTelemetry.createClient({
        productId, authKey, autoTrack: false,
        respectDoNotTrack: true, respectGlobalPrivacyControl: true,
      }, browserRuntime());
      client.start();
      client.trackPageView();
      await client.flush();
    } catch {
      // Blocked storage, scripts and collection must leave the landing page usable.
    } finally {
      if (client) await client.stop({ flush: false }).catch(() => {});
    }
  }

  if (document.prerendering || document.visibilityState !== "visible") {
    document.addEventListener("prerenderingchange", recordVisit);
    document.addEventListener("visibilitychange", recordVisit);
  } else {
    void recordVisit();
  }
})();
