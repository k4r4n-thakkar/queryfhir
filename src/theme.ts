export const THEME_STORAGE_KEY = 'queryfhir-theme'
const THEME_DEFAULT_MARKER = 'queryfhir-theme-default'

export type Theme = 'light' | 'dark'

export function readTheme(): Theme {
  try {
    // Dark is the default. The marker applies that once, including over an earlier saved light theme.
    if (localStorage.getItem(THEME_DEFAULT_MARKER) !== 'dark') {
      localStorage.setItem(THEME_DEFAULT_MARKER, 'dark')
      localStorage.setItem(THEME_STORAGE_KEY, 'dark')
      return 'dark'
    }
    return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark'
  } catch {
    return 'dark'
  }
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Private browsing can block storage. The toggle still applies for this visit.
  }
}
