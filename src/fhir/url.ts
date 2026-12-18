import type { ExtraParam } from './types'

export function normalizeBase(input: string): string {
  let value = input.trim()
  if (!value) {
    throw new Error('Enter a FHIR base URL.')
  }
  if (!/^https?:\/\//i.test(value)) {
    value = `https://${value}`
  }

  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error('That base URL could not be parsed.')
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Base URL must start with http:// or https://.')
  }

  url.hash = ''
  let normalized = url.toString()
  if (normalized.endsWith('/')) {
    normalized = normalized.slice(0, -1)
  }
  return normalized
}

const FHIR_ID = /^[A-Za-z0-9\-.]{1,64}$/

function segment(value: string): string {
  return encodeURIComponent(value)
}

function instanceIdFrom(values: Record<string, string>, extras: ExtraParam[]): string {
  const fromValues = values._id?.trim() ?? ''
  if (FHIR_ID.test(fromValues)) return fromValues
  const fromExtra = extras.find((extra) => extra.name.trim() === '_id' && FHIR_ID.test(extra.value.trim()))
  return fromExtra?.value.trim() ?? ''
}

export function buildSearchUrl(
  base: string,
  resourceType: string,
  values: Record<string, string>,
  extras: ExtraParam[],
  count: number,
  operationName = '',
): string {
  const url = new URL(base)
  const path = url.pathname.replace(/\/$/, '')
  const carried = new URLSearchParams(url.search)
  const operation = operationName.trim().replace(/^\$/, '')
  const instanceId = operation && resourceType ? instanceIdFrom(values, extras) : ''
  const segments = [path]
  if (resourceType) segments.push(segment(resourceType))
  if (instanceId) segments.push(segment(instanceId))
  if (operation) segments.push(`$${segment(operation)}`)
  if (segments.length === 1) return ''
  // Keep "$" literal. encodeURIComponent would turn the operation into %24name.
  url.pathname = segments.join('/')
  url.search = ''
  url.hash = ''
  for (const [name, value] of carried) {
    url.searchParams.append(name, value)
  }

  const append = (name: string, value: string) => {
    const trimmedName = name.trim()
    const trimmedValue = value.trim()
    if (!trimmedName || !trimmedValue) return
    if (instanceId && trimmedName === '_id' && trimmedValue === instanceId) return
    url.searchParams.append(trimmedName, trimmedValue)
  }

  for (const [name, value] of Object.entries(values)) {
    append(name, value)
  }
  for (const extra of extras) {
    append(extra.name, extra.value)
  }
  if (Number.isFinite(count) && count >= 1) {
    url.searchParams.set('_count', String(Math.floor(count)))
  }

  return url.toString()
}
