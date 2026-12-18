import { useEffect, useMemo, useRef, useState } from 'react'
import { CustomParameters } from './components/CustomParameters'
import { ParameterEditor } from './components/ParameterEditor'
import { ResultsView } from './components/ResultsView'
import { parseCapability } from './fhir/capability'
import { fetchFhir } from './fhir/client'
import { CUSTOM_SERVER_ID, LAST_BASE_STORAGE_KEY, PRESET_SERVERS, presetForUrl } from './fhir/presets'
import type { ExtraParam, FhirOperation, ServerSummary } from './fhir/types'
import { buildSearchUrl, normalizeBase } from './fhir/url'
import { applyTheme, readTheme, type Theme } from './theme'

function errorBody(error: unknown): unknown {
  if (typeof error === 'object' && error !== null && 'body' in error) {
    return (error as { body?: unknown }).body
  }
  return undefined
}

export default function App() {
  const [presetId, setPresetId] = useState(PRESET_SERVERS[0]?.id ?? CUSTOM_SERVER_ID)
  const [baseInput, setBaseInput] = useState(PRESET_SERVERS[0]?.url ?? '')
  const [connectedBase, setConnectedBase] = useState<string | null>(null)
  const [summary, setSummary] = useState<ServerSummary | null>(null)
  const [connecting, setConnecting] = useState(false)
  const [connectError, setConnectError] = useState<string | null>(null)

  const [resourceType, setResourceType] = useState('')
  const [operationKey, setOperationKey] = useState('')
  const [values, setValues] = useState<Record<string, string>>({})
  const [extras, setExtras] = useState<ExtraParam[]>([])
  const [count, setCount] = useState(20)

  const [running, setRunning] = useState(false)
  const [resultError, setResultError] = useState<string | null>(null)
  const [resultBody, setResultBody] = useState<unknown>(null)
  const [pageUrl, setPageUrl] = useState<string | null>(null)
  const [lastRunUrl, setLastRunUrl] = useState<string | null>(null)
  const [copiedQuery, setCopiedQuery] = useState(false)
  const [theme, setTheme] = useState<Theme>(() => readTheme())
  const [inputsOpen, setInputsOpen] = useState(true)

  const connectSeq = useRef(0)
  const runSeq = useRef(0)
  const didBoot = useRef(false)

  const selected = summary?.resources.find((resource) => resource.type === resourceType) ?? null
  const operationChoices = operationOptions(summary, selected?.operations ?? [])
  const selectedOperation = operationChoices.find((operation) => operation.key === operationKey) ?? null

  const queryUrl = useMemo(() => {
    if (!connectedBase) return ''
    const operationName = selectedOperation?.name ?? ''
    const typeForUrl = selectedOperation?.level === 'system' ? '' : resourceType
    if (!operationName && !typeForUrl) return ''
    return buildSearchUrl(connectedBase, typeForUrl, values, extras, count, operationName)
  }, [connectedBase, resourceType, values, extras, count, selectedOperation])

  const baseDirty = connectedBase != null && normalizeOrNull(baseInput) !== connectedBase
  const stale = lastRunUrl != null && queryUrl !== '' && queryUrl !== lastRunUrl

  useEffect(() => {
    if (didBoot.current) return
    didBoot.current = true
    const saved = window.localStorage.getItem(LAST_BASE_STORAGE_KEY)
    const initial = saved || PRESET_SERVERS[0]?.url || ''
    if (!initial) return
    setBaseInput(initial)
    setPresetId(presetForUrl(initial))
    void connect(initial)
  }, [])

  async function connect(raw: string) {
    const seq = ++connectSeq.current
    let base: string
    try {
      base = normalizeBase(raw)
    } catch (error) {
      setConnecting(false)
      setSummary(null)
      setConnectedBase(null)
      setConnectError(error instanceof Error ? error.message : 'Enter a FHIR base URL.')
      return
    }

    setConnecting(true)
    setConnectError(null)
    try {
      const body = await fetchFhir(`${base}/metadata`)
      if (seq !== connectSeq.current) return
      const parsed = parseCapability(body)
      setSummary(parsed)
      setConnectedBase(base)
      setBaseInput(base)
      setPresetId(presetForUrl(base))
      window.localStorage.setItem(LAST_BASE_STORAGE_KEY, base)
      setResourceType('')
      setOperationKey('')
      setValues({})
      setExtras([])
      setResultBody(null)
      setResultError(null)
      setPageUrl(null)
      setLastRunUrl(null)
    } catch (error) {
      if (seq !== connectSeq.current) return
      setSummary(null)
      setConnectedBase(null)
      setResourceType('')
      setConnectError(error instanceof Error ? error.message : 'Could not load metadata.')
    } finally {
      if (seq === connectSeq.current) setConnecting(false)
    }
  }

  function choosePreset(id: string) {
    setPresetId(id)
    if (id === CUSTOM_SERVER_ID) return
    const preset = PRESET_SERVERS.find((item) => item.id === id)
    if (!preset) return
    setBaseInput(preset.url)
    void connect(preset.url)
  }

  function chooseResource(type: string) {
    const nextResource = summary?.resources.find((resource) => resource.type === type)
    const stillValid =
      operationKey.startsWith('system:') ||
      (nextResource?.operations.some((operation) => operationKey === `type:${operation.name}`) ?? false)
    setResourceType(type)
    if (!stillValid) setOperationKey('')
    setValues({})
    setExtras([])
    setResultBody(null)
    setResultError(null)
    setPageUrl(null)
    setLastRunUrl(null)
  }

  async function runQuery(target: string, fromForm: boolean) {
    const seq = ++runSeq.current
    setRunning(true)
    setResultError(null)
    try {
      const body = await fetchFhir(target)
      if (seq !== runSeq.current) return
      setResultBody(body)
      setPageUrl(target)
      if (fromForm) setLastRunUrl(target)
    } catch (error) {
      if (seq !== runSeq.current) return
      setResultError(error instanceof Error ? error.message : 'The query failed.')
      const body = errorBody(error)
      setResultBody(body === undefined ? null : body)
      setPageUrl(target)
      if (fromForm) setLastRunUrl(target)
    } finally {
      if (seq === runSeq.current) setRunning(false)
    }
  }

  function openPage(url: string) {
    const resolved = pageUrl ? new URL(url, pageUrl).toString() : url
    void runQuery(resolved, false)
  }

  async function copyQuery() {
    if (!queryUrl) return
    try {
      await navigator.clipboard.writeText(queryUrl)
      setCopiedQuery(true)
      window.setTimeout(() => setCopiedQuery(false), 1600)
    } catch {
      setCopiedQuery(false)
    }
  }

  return (
    <div className="page">
      <header className="masthead">
        <div className="masthead-top">
          <p className="eyebrow">FHIR search</p>
          <button
            type="button"
            className="ghost theme-toggle"
            aria-pressed={theme === 'dark'}
            onClick={() => {
              const next: Theme = theme === 'dark' ? 'light' : 'dark'
              setTheme(next)
              applyTheme(next)
            }}
          >
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
        </div>
        <h1>Query FHIR</h1>
        <p className="lede">
          Pick a server, choose a resource, add search parameters, and read the response as cards or raw JSON.
        </p>
      </header>

      <form
        className={inputsOpen ? 'workspace' : 'workspace inputs-collapsed'}
        onSubmit={(event) => {
          event.preventDefault()
          if (!queryUrl || running) return
          void runQuery(queryUrl, true)
        }}
      >
        <aside className="input-band" aria-label="Query inputs">
          <div className="band-head">
            {inputsOpen ? <h2>Inputs</h2> : null}
            <button
              type="button"
              className="ghost band-toggle"
              aria-expanded={inputsOpen}
              aria-controls="input-fields"
              aria-label={inputsOpen ? 'Collapse inputs' : 'Expand inputs'}
              onClick={() => setInputsOpen((open) => !open)}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path
                  d={inputsOpen ? 'M12.5 4.5 L7 10 l5.5 5.5' : 'M7.5 4.5 L13 10 l-5.5 5.5'}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
          <div id="input-fields" hidden={!inputsOpen}>
        <section className="panel" aria-labelledby="server-heading">
          <div className="panel-head">
            <h2 id="server-heading">Server</h2>
          </div>
          <div className="server-grid">
            <label className="field">
              <span>Test server</span>
              <select value={presetId} onChange={(event) => choosePreset(event.target.value)}>
                {PRESET_SERVERS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
                <option value={CUSTOM_SERVER_ID}>Custom endpoint</option>
              </select>
            </label>
            <label className="field grow">
              <span>FHIR base URL</span>
              <input
                value={baseInput}
                spellCheck={false}
                placeholder="https://hapi.fhir.org/baseR4"
                onChange={(event) => {
                  const next = event.target.value
                  setBaseInput(next)
                  const normalized = normalizeOrNull(next)
                  setPresetId(normalized ? presetForUrl(normalized) : CUSTOM_SERVER_ID)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    void connect(baseInput)
                  }
                }}
              />
            </label>
            <button type="button" className="primary" onClick={() => void connect(baseInput)} disabled={connecting}>
              {connecting ? 'Connecting…' : 'Connect'}
            </button>
          </div>
          {connectError ? (
            <p className="banner" role="alert">
              {connectError}
            </p>
          ) : connecting ? (
            <p className="status-line" role="status">
              Loading capability statement…
            </p>
          ) : null}
          {baseDirty ? <p className="hint">This URL is not the connected server yet. Connect to load it.</p> : null}
        </section>

        <section className="panel" aria-labelledby="search-heading">
          <div className="panel-head">
            <h2 id="search-heading">Search</h2>
          </div>
          <label className="field">
            <span>Supported resource</span>
            <select
              value={resourceType}
              disabled={!summary}
              onChange={(event) => chooseResource(event.target.value)}
            >
              <option value="">Select a resource</option>
              {(summary?.resources ?? []).map((resource) => (
                <option key={resource.type} value={resource.type}>
                  {resource.type}
                  {resource.canSearch ? '' : ' (search not listed)'}
                </option>
              ))}
            </select>
          </label>
          {selected?.documentation ? <p className="hint">{selected.documentation}</p> : null}
          {selected && !selected.canSearch && !selectedOperation ? (
            <p className="hint">This resource does not list a search interaction. You can still try the query.</p>
          ) : null}
          {!summary && !connecting ? <p className="quiet">Connect to a server to see the resource types it supports.</p> : null}
          <div className="search-parameters">
            {selected ? (
              <ParameterEditor
                key={selected.type}
                searchParams={selected.searchParams}
                values={values}
                onValue={(name, value) => setValues((current) => ({ ...current, [name]: value }))}
              />
            ) : summary ? (
              <p className="quiet">Choose a resource to see its search parameters.</p>
            ) : null}
            {summary ? (
              <label className="field count-field">
                <span>_count</span>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={count}
                  onChange={(event) => {
                    const next = Number(event.target.value)
                    if (!Number.isFinite(next)) return
                    setCount(Math.min(1000, Math.max(1, Math.floor(next))))
                  }}
                />
              </label>
            ) : null}
          </div>
        </section>

        <section className="panel" aria-labelledby="operations-heading">
          <div className="panel-head">
            <h2 id="operations-heading">Operations</h2>
          </div>
          <label className="field">
            <span>Supported operation</span>
            <select
              value={selectedOperation ? operationKey : ''}
              disabled={!summary}
              onChange={(event) => {
                setOperationKey(event.target.value)
                setResultBody(null)
                setResultError(null)
                setPageUrl(null)
                setLastRunUrl(null)
              }}
            >
              <option value="">Search</option>
              {operationChoices.map((operation) => (
                <option key={operation.key} value={operation.key}>
                  ${operation.name}
                  {operation.level === 'system' ? ' (system)' : ''}
                </option>
              ))}
            </select>
          </label>
          {summary ? (
            <CustomParameters
              extras={extras}
              onExtra={(id, patch) =>
                setExtras((current) => current.map((extra) => (extra.id === id ? { ...extra, ...patch } : extra)))
              }
              onAddExtra={() =>
                setExtras((current) => [...current, { id: crypto.randomUUID(), name: '', value: '' }])
              }
              onRemoveExtra={(id) => setExtras((current) => current.filter((extra) => extra.id !== id))}
            />
          ) : !connecting ? (
            <p className="quiet">Connect to a server to add an operation or a custom parameter.</p>
          ) : null}
        </section>
          </div>
        </aside>

        <div className="workspace-main">
        <section className="panel" aria-labelledby="query-heading">
          <div className="panel-head">
            <h2 id="query-heading">Query</h2>
            <div className="inline-actions">
              <button type="button" className="ghost" onClick={() => void copyQuery()} disabled={!queryUrl}>
                {copiedQuery ? 'Copied' : 'Copy'}
              </button>
              <button type="submit" className="run" disabled={!queryUrl || running || connecting}>
                {running ? 'Running…' : 'Run query'}
              </button>
            </div>
          </div>
          {queryUrl ? <pre className="query-block">GET {queryUrl}</pre> : <p className="quiet">The request URL appears here after you connect and choose a resource.</p>}
          {stale ? <p className="hint">The form has changed since the last run.</p> : null}
        </section>

        <ResultsView
          body={resultBody}
          error={resultError}
          running={running}
          pageUrl={pageUrl}
          onOpenPage={openPage}
        />
        </div>
      </form>
    </div>
  )
}

function operationOptions(
  summary: ServerSummary | null,
  typeOperations: FhirOperation[],
): Array<FhirOperation & { key: string }> {
  const system = summary?.systemOperations ?? []
  return [
    ...typeOperations.map((operation) => ({ ...operation, key: `type:${operation.name}` })),
    ...system.map((operation) => ({ ...operation, key: `system:${operation.name}` })),
  ]
}

function normalizeOrNull(input: string): string | null {
  try {
    return normalizeBase(input)
  } catch {
    return null
  }
}
