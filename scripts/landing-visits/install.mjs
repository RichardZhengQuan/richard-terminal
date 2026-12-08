import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const sdkHash = "0901374715934a0234cda527cd95fd4d3c66c989fddd672d06c9df3f43d05bf5";
const pairHashes = {
  "/": "f1ce1894c069451f9190981680463d26270ec7404ca9553ccf991a57a29a0e5a",
  "/project/neo/": "254b0380094cd157f42519260a8d370877f034acd15ff42be1f2cfd626e70d75",
};
const digest = (data, algorithm = "sha256", encoding = "hex") =>
  createHash(algorithm).update(data).digest(encoding);

// Both the regular VPS export and the narrow overlay of an existing release use this function.
export async function installLandingVisits(root) {
  const [sites, loader, sdk, notice] = await Promise.all([
    readFile(path.join(here, "sites.json"), "utf8").then(JSON.parse),
    readFile(path.join(here, "landing.js")),
    readFile(path.join(here, "vibeloft-0.4.4.js")),
    readFile(path.join(here, "privacy.html")),
  ]);
  assert.equal(digest(sdk), sdkHash, "Unreviewed VibeLoft SDK");
  const loaderName = "landing." + digest(loader).slice(0, 16) + ".js";
  const integrity = "sha384-" + digest(loader, "sha384", "base64");
  const sdkName = "vibeloft-0.4.4." + sdkHash.slice(0, 12) + ".js";
  assert(loader.includes("/visit-assets/" + sdkName));
  assert(loader.includes("sha384-" + digest(sdk, "sha384", "base64")));
  assert.deepEqual(Object.keys(sites).sort(), Object.keys(pairHashes).sort());

  const files = new Map([
    ["visit-assets/" + loaderName, loader],
    ["visit-assets/" + sdkName, sdk],
    ["visit-privacy/index.html", notice],
  ]);
  const provenancePath = "project/neo/provenance.json";
  const provenance = JSON.parse(await readFile(path.join(root, provenancePath), "utf8"));
  for (const [route, site] of Object.entries(sites)) {
    const { productId, authKey } = site;
    assert.equal(digest(productId + "\n" + authKey), pairHashes[route], "Unexpected product mapping");
    const file = route.slice(1) + "index.html";
    const before = await readFile(path.join(root, file), "utf8");
    const links = '<link rel="privacy-policy" href="/visit-privacy/">';
    const script = '<script async src="/visit-assets/' + loaderName + '" integrity="' + integrity +
      '" crossorigin="anonymous" referrerpolicy="no-referrer" data-landing="' + route +
      '" data-product-id="' + productId + '" data-auth-key="' + authKey + '"></script>';
    const embed = links + script;
    assert(!before.includes("vibeloft.ai/telemetry/"), file + " still contains the retired external script");
    assert.equal(before.split("</head>").length, 2, file + " must have one document head");
    let pristine = before.replace(embed, "");
    if (route === "/project/neo/") {
      // The November release retained this empty placeholder after removing the external tag.
      pristine = pristine.replace("    <!-- VibeLoft: public NEO homepage visits only. -->\n    \n", "");
    }
    assert(!pristine.includes('src="/visit-assets/') && !pristine.includes('data-landing='),
      file + " has an unexpected visit integration");
    const after = pristine.replace("</head>", embed + "</head>");
    if (route === "/project/neo/") {
      assert.equal(provenance.files_sha256["index.html"], digest(before), "NEO source provenance mismatch");
      provenance.files_sha256["index.html"] = digest(after);
      provenance.hosting_adjustments["2026-12-08"] =
        "Measure visits to the exact hosted NEO homepage with the first-party, integrity-pinned VibeLoft integration.";
    }
    files.set(file, after);
  }
  files.set(provenancePath, JSON.stringify(provenance, null, 2) + "\n");
  for (const [relative, data] of files) {
    const destination = path.join(root, relative);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, data);
  }
  return [...files.keys()];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3) throw new Error("Pass the static release directory");
  console.log((await installLandingVisits(path.resolve(process.argv[2]))).join("\n"));
}
