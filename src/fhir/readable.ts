import type { Field, ReadableCard, ReadablePage } from './types'

const SKIP_KEYS = new Set([
  'resourceType',
  'id',
  'meta',
  'text',
  'extension',
  'modifierExtension',
  'contained',
  'implicitRules',
  'language',
])

const FIELD_CAP = 14

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function clean(value: string | undefined): string {
  return value?.replace(/\s+/g, ' ').trim() ?? ''
}

function labelize(key: string): string {
  const spaced = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
  if (!spaced) return key
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

function joinParts(parts: Array<string | undefined>, separator = ' '): string {
  return clean(parts.filter(Boolean).join(separator))
}

function formatHumanName(value: unknown): string {
  if (!isRecord(value)) return ''
  if (typeof value.text === 'string' && value.text.trim()) return clean(value.text)
  const prefix = Array.isArray(value.prefix) ? value.prefix.filter((part) => typeof part === 'string') : []
  const given = Array.isArray(value.given) ? value.given.filter((part) => typeof part === 'string') : []
  const suffix = Array.isArray(value.suffix) ? value.suffix.filter((part) => typeof part === 'string') : []
  const family = typeof value.family === 'string' ? value.family : ''
  return joinParts([...prefix, ...given, family, ...suffix].map((part) => String(part)))
}

function formatCoding(value: unknown): string {
  if (!isRecord(value)) return ''
  const display = typeof value.display === 'string' ? value.display : ''
  const code = typeof value.code === 'string' ? value.code : ''
  return clean(display || code)
}

function formatCodeable(value: unknown): string {
  if (!isRecord(value)) return ''
  if (typeof value.text === 'string' && value.text.trim()) return clean(value.text)
  if (Array.isArray(value.coding)) {
    for (const coding of value.coding) {
      const formatted = formatCoding(coding)
      if (formatted) return formatted
    }
  }
  return ''
}

function formatQuantity(value: unknown): string {
  if (!isRecord(value)) return ''
  const comparator = typeof value.comparator === 'string' ? value.comparator : ''
  const amount =
    typeof value.value === 'number' || typeof value.value === 'string' ? String(value.value) : ''
  const unit =
    (typeof value.unit === 'string' && value.unit) ||
    (typeof value.code === 'string' && value.code) ||
    ''
  return clean(`${comparator}${amount} ${unit}`)
}

function formatPeriod(value: unknown): string {
  if (!isRecord(value)) return ''
  const start = typeof value.start === 'string' ? value.start : ''
  const end = typeof value.end === 'string' ? value.end : ''
  if (start && end) return `${start} – ${end}`
  return start || end
}

function formatRange(value: unknown): string {
  if (!isRecord(value)) return ''
  const low = formatQuantity(value.low)
  const high = formatQuantity(value.high)
  if (low && high) return `${low} – ${high}`
  return low || high
}

function formatRatio(value: unknown): string {
  if (!isRecord(value)) return ''
  const numerator = formatQuantity(value.numerator)
  const denominator = formatQuantity(value.denominator)
  if (numerator && denominator) return `${numerator} / ${denominator}`
  return numerator || denominator
}

function formatReference(value: unknown): string {
  if (!isRecord(value)) return ''
  const display = typeof value.display === 'string' ? value.display : ''
  const reference = typeof value.reference === 'string' ? value.reference : ''
  if (display && reference) return `${display} (${reference})`
  return display || reference
}

function formatIdentifier(value: unknown): string {
  if (!isRecord(value)) return ''
  const type = formatCodeable(value.type)
  const idValue = typeof value.value === 'string' ? value.value : ''
  const systemLabel = typeof value.system === 'string' ? value.system : ''
  if (type && idValue) return `${type}: ${idValue}`
  if (idValue && systemLabel) return `${idValue} (${systemLabel})`
  return idValue || type || systemLabel
}

function formatAddress(value: unknown): string {
  if (!isRecord(value)) return ''
  if (typeof value.text === 'string' && value.text.trim()) return clean(value.text)
  const line = Array.isArray(value.line)
    ? value.line.filter((part) => typeof part === 'string').join(' ')
    : ''
  return joinParts(
    [
      line,
      typeof value.city === 'string' ? value.city : '',
      typeof value.state === 'string' ? value.state : '',
      typeof value.postalCode === 'string' ? value.postalCode : '',
      typeof value.country === 'string' ? value.country : '',
    ],
    ', ',
  )
}

function formatContact(value: unknown): string {
  if (!isRecord(value)) return ''
  const system = typeof value.system === 'string' ? value.system : ''
  const use = typeof value.use === 'string' ? value.use : ''
  const point = typeof value.value === 'string' ? value.value : ''
  if (!point) return ''
  const prefix = [use, system].filter(Boolean).join(' ')
  return prefix ? `${prefix}: ${point}` : point
}

function formatAnnotation(value: unknown): string {
  if (!isRecord(value)) return ''
  return typeof value.text === 'string' ? clean(value.text) : ''
}

function looksLike(value: Record<string, unknown>, keys: string[]): boolean {
  return keys.some((key) => key in value)
}

function formatAny(value: unknown, depth = 0): string {
  if (value == null) return ''
  if (typeof value === 'string') return clean(value)
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) {
    const parts = value
      .slice(0, 4)
      .map((item) => formatAny(item, depth + 1))
      .filter(Boolean)
    const extra = value.length > 4 ? ` (+${value.length - 4} more)` : ''
    return parts.length ? `${parts.join('; ')}${extra}` : ''
  }
  if (!isRecord(value) || depth > 2) return ''

  if (typeof value.resourceType === 'string') {
    const name = formatHumanName(value.name) || formatCodeable(value.code) || ''
    return name ? `${value.resourceType}/${String(value.id ?? '')} ${name}`.trim() : String(value.resourceType)
  }

  const specialized =
    formatHumanName(looksLike(value, ['family', 'given', 'text']) && (value.family || value.given) ? value : null) ||
    formatCodeable(looksLike(value, ['coding', 'text']) && (value.coding || value.text) ? value : null) ||
    formatCoding(looksLike(value, ['code', 'system', 'display']) && (value.code || value.display) ? value : null) ||
    formatQuantity(typeof value.value === 'number' && (value.unit || value.code || value.system) ? value : null) ||
    formatPeriod(value.start || value.end ? value : null) ||
    formatReference(value.reference || (value.display && value.type) ? value : null) ||
    formatIdentifier(typeof value.value === 'string' && (value.system || value.type) ? value : null) ||
    formatAddress(value.city || value.line || value.postalCode ? value : null) ||
    formatContact(value.system && typeof value.value === 'string' ? value : null) ||
    formatAnnotation(typeof value.text === 'string' && (value.authorReference || value.time) ? value : null)

  if (specialized) return specialized

  if (typeof value.display === 'string') return clean(value.display)
  if (typeof value.text === 'string') return clean(value.text)
  if (typeof value.name === 'string') return clean(value.name)

  return ''
}

function firstName(value: unknown): string {
  if (Array.isArray(value)) return formatHumanName(value[0]) || formatAny(value)
  return formatHumanName(value) || formatAny(value)
}

function addField(
  fields: Field[],
  used: Set<string>,
  key: string,
  label: string,
  value: unknown,
) {
  if (fields.length >= FIELD_CAP) return
  const formatted = typeof value === 'string' ? clean(value) : formatAny(value)
  if (!formatted || used.has(key)) return
  used.add(key)
  fields.push({ label, value: formatted })
}

function valueX(resource: Record<string, unknown>): string {
  const pairs: Array<[string, (value: unknown) => string]> = [
    ['valueQuantity', formatQuantity],
    ['valueCodeableConcept', formatCodeable],
    ['valueString', (value) => (typeof value === 'string' ? clean(value) : '')],
    ['valueBoolean', (value) => (typeof value === 'boolean' ? String(value) : '')],
    ['valueInteger', (value) => (typeof value === 'number' ? String(value) : '')],
    ['valueDecimal', (value) => (typeof value === 'number' ? String(value) : '')],
    ['valueDateTime', (value) => (typeof value === 'string' ? value : '')],
    ['valueDate', (value) => (typeof value === 'string' ? value : '')],
    ['valueTime', (value) => (typeof value === 'string' ? value : '')],
    ['valueInstant', (value) => (typeof value === 'string' ? value : '')],
    ['valuePeriod', formatPeriod],
    ['valueRange', formatRange],
    ['valueRatio', formatRatio],
    ['valueCoding', formatCoding],
    ['valueReference', formatReference],
    ['valueIdentifier', formatIdentifier],
    ['valueHumanName', formatHumanName],
    ['valueAddress', formatAddress],
  ]

  for (const [key, format] of pairs) {
    if (key in resource) {
      const formatted = format(resource[key])
      if (formatted) return formatted
    }
  }
  return ''
}

function observationValue(resource: Record<string, unknown>): string {
  const direct = valueX(resource)
  if (direct) return direct
  if (!Array.isArray(resource.component)) return ''
  const parts = resource.component
    .map((component) => {
      if (!isRecord(component)) return ''
      const name = formatCodeable(component.code)
      const reading = valueX(component)
      if (name && reading) return `${name}: ${reading}`
      return reading || name
    })
    .filter(Boolean)
  return parts.join('; ')
}

function medicationOf(resource: Record<string, unknown>): string {
  return (
    formatCodeable(resource.medicationCodeableConcept) ||
    formatReference(resource.medicationReference) ||
    formatCodeable(resource.medication) ||
    formatReference(resource.medication)
  )
}

function fillGeneric(resource: Record<string, unknown>, fields: Field[], used: Set<string>) {
  for (const [key, value] of Object.entries(resource)) {
    if (fields.length >= FIELD_CAP) break
    if (SKIP_KEYS.has(key) || used.has(key)) continue
    addField(fields, used, key, labelize(key), value)
  }
}

function phoneOf(resource: Record<string, unknown>, key: string): string {
  const list = resource[key]
  if (!Array.isArray(list)) return formatContact(list)
  const preferred =
    list.find((item) => isRecord(item) && item.system === 'phone') ??
    list.find((item) => isRecord(item) && item.system === 'email') ??
    list[0]
  return formatContact(preferred)
}

export function summarizeResource(resource: Record<string, unknown>, mode?: string): ReadableCard {
  const resourceType = typeof resource.resourceType === 'string' ? resource.resourceType : 'Resource'
  const id = typeof resource.id === 'string' ? resource.id : undefined
  const fields: Field[] = []
  const used = new Set<string>(['resourceType', 'id', 'text', 'meta'])

  let title = id || resourceType
  let subtitle = ''

  switch (resourceType) {
    case 'Patient':
    case 'Practitioner':
    case 'RelatedPerson':
    case 'Person': {
      title = firstName(resource.name) || title
      subtitle = joinParts(
        [
          typeof resource.gender === 'string' ? resource.gender : '',
          typeof resource.birthDate === 'string' ? `born ${resource.birthDate}` : '',
        ],
        ' · ',
      )
      addField(fields, used, 'gender', 'Gender', resource.gender)
      addField(fields, used, 'birthDate', 'Birth date', resource.birthDate)
      addField(fields, used, 'identifier', 'Identifier', resource.identifier)
      addField(fields, used, 'address', 'Address', resource.address)
      addField(fields, used, 'telecom', 'Contact', phoneOf(resource, 'telecom'))
      break
    }
    case 'Organization':
    case 'Location': {
      title = (typeof resource.name === 'string' ? resource.name : '') || title
      addField(fields, used, 'identifier', 'Identifier', resource.identifier)
      addField(fields, used, 'type', 'Type', resource.type)
      addField(fields, used, 'status', 'Status', resource.status)
      addField(fields, used, 'address', 'Address', resource.address)
      addField(fields, used, 'telecom', 'Contact', phoneOf(resource, 'telecom'))
      break
    }
    case 'Observation': {
      title = formatCodeable(resource.code) || title
      subtitle = joinParts(
        [
          typeof resource.status === 'string' ? resource.status : '',
          typeof resource.effectiveDateTime === 'string' ? resource.effectiveDateTime : formatPeriod(resource.effectivePeriod),
        ],
        ' · ',
      )
      addField(fields, used, 'status', 'Status', resource.status)
      addField(fields, used, 'category', 'Category', resource.category)
      addField(fields, used, 'code', 'Code', resource.code)
      addField(fields, used, 'value', 'Value', observationValue(resource))
      for (const key of [
        'component',
        'valueQuantity',
        'valueCodeableConcept',
        'valueString',
        'valueBoolean',
        'valueInteger',
        'valueDecimal',
        'valueDateTime',
        'valuePeriod',
        'valueRange',
        'valueRatio',
        'effectivePeriod',
        'effectiveInstant',
        'effectiveTiming',
      ]) {
        used.add(key)
      }
      addField(fields, used, 'effectiveDateTime', 'Effective', resource.effectiveDateTime ?? resource.effectivePeriod ?? resource.effectiveInstant)
      addField(fields, used, 'subject', 'Subject', resource.subject)
      break
    }
    case 'Condition':
    case 'Procedure':
    case 'AllergyIntolerance':
    case 'DiagnosticReport':
    case 'ServiceRequest':
    case 'Immunization': {
      title = formatCodeable(resource.code ?? resource.vaccineCode) || title
      const when =
        resource.onsetDateTime ??
        resource.onsetPeriod ??
        resource.performedDateTime ??
        resource.performedPeriod ??
        resource.effectiveDateTime ??
        resource.authoredOn ??
        resource.recordedDate ??
        resource.occurrenceDateTime
      subtitle = joinParts(
        [
          formatCodeable(resource.clinicalStatus) || (typeof resource.status === 'string' ? resource.status : ''),
          typeof when === 'string' ? when : formatPeriod(when),
        ],
        ' · ',
      )
      addField(fields, used, 'clinicalStatus', 'Clinical status', resource.clinicalStatus)
      addField(fields, used, 'status', 'Status', resource.status)
      addField(fields, used, 'verificationStatus', 'Verification', resource.verificationStatus)
      addField(fields, used, 'code', 'Code', resource.code ?? resource.vaccineCode)
      addField(fields, used, 'criticality', 'Criticality', resource.criticality)
      addField(fields, used, 'subject', 'Subject', resource.subject ?? resource.patient)
      addField(fields, used, 'onset', 'When', when)
      break
    }
    case 'Encounter': {
      const encounterType = Array.isArray(resource.type) ? resource.type[0] : resource.type
      title = formatCodeable(encounterType) || formatCoding(resource.class) || 'Encounter'
      subtitle = joinParts(
        [
          typeof resource.status === 'string' ? resource.status : '',
          formatPeriod(resource.period),
        ],
        ' · ',
      )
      addField(fields, used, 'status', 'Status', resource.status)
      addField(fields, used, 'class', 'Class', resource.class)
      addField(fields, used, 'type', 'Type', resource.type)
      addField(fields, used, 'period', 'Period', resource.period)
      addField(fields, used, 'subject', 'Subject', resource.subject)
      addField(fields, used, 'serviceProvider', 'Service provider', resource.serviceProvider)
      break
    }
    case 'MedicationRequest':
    case 'MedicationStatement':
    case 'MedicationDispense': {
      title = medicationOf(resource) || title
      subtitle = joinParts(
        [
          typeof resource.status === 'string' ? resource.status : '',
          typeof resource.intent === 'string' ? resource.intent : '',
        ],
        ' · ',
      )
      addField(fields, used, 'status', 'Status', resource.status)
      addField(fields, used, 'intent', 'Intent', resource.intent)
      addField(fields, used, 'medication', 'Medication', medicationOf(resource))
      used.add('medicationCodeableConcept')
      used.add('medicationReference')
      addField(fields, used, 'subject', 'Subject', resource.subject)
      addField(fields, used, 'authoredOn', 'Authored', resource.authoredOn ?? resource.effectiveDateTime)
      break
    }
    case 'DocumentReference': {
      title = formatCodeable(resource.type) || 'Document'
      addField(fields, used, 'status', 'Status', resource.status)
      addField(fields, used, 'type', 'Type', resource.type)
      addField(fields, used, 'category', 'Category', resource.category)
      addField(fields, used, 'date', 'Date', resource.date)
      addField(fields, used, 'subject', 'Subject', resource.subject)
      addField(fields, used, 'description', 'Description', resource.description)
      break
    }
    case 'OperationOutcome': {
      title = 'Operation outcome'
      if (Array.isArray(resource.issue)) {
        resource.issue.slice(0, 6).forEach((issue, index) => {
          if (!isRecord(issue)) return
          const severity = typeof issue.severity === 'string' ? issue.severity : 'info'
          const code = typeof issue.code === 'string' ? issue.code : ''
          const details = isRecord(issue.details) && typeof issue.details.text === 'string' ? issue.details.text : ''
          const diagnostics = typeof issue.diagnostics === 'string' ? issue.diagnostics : ''
          addField(
            fields,
            used,
            `issue-${index}`,
            `Issue ${index + 1}`,
            clean([severity, code, details || diagnostics].filter(Boolean).join(' — ')),
          )
        })
      }
      break
    }
    default: {
      title =
        (typeof resource.title === 'string' ? clean(resource.title) : '') ||
        (typeof resource.name === 'string' ? clean(resource.name) : '') ||
        firstName(resource.name) ||
        formatCodeable(resource.code) ||
        title
      subtitle = typeof resource.status === 'string' ? resource.status : ''
      break
    }
  }

  if (resourceType !== 'OperationOutcome') {
    fillGeneric(resource, fields, used)
  }

  const severity = resourceType === 'OperationOutcome' && Array.isArray(resource.issue)
    ? resource.issue.find((issue) => isRecord(issue) && issue.severity === 'error')
      ? 'error'
      : resource.issue.find((issue) => isRecord(issue) && issue.severity === 'warning')
        ? 'warning'
        : 'information'
    : undefined

  return {
    resourceType,
    id,
    title,
    subtitle: subtitle || undefined,
    fields,
    severity,
    mode,
  }
}

function bundleLink(bundle: Record<string, unknown>, relation: string): string | undefined {
  if (!Array.isArray(bundle.link)) return undefined
  for (const link of bundle.link) {
    if (!isRecord(link)) continue
    if (link.relation === relation && typeof link.url === 'string') return link.url
  }
  return undefined
}

export function presentResponse(body: unknown): ReadablePage {
  if (!isRecord(body)) {
    return {
      heading: 'Response',
      detail: typeof body === 'string' && body.trim() ? 'The server returned text rather than JSON.' : 'The server returned an empty body.',
      cards: [],
    }
  }

  if (body.resourceType === 'Bundle') {
    const entries = Array.isArray(body.entry) ? body.entry : []
    const cards = entries
      .map((entry) => {
        if (!isRecord(entry) || !isRecord(entry.resource)) return null
        const mode = isRecord(entry.search) && typeof entry.search.mode === 'string' ? entry.search.mode : undefined
        return summarizeResource(entry.resource, mode)
      })
      .filter((card): card is ReadableCard => card !== null)

    const total = typeof body.total === 'number' ? body.total : undefined
    const type = typeof body.type === 'string' ? body.type : 'bundle'
    const heading = total != null ? `${total} ${total === 1 ? 'match' : 'matches'}` : `${cards.length} ${cards.length === 1 ? 'resource' : 'resources'}`
    const detail =
      cards.length === 0
        ? 'Nothing on this page matched the query.'
        : `${type} · showing ${cards.length} on this page`

    return {
      heading,
      detail,
      cards,
      nextUrl: bundleLink(body, 'next'),
      previousUrl: bundleLink(body, 'previous'),
    }
  }

  if (typeof body.resourceType === 'string') {
    const card = summarizeResource(body)
    return {
      heading: card.resourceType,
      detail: card.id ? `id ${card.id}` : undefined,
      cards: [card],
    }
  }

  return {
    heading: 'Response',
    detail: 'The JSON did not include a FHIR resourceType.',
    cards: [],
  }
}

export function placeholderFor(type: string, name = ''): string {
  // FHIR R4 search: _id is the logical resource id (Patient?_id=23). It is typed as token,
  // but there is no system|code form.
  if (name === '_id') return '23'
  switch (type) {
    case 'date':
      return 'ge2020-01-01'
    case 'token':
      return 'code or system|code'
    case 'reference':
      return 'Patient/123'
    case 'quantity':
      return 'gt100 or 5.4|http://unitsofmeasure.org|mg'
    case 'number':
      return 'gt5'
    case 'uri':
      return 'http://example.org/id'
    case 'composite':
      return 'part1$value1,part2$value2'
    default:
      return 'value'
  }
}
