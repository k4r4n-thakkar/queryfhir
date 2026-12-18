import { useEffect, useRef } from 'react'
import type { ExtraParam } from '../fhir/types'
import { placeholderFor } from '../fhir/readable'

type CustomParametersProps = {
  extras: ExtraParam[]
  onExtra: (id: string, patch: Partial<Pick<ExtraParam, 'name' | 'value'>>) => void
  onAddExtra: () => void
  onRemoveExtra: (id: string) => void
}

export function CustomParameters({ extras, onExtra, onAddExtra, onRemoveExtra }: CustomParametersProps) {
  const previousExtraCount = useRef(extras.length)
  const newestName = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (extras.length > previousExtraCount.current) {
      newestName.current?.focus()
    }
    previousExtraCount.current = extras.length
  }, [extras.length])

  return (
    <div className="custom-parameters">
      <p className="group-label">Custom parameters</p>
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
      <button type="button" className="ghost add-param" onClick={onAddExtra}>
        Add custom parameter
      </button>
    </div>
  )
}
