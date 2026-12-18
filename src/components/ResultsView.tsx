import { useState } from 'react'
import { presentResponse } from '../fhir/readable'
import type { ReadableCard } from '../fhir/types'

type ResultsViewProps = {
  body: unknown | null
  error: string | null
  running: boolean
  pageUrl: string | null
  onOpenPage: (url: string) => void
}

export function ResultsView({ body, error, running, pageUrl, onOpenPage }: ResultsViewProps) {
  const [tab, setTab] = useState<'readable' | 'json'>('readable')
  const [copied, setCopied] = useState(false)
  const page = body == null ? null : presentResponse(body)
  const jsonText =
    body == null ? '' : typeof body === 'string' ? body : JSON.stringify(body, null, 2)

  async function copyJson() {
    try {
      await navigator.clipboard.writeText(jsonText)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="panel" aria-labelledby="results-heading">
      <div className="panel-head">
        <h2 id="results-heading">Results</h2>
        <div className="tabs" role="tablist" aria-label="Result format">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'readable'}
            className={tab === 'readable' ? 'tab active' : 'tab'}
            onClick={() => setTab('readable')}
          >
            Readable
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'json'}
            className={tab === 'json' ? 'tab active' : 'tab'}
            onClick={() => setTab('json')}
          >
            FHIR JSON
          </button>
        </div>
      </div>

      {running ? <p className="status-line">Running the query…</p> : null}
      {error ? (
        <p className="banner" role="alert">
          {error}
        </p>
      ) : null}

      {body == null && !running ? (
        <p className="quiet">Run a query to see resources here. The JSON tab shows the raw response.</p>
      ) : null}

      {page && tab === 'readable' ? (
        <div role="tabpanel">
          <div className="results-meta">
            <div>
              <h3>{page.heading}</h3>
              {page.detail ? <p className="quiet">{page.detail}</p> : null}
              {pageUrl ? <p className="page-url">{pageUrl}</p> : null}
            </div>
            <div className="pager">
              {page.previousUrl ? (
                <button type="button" className="ghost" onClick={() => onOpenPage(page.previousUrl!)}>
                  Previous page
                </button>
              ) : null}
              {page.nextUrl ? (
                <button type="button" className="ghost" onClick={() => onOpenPage(page.nextUrl!)}>
                  Next page
                </button>
              ) : null}
            </div>
          </div>
          {page.cards.length === 0 ? null : (
            <ul className="cards">
              {page.cards.map((card, index) => (
                <ResourceCard key={`${card.resourceType}-${card.id ?? index}-${index}`} card={card} />
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {body != null && tab === 'json' ? (
        <div role="tabpanel">
          <div className="json-toolbar">
            <button type="button" className="ghost light" onClick={() => void copyJson()}>
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
          </div>
          <pre className="json-block">{jsonText}</pre>
        </div>
      ) : null}
    </section>
  )
}

function ResourceCard({ card }: { card: ReadableCard }) {
  return (
    <li className="card" data-severity={card.severity}>
      <p className="kicker">
        <span>{card.resourceType}</span>
        {card.id ? <span className="kicker-id">{card.id}</span> : null}
        {card.mode ? <span className="badge">{card.mode}</span> : null}
      </p>
      <h3>{card.title}</h3>
      {card.subtitle ? <p className="subtitle">{card.subtitle}</p> : null}
      {card.fields.length > 0 ? (
        <dl>
          {card.fields.map((field) => (
            <div key={field.label} className="field-row">
              <dt>{field.label}</dt>
              <dd>{field.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </li>
  )
}
