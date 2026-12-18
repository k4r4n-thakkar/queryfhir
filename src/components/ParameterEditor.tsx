import { useRef, useState } from 'react'
import type { SearchParam } from '../fhir/types'
import { placeholderFor } from '../fhir/readable'

type ParameterEditorProps = {
  searchParams: SearchParam[]
  values: Record<string, string>
  onValue: (name: string, value: string) => void
}

export function ParameterEditor({ searchParams, values, onValue }: ParameterEditorProps) {
  const [selectedName, setSelectedName] = useState('')
  const [draft, setDraft] = useState('')
  const [added, setAdded] = useState<string[]>(() =>
    searchParams.map((param) => param.name).filter((name) => (values[name] ?? '').trim() !== ''),
  )
  const newestValue = useRef<HTMLInputElement>(null)
  const draftInput = useRef<HTMLInputElement>(null)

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
        <p className="hint">This resource did not advertise search parameters. Add one under Custom parameters.</p>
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
          {selected ? (
            <>
              <label className="field">
                <span>Value</span>
                <input
                  ref={draftInput}
                  aria-label="Parameter value"
                  value={draft}
                  placeholder={placeholderFor(selected.type, selected.name)}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      addSelected()
                    }
                  }}
                />
              </label>
              <button type="button" className="primary" onClick={addSelected}>
                Add
              </button>
            </>
          ) : null}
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
      ) : null}
    </div>
  )
}
