function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function outcomeMessage(body: unknown): string | null {
  if (!isRecord(body) || body.resourceType !== 'OperationOutcome') return null
  if (!Array.isArray(body.issue)) return 'The server returned an OperationOutcome.'

  const parts = body.issue
    .map((issue) => {
      if (!isRecord(issue)) return ''
      const details = isRecord(issue.details) ? issue.details.text : undefined
      const text = [issue.diagnostics, details, issue.code].find(
        (item) => typeof item === 'string' && item.trim(),
      )
      return typeof text === 'string' ? text.trim() : ''
    })
    .filter(Boolean)

  return parts.join(' ') || 'The server returned an OperationOutcome.'
}

export async function fetchFhir(targetUrl: string, signal?: AbortSignal): Promise<unknown> {
  const endpoint = import.meta.env.DEV
    ? `/api/fhir?url=${encodeURIComponent(targetUrl)}`
    : targetUrl
  const response = await fetch(endpoint, {
    signal,
    headers: import.meta.env.DEV
      ? undefined
      : { Accept: 'application/fhir+json, application/json;q=0.9' },
  })
  const text = await response.text()

  let body: unknown = text
  if (text) {
    try {
      body = JSON.parse(text) as unknown
    } catch {
      body = text
    }
  }

  if (!response.ok) {
    const fromOutcome = outcomeMessage(body)
    const fromProxy =
      isRecord(body) && typeof body.error === 'string' ? body.error : null
    const message =
      fromOutcome || fromProxy || `The server responded with HTTP ${response.status}.`
    const error = new Error(message) as Error & { status?: number; body?: unknown }
    error.status = response.status
    error.body = body
    throw error
  }

  return body
}
