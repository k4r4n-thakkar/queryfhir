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

- The dropdown lists resource types in alphabetical order.
- A filter box narrows the dropdown by type name. The current selection stays available.
- The status line shows FHIR version, software name when present, and how many resource types were found.
- A response that is not a CapabilityStatement or Conformance is an error.
- Resources that do not advertise `search-type` stay in the list. The form tells the user search may be unsupported. Run is still allowed, because some servers search without listing the interaction.

### R3. Search parameters

When a resource is selected, the app lists that resource's `searchParam` entries (deduped by name, sorted by name). Each row shows the parameter name, FHIR search type, documentation when the server sent it, and a text input.

Acceptance:

- Empty inputs are left out of the query.
- Placeholders hint at the shape of the value for common types (date, token, reference, quantity, number, string, uri).
- A filter box narrows the list by name or documentation.
- Changing resource clears parameter values and the previous result.
- `_count` is a separate control (default 20) and is always sent when it is at least 1. It is not duplicated in the parameter list.

### R4. Additional parameters

The user can add one or more extra name/value rows, including modifiers the capability statement did not list (`name:exact`, `_sort`, `_include`, and so on).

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

Running the query sends GET through the app's same-origin proxy (so browser CORS does not block public servers). The readable view turns the body into cards.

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

The browser calls `GET /api/fhir?url={absolute fhir url}`. The dev and preview servers fetch that URL and return the upstream status and body.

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

Single scrolling page, in this order: server, resource, parameters, query, results. Controls are normal form fields (dropdowns, text inputs, buttons). The query and JSON use a monospace face. The readable result is a stack of cards.

The interface should stay usable on a narrow viewport: panels stack, parameter rows stack, and the query wraps.

## Technical notes

- Vite + React + TypeScript.
- No FHIR SDK. Capability parsing and card summaries are local functions so the mapping stays obvious.
- All FHIR traffic goes through the Vite proxy plugin in `vite.config.ts` (`configureServer` and `configurePreviewServer`).

## Revision history

| Date | Change |
| --- | --- |
| 2026-12-17 | Initial requirements (R1–R7) and first implementation of the UI, proxy, and readable/JSON results. |
