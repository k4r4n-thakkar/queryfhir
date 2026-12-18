import { useEffect, useRef, useState } from 'react'
import type { ExtraParam, SearchParam } from '../fhir/types'
import { placeholderFor } from '../fhir/readable'

type ParameterEditorProps = {
  searchParams: SearchParam[]
  values: Record<string, string>
  extras: ExtraParam[]
  count: number
  onValue: (name: string, value: string) => void
  onExtra: (id: string, patch: Partial<Pick<ExtraParam, 'name' | 'value'>>) => void
  onAddExtra: () => void
  onRemoveExtra: (id: string) => void
  onCount: (count: number) => void
}

export function ParameterEditor({
  searchParams,
  values,
  extras,
  count,
  onValue,
  onExtra,
  onAddExtra,
  onRemoveExtra,
  onCount,
}: ParameterEditorProps) {
  const [filter, setFilter] = useState('')
  const previousExtraCount = useRef(extras.length)
  const newestName = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (extras.length > previousExtraCount.current) {
      newestName.current?.focus()
    }
    previousExtraCount.current = extras.length
  }, [extras.length])

  const needle = filter.trim().toLowerCase()
  const visible = needle
    ? searchParams.filter((param) => {
        const haystack = `${param.name} ${param.type} ${param.documentation ?? ''}`.toLowerCase()
        return haystack.includes(needle)
      })
    : searchParams

  return (
    <div className="parameter-editor">
      <div className="split-head">
        <label className="field grow">
          <span>Filter parameters</span>
          <input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="name, type, or description"
          />
        </label>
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
              onCount(Math.min(1000, Math.max(1, Math.floor(next))))
            }}
          />
        </label>
      </div>

      {searchParams.length === 0 ? (
        <p className="quiet">This resource did not advertise search parameters. You can still add your own below.</p>
      ) : visible.length === 0 ? (
        <p className="quiet">No parameters match that filter.</p>
      ) : (
        <ul className="param-list">
          {visible.map((param) => (
            <li key={param.name} className="param">
              <div className="param-label">
                <span className="param-name">{param.name}</span>
                <span className="badge">{param.type}</span>
                {param.documentation ? <p className="param-doc">{param.documentation}</p> : null}
              </div>
              <input
                aria-label={param.name}
                value={values[param.name] ?? ''}
                placeholder={placeholderFor(param.type)}
                onChange={(event) => onValue(param.name, event.target.value)}
              />
            </li>
          ))}
        </ul>
      )}

      {extras.length > 0 ? (
        <ul className="param-list extra-list">
          {extras.map((extra, index) => (
            <li key={extra.id} className="param extra-param">
              <input
                ref={index === extras.length - 1 ? newestName : undefined}
                aria-label={`Extra parameter ${index + 1} name`}
                value={extra.name}
                placeholder="name or name:modifier"
                onChange={(event) => onExtra(extra.id, { name: event.target.value })}
              />
              <input
                aria-label={`Extra parameter ${index + 1} value`}
                value={extra.value}
                placeholder="value"
                onChange={(event) => onExtra(extra.id, { value: event.target.value })}
              />
              <button type="button" className="ghost" onClick={() => onRemoveExtra(extra.id)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <button type="button" className="ghost add-param" onClick={onAddExtra}>
        Add parameter
      </button>
    </div>
  )
}
