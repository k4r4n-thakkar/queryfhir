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
  const [selectedName, setSelectedName] = useState('')
  const [draft, setDraft] = useState('')
  const [added, setAdded] = useState<string[]>(() =>
    searchParams.map((param) => param.name).filter((name) => (values[name] ?? '').trim() !== ''),
  )
  const previousExtraCount = useRef(extras.length)
  const newestName = useRef<HTMLInputElement>(null)
  const newestValue = useRef<HTMLInputElement>(null)
  const draftInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (extras.length > previousExtraCount.current) {
      newestName.current?.focus()
    }
    previousExtraCount.current = extras.length
  }, [extras.length])

  const byName = new Map(searchParams.map((param) => [param.name, param]))
  const addedSet = new Set(added)
  const remaining = searchParams.filter((param) => !addedSet.has(param.name))
  const selected = byName.get(selectedName)
  const dropdownLabel = remaining.length === 0 ? 'No parameters left to add' : 'Select a parameter'

  function chooseParam(name: string) {
    setSelectedName(name)
    setDraft('')
    if (name) window.setTimeout(() => draftInput.current?.focus(), 0)
  }

  function addSelected() {
    const param = byName.get(selectedName)
    if (!param || addedSet.has(param.name)) return
    setAdded((current) => [...current, param.name])
    onValue(param.name, draft)
    setSelectedName('')
    setDraft('')
  }

  function removeAdded(name: string) {
    setAdded((current) => current.filter((item) => item !== name))
    onValue(name, '')
  }

  return (
    <div className="parameter-editor">
      {searchParams.length === 0 ? (
        <p className="hint">This resource did not advertise search parameters. You can still add your own below.</p>
      ) : (
        <div className="add-row">
          <label className="field">
            <span>Search parameter</span>
            <select value={selectedName} onChange={(event) => chooseParam(event.target.value)}>
              <option value="">{dropdownLabel}</option>
              {remaining.map((param) => (
                <option key={param.name} value={param.name}>
                  {param.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Value</span>
            <input
              ref={draftInput}
              aria-label="Parameter value"
              value={draft}
              disabled={!selected}
              placeholder={selected ? placeholderFor(selected.type, selected.name) : 'Select a parameter'}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && selected) {
                  event.preventDefault()
                  addSelected()
                }
              }}
            />
          </label>
          <button type="button" className="primary" onClick={addSelected} disabled={!selected}>
            Add
          </button>
        </div>
      )}

      {added.length > 0 ? (
        <ul className="param-list">
          {added.map((name) => {
            const param = byName.get(name)
            if (!param) return null
            const isNewest = name === added[added.length - 1]
            return (
              <li key={name} className="param added-param">
                <div className="param-label">
                  <span className="param-name">{param.name}</span>
                  <span className="badge">{param.type}</span>
                  {param.documentation ? <p className="param-doc">{param.documentation}</p> : null}
                </div>
                <input
                  ref={isNewest ? newestValue : undefined}
                  aria-label={param.name}
                  value={values[param.name] ?? ''}
                  placeholder={placeholderFor(param.type, param.name)}
                  onChange={(event) => onValue(param.name, event.target.value)}
                />
                <button type="button" className="ghost" onClick={() => removeAdded(name)}>
                  Remove
                </button>
              </li>
            )
          })}
        </ul>
      ) : searchParams.length > 0 ? (
        <p className="hint">Select a parameter and click Add. Repeat to include more than one.</p>
      ) : null}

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
                placeholder={extra.name.trim() === '_id' ? placeholderFor('token', '_id') : 'value'}
                onChange={(event) => onExtra(extra.id, { value: event.target.value })}
              />
              <button type="button" className="ghost" onClick={() => onRemoveExtra(extra.id)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="custom-row">
        <button type="button" className="ghost add-param" onClick={onAddExtra}>
          Add custom parameter
        </button>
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
    </div>
  )
}
