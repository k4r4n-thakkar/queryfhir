# queryfhir

Build a FHIR search in the browser: pick a test server or your own base URL, load its capability statement, add search parameters from a dropdown, and read the results as cards or JSON. A header control switches light and dark and remembers the choice.

Requirements live in [docs/SPEC.md](docs/SPEC.md). Update that document when behavior changes.

## Run

```bash
npm install
npm run dev
```

Open the printed local URL. The dev server proxies FHIR requests through `/api/fhir`, so browser CORS does not block public servers. `npm run build` typechecks and writes `dist/`. `npm run preview` serves that build with the same proxy.

The proxy is for local use. Do not put it on the public internet without an allowlist.

## GitHub Pages

The public site is [https://k4r4n-thakkar.github.io/queryfhir/](https://k4r4n-thakkar.github.io/queryfhir/). Pushing `main` builds `dist/` and deploys it. In that build the browser calls the FHIR server directly, so the server must allow cross-origin requests. The repository Pages setting must be **GitHub Actions**, not the branch root.

## Preset servers

- HAPI FHIR R4: `https://hapi.fhir.org/baseR4`
- SMART Health IT R4: `https://r4.smarthealthit.org`
- Firely Server R4: `https://server.fire.ly/r4`

Use a FHIR base URL (the path that serves `/metadata`), not a vendor homepage.
