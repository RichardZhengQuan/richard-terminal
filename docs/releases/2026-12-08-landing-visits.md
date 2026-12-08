# Portfolio and NEO landing page visits

The VPS export installs a first-party VibeLoft integration on the public portfolio at `/` and the hosted NEO homepage at `/project/neo/`. Each top-level page uses its existing public web identity. The portfolio mapping comes from `3ecf5a8:src/app/layout.tsx`. The NEO mapping comes from `ccbd5da:public/project/neo/index.html`. Both match their respective embeds in the November pre-removal production archive.

The official Web SDK 0.4.4 is vendored byte-for-byte under `scripts/landing-visits/`. Its SHA-256 is `0901374715934a0234cda527cd95fd4d3c66c989fddd672d06c9df3f43d05bf5`, also recorded during the November review. The installer verifies the SDK and both identity mappings before writing. Visitors fetch content-addressed JavaScript from pmrichq.com with SHA-384 Subresource Integrity. An upstream change requires a new review and release.

The adapter checks the actual HTTPS origin, pathname, visible document, automation flag, Do Not Track and Global Privacy Control before starting the SDK. The official SDK creates the visit and device data. The adapter permits one page view for the canonical address, isolates the stored device ID by product, rechecks consent and route before sending, and restricts the transport to the VibeLoft collection endpoint. The first-party bilingual notice at `/visit-privacy/` describes the data and browser opt-outs. Each landing page links to it.

## Reproduce the static patch

`pnpm build:vps` runs the installer on a fresh export. For a release overlay, start with the live `index.html`, `project/neo/index.html` and `project/neo/provenance.json` from the same retained release. Run the following commands at the source revision.

```sh
node --test scripts/landing-visits/landing.test.mjs
node scripts/landing-visits/install.mjs /path/to/staging
```

The installer prints its six output paths. It adds two head elements to each page, clears the retired script's empty HTML comment on NEO, and updates the hosted NEO index checksum. The release process uses the portfolio release lock, verifies the complete baseline and candidate inventories, retains the old directory, and atomically exchanges the `current` symlink. Failed origin checks restore the old link under the same lock.

The offline tests run the pinned SDK against an in-memory transport. A real visit from the registered origin and VibeLoft's acceptance timestamp are separate production checks.
