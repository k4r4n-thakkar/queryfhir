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

export function buildSearchUrl(
  base: string,
  resourceType: string,
  values: Record<string, string>,
  extras: ExtraParam[],
  count: number,
): string {
  const url = new URL(base)
  const path = url.pathname.replace(/\/$/, '')
  const carried = new URLSearchParams(url.search)
  url.pathname = `${path}/${encodeURIComponent(resourceType)}`
  url.search = ''
  url.hash = ''
  for (const [name, value] of carried) {
    url.searchParams.append(name, value)
  }

  const append = (name: string, value: string) => {
    const trimmedName = name.trim()
    const trimmedValue = value.trim()
    if (!trimmedName || !trimmedValue) return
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
