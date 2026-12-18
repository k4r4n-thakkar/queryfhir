# Query FHIR — requirements

A browser UI for building and running FHIR search queries against a public test server or any FHIR base URL the user supplies.

This document is the product spec. When behavior changes, update the matching requirement and the revision history in the same change.

## Goal

Let someone who knows a little FHIR, but does not want to hand-write URLs, do all of the following:

1. Choose a known test server or type a FHIR base URL.
2. Read that server's capability statement and pick a resource it supports.
3. See that resource's search parameters and fill them in.
4. Add extra parameters the form did not list.
5. Read the query that will be sent.
6. Run it and read the response as structured cards.
7. Open the same response as FHIR JSON.

## Users

- People exploring a FHIR server (students, implementers, testers).
- No account, no saved login, no write access to the FHIR server.

## Definitions

- **Base URL.** The FHIR server root that serves `/metadata`. Example: `https://hapi.fhir.org/baseR4`. The site root `https://hapi.fhir.org/` is not a base URL.
- **Capability statement.** The `CapabilityStatement` (or legacy `Conformance`) returned by `GET {base}/metadata`.
- **Search parameter.** A named parameter from `CapabilityStatement.rest.resource.searchParam`, or an extra name/value pair the user adds.
- **Operation.** A named FHIR operation from `CapabilityStatement.rest.operation` (system) or `CapabilityStatement.rest.resource.operation` (type). The invocation name is `$` plus `operation.name`.

## Functional requirements

### R1. Server selection

The user can pick a preset test server from a dropdown or choose a custom endpoint and type a base URL.

Preset list for the first version:

| Label | Base URL |
| --- | --- |
| HAPI FHIR R4 (public) | `https://hapi.fhir.org/baseR4` |
| SMART Health IT R4 | `https://r4.smarthealthit.org` |
| Firely Server R4 | `https://server.fire.ly/r4` |

Acceptance:

- Choosing a preset fills the base URL and loads metadata.
- Custom URL is not requested until the user connects (button or Enter).
- The field accepts a URL with or without a scheme; a missing scheme is treated as `https://`.
- Trailing slashes are ignored when comparing and requesting.
- A failed connect shows the server error or OperationOutcome text and does not leave a stale resource list in place.
- The last base URL used is restored on the next visit (local storage).

### R2. Capability statement and resource list

After a successful connect, the app requests `GET {base}/metadata` with `Accept: application/fhir+json` and fills a resource dropdown from `rest.resource[].type` where `rest.mode` is `server` (or the first `rest` entry if mode is absent).

Acceptance:

- The dropdown lists resource types in alphabetical order. There is no separate filter box.
- A successful connect does not show the server software, FHIR version, resource count, or a note about the base URL.
- A response that is not a CapabilityStatement or Conformance is an error.
- Resources that do not advertise `search-type` stay in the list. The form tells the user search may be unsupported. Run is still allowed, because some servers search without listing the interaction.

### R3. Search parameters

When a resource is selected, that resource's `searchParam` entries (deduped by name, sorted by name) go in a dropdown. The dropdown shows the parameter name only. Until a parameter is chosen, that dropdown is the only control on the line: the value field and **Add** are not rendered. Choosing a parameter shows them on the same line. The value field shows an example of that parameter's format as placeholder text. **Add** places the name and the typed value on the form. Each added row shows the parameter name, FHIR search type, documentation when the server sent it, a text input, and a remove control. There is no instructional hint under the dropdown.

Acceptance:

- A parameter already on the form is omitted from the dropdown until it is removed.
- Empty inputs are left out of the query.
- The value field's placeholder hints at the shape of the value for common types (date, token, reference, quantity, number, string, uri). The same hint is on the added row.
- `_id` is the logical resource id from the FHIR search specification (`Patient?_id=23`). Its placeholder is `23`. It does not use the token form `system|code`, because that specification says `_id` has no system.
- There is no parameter filter box.
- Changing resource clears added parameters, their values, extra rows, and the previous result.
- `_count` sits in the Search section with the resource and search parameters (default 20) and is sent on the request, including an operation URL, when it is at least 1. It is not duplicated in the parameter list. Enter in the value field adds the parameter instead of running the query. The number of returned resources follows `_count`.

### R9. Supported operations

Operations and custom parameters sit in their own section, separate from the resource and search-parameter section. The operation dropdown's default choice is **Search**, which keeps the request as a resource search. The other choices come from the capability statement.

Acceptance:

- With a resource selected, the dropdown lists that resource's operations, then system operations. System operations are labeled `(system)`.
- Names are shown with a leading `$` and sorted within each group. Duplicate names at the same level are omitted.
- A type operation requests `GET {base}/{Resource}/$name`. The `$` is written literally, not as `%24`.
- When that request also has a single logical `_id`, the id goes in the path: `GET {base}/{Resource}/{id}/$name`. It is not repeated as `?_id=`. Example: `GET https://hapi.fhir.org/baseR4/Patient/24/$everything`.
- A system operation requests `GET {base}/$name` and does not require a resource.
- Other filled parameter values are still sent on the query string. `_count` is sent as well.
- Changing resource clears a type operation the new resource does not list. A system operation stays selected.
- The query panel updates as the operation changes. Operation documentation and explanatory hints are not shown.

### R4. Additional parameters

The Operations section can add one or more custom name/value rows, including modifiers the capability statement did not list (`name:exact`, `_sort`, `_include`, `_revinclude`, and so on). Advertised parameters are added from the dropdown in the Search section. Custom rows are for names that dropdown does not offer.

Acceptance:

- Each extra row can be removed.
- Blank name or blank value is omitted from the query.
- Extra rows are cleared when the resource changes.

### R5. Query display

The app shows the GET URL it will request, updated as the resource, parameters, extra rows, or `_count` change.

Acceptance:

- The URL is absolute and uses the connected base URL.
- Values are query-encoded.
- The user can copy the URL.
- If the form has changed since the last successful run, the query panel says so.

### R6. Run and human-readable results

During local development and preview, running the query sends GET through the app's same-origin proxy (so browser CORS does not block public servers). The published GitHub Pages build requests the FHIR URL directly. The readable view turns the body into cards.

Acceptance:

- A Bundle lists each `entry.resource`. The header shows `Bundle.total` when present and how many entries are on this page.
- `entry.search.mode` is shown when the server sent it (`match`, `include`, …).
- A single resource is one card. An OperationOutcome lists its issues.
- An empty Bundle says that nothing matched.
- Cards show resource type, id, a short title, and labeled fields. Common types (Patient, Observation, Condition, Encounter, and others) use their usual fields. Other types use a generic reading of top-level values.
- Narrative HTML is not injected into the page.
- When the Bundle has a `next` or `previous` link, the user can load that page. The form's query stays as the user built it. The results header shows which page URL was fetched.
- HTTP errors still show an OperationOutcome in the readable and JSON views when the server returned one.
- The Run control shows a busy state and ignores overlapping responses from older requests.

### R7. JSON tab

Results have two tabs: a human-readable view and the response body as pretty-printed JSON (or raw text if the body was not JSON). The user can copy the JSON.

### R8. Theme

The page opens in dark mode. The user can switch to light mode. That choice is stored in local storage and restored on the next visit. Dark stays the default until the user chooses light.

## Human-readable field rules

Titles prefer a human name, then `name` / `title`, then a code display, then the id.

These resources get explicit fields before the generic filler. Anything not listed still gets a title and generic fields.

| Resource | Title | Fields (when present) |
| --- | --- | --- |
| Patient, Practitioner, RelatedPerson, Person | Human name | Gender, birth date, identifiers, address, phone |
| Organization, Location | Name | Identifiers, type or status, address, phone |
| Observation | Code display | Status, category, value (including components), effective time, subject |
| Condition, Procedure, AllergyIntolerance, DiagnosticReport, ServiceRequest | Code display | Status, subject or patient, and the type's date or onset |
| Encounter | Type or class | Status, class, period, subject |
| MedicationRequest, MedicationStatement | Medication | Status, intent when present, subject, date |
| OperationOutcome | Operation outcome | Each issue's severity, code, and diagnostics or details |

Generic filler skips `resourceType`, `id`, `meta`, `text`, `extension`, `modifierExtension`, `contained`, `implicitRules`, and `language`. Cards cap the field list so a resource does not dump its entire tree. The JSON tab is the full payload.

## Proxy

In development and preview, the browser calls `GET /api/fhir?url={absolute fhir url}`. The dev and preview servers fetch that URL and return the upstream status and body. The GitHub Pages build does not have this proxy. It sends the same GET straight to the FHIR server, which succeeds only when that server allows the browser origin.

Rules:

- Only `http:` and `https:` targets.
- Block link-local cloud metadata hosts (`169.254.169.254`, `metadata.google.internal`).
- Send `Accept: application/fhir+json, application/json;q=0.9`.
- Do not follow a response larger than 15 MB; return an error instead.
- This proxy is a local development aid. Do not expose it on the public internet without an allowlist. It can reach any host the machine can reach, including `localhost`.

## Out of scope

- SMART on FHIR or any other sign-in. No Authorization header in this version.
- Create, update, delete, batch, or transaction.
- `_include` / `_revinclude` as a guided picker. The user can still type those parameters as extra rows. Included resources show up as cards when the server returns them.
- Terminology browsing, validation, or profile rendering.
- Persisting queries beyond the last base URL.
- Rendering XHTML narrative.

## UI

The server and search inputs sit in a band on the left. An arrow control collapses and expands that band: it points left to collapse and right to expand. Collapsing it leaves the query and results using the width. The query and results stay in the main column. Inside the band, Server, Search, and Operations are separate sections. Search holds the resource dropdown, the search-parameter dropdown, the value field and Add button, and `_count`. Operations holds the operation dropdown and custom parameters. Controls are normal form fields (dropdowns, text inputs, buttons). The resource list is a single dropdown. Search parameters are chosen from a dropdown; the value is typed in the field beside it, then placed on the form with Add. The query and JSON use a monospace face. The readable result is a stack of cards. A theme control in the header switches light and dark.

The interface should stay usable on a narrow viewport: the input band stacks above the results, parameter rows stack, and the query wraps.

## Technical notes

- Vite + React + TypeScript.
- No FHIR SDK. Capability parsing and card summaries are local functions so the mapping stays obvious.
- Local FHIR traffic goes through the Vite proxy plugin in `vite.config.ts` (`configureServer` and `configurePreviewServer`). Production fetches the FHIR URL from the browser.
- The published site is `https://k4r4n-thakkar.github.io/queryfhir/`. Vite `base` is `/queryfhir/`. Pushing `main` runs `.github/workflows/pages.yml`, which builds `dist/` and deploys it with GitHub Pages. Pages must use the GitHub Actions source, not the branch root.

## Revision history

| Date | Change |
| --- | --- |
| 2026-12-17 | Initial requirements (R1–R7) and first implementation of the UI, proxy, and readable/JSON results. |
| 2026-12-17 | Search parameters are chosen from a dropdown and added with an Add button (R3, R4). Dark mode is a persisted choice (R8). |
| 2026-12-17 | Resource and parameter filter boxes are removed. The parameter value, with an example placeholder, sits on the same line as the dropdown and Add. Dropdown options show the parameter name only (R2, R3). |
| 2026-12-17 | Dark mode is the default; light mode is an explicit choice (R8). `_id` uses the logical id example `23` (R3). `_count` sits beside Add custom parameter. |
| 2026-12-17 | The resource dropdown and parameter controls share one Search section. |
| 2026-12-17 | GitHub Pages publishes the Vite build from `main` at `/queryfhir/`. Production requests the FHIR server directly; the proxy stays local. |
| 2026-12-17 | The search section lists supported FHIR operations. Search stays the default; choosing an operation calls `$name` (R9). |
| 2026-12-17 | Operation URLs keep a literal `$`. A single `_id` is the instance id in the path (`Patient/24/$everything`), not a query parameter (R9). |
| 2026-12-17 | Server and search inputs sit in a collapsible band on the left. Query and results stay in the main column. |
| 2026-12-17 | The base-URL hint and the connected-server status line are removed (R2). |
| 2026-12-17 | The input band uses a left/right arrow instead of Collapse and Expand labels. |
| 2026-12-17 | `_count` is sent on operation requests as well as searches. Operation hints and the advertised-parameter count are removed. |
| 2026-12-17 | The parameter value field and Add button appear only after a search parameter is selected (R3). |
| 2026-12-17 | The instructional hint under the search-parameter dropdown is removed (R3). |
| 2026-12-17 | Search holds the resource, search parameters, Add, and `_count`. Operations and custom parameters are a separate section (R3, R4, R9). |
