export type PresetServer = {
  id: string
  label: string
  url: string
}

export const CUSTOM_SERVER_ID = 'custom'

export const PRESET_SERVERS: PresetServer[] = [
  {
    id: 'hapi',
    label: 'HAPI FHIR R4 (public)',
    url: 'https://hapi.fhir.org/baseR4',
  },
  {
    id: 'smart',
    label: 'SMART Health IT R4',
    url: 'https://r4.smarthealthit.org',
  },
  {
    id: 'firely',
    label: 'Firely Server R4',
    url: 'https://server.fire.ly/r4',
  },
]

export const LAST_BASE_STORAGE_KEY = 'queryfhir.lastBaseUrl'

export function presetForUrl(url: string): string {
  const match = PRESET_SERVERS.find((preset) => preset.url === url)
  return match?.id ?? CUSTOM_SERVER_ID
}
