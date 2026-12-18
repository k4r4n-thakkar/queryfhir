export type SearchParam = {
  name: string
  type: string
  documentation?: string
}

export type FhirOperation = {
  name: string
  level: 'system' | 'type'
  documentation?: string
}

export type ResourceCapability = {
  type: string
  documentation?: string
  searchParams: SearchParam[]
  operations: FhirOperation[]
  canSearch: boolean
}

export type ServerSummary = {
  fhirVersion: string
  software?: string
  implementation?: string
  resources: ResourceCapability[]
  systemOperations: FhirOperation[]
}

export type ExtraParam = {
  id: string
  name: string
  value: string
}

export type Field = {
  label: string
  value: string
}

export type ReadableCard = {
  resourceType: string
  id?: string
  title: string
  subtitle?: string
  fields: Field[]
  severity?: string
  mode?: string
}

export type ReadablePage = {
  heading: string
  detail?: string
  cards: ReadableCard[]
  nextUrl?: string
  previousUrl?: string
}
