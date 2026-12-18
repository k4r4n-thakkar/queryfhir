import type { FhirOperation, ResourceCapability, SearchParam, ServerSummary } from './types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function readOperations(entries: unknown, level: FhirOperation['level']): FhirOperation[] {
  if (!Array.isArray(entries)) return []
  const seen = new Set<string>()
  const operations: FhirOperation[] = []
  for (const entry of entries) {
    if (!isRecord(entry)) continue
    const name = asString(entry.name)?.replace(/^\$/, '')
    if (!name || seen.has(name)) continue
    seen.add(name)
    operations.push({
      name,
      level,
      documentation: asString(entry.documentation),
    })
  }
  operations.sort((a, b) => a.name.localeCompare(b.name))
  return operations
}

export function parseCapability(body: unknown): ServerSummary {
  if (!isRecord(body)) {
    throw new Error('Metadata was not a JSON object.')
  }

  const resourceType = asString(body.resourceType)
  if (resourceType !== 'CapabilityStatement' && resourceType !== 'Conformance') {
    throw new Error('The server did not return a CapabilityStatement. Check that the URL is a FHIR base (it should serve /metadata).')
  }

  const restList = Array.isArray(body.rest) ? body.rest : []
  const serverRest =
    restList.find((entry) => isRecord(entry) && entry.mode === 'server') ?? restList[0]

  const resources: ResourceCapability[] = []
  if (isRecord(serverRest) && Array.isArray(serverRest.resource)) {
    for (const entry of serverRest.resource) {
      if (!isRecord(entry)) continue
      const type = asString(entry.type)
      if (!type) continue

      const interactions = Array.isArray(entry.interaction) ? entry.interaction : []
      const canSearch = interactions.some(
        (interaction) => isRecord(interaction) && interaction.code === 'search-type',
      )

      const seen = new Set<string>()
      const searchParams: SearchParam[] = []
      if (Array.isArray(entry.searchParam)) {
        for (const param of entry.searchParam) {
          if (!isRecord(param)) continue
          const name = asString(param.name)
          if (!name || name === '_count' || seen.has(name)) continue
          seen.add(name)
          searchParams.push({
            name,
            type: asString(param.type) ?? 'string',
            documentation: asString(param.documentation),
          })
        }
      }
      searchParams.sort((a, b) => a.name.localeCompare(b.name))

      resources.push({
        type,
        documentation: asString(entry.documentation),
        searchParams,
        operations: readOperations(entry.operation, 'type'),
        canSearch,
      })
    }
  }

  resources.sort((a, b) => a.type.localeCompare(b.type))

  const software = isRecord(body.software) ? asString(body.software.name) : undefined
  const softwareVersion = isRecord(body.software) ? asString(body.software.version) : undefined
  const implementation = isRecord(body.implementation)
    ? asString(body.implementation.description)
    : undefined

  return {
    fhirVersion: asString(body.fhirVersion) ?? 'unknown',
    software: [software, softwareVersion].filter(Boolean).join(' ') || undefined,
    implementation,
    resources,
    systemOperations: readOperations(isRecord(serverRest) ? serverRest.operation : undefined, 'system'),
  }
}
