// The light or dark theme (008 research R8; data-model.md "Cookie theme"). Pure: used by the server
// and the browser alike. The choice lives in a cookie; without one, the device setting decides.

export const THEMES = ['light', 'dark'] as const
export type Theme = (typeof THEMES)[number]

export const THEME_COOKIE = 'theme'
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

/** The stored choice, or null when there is none (or it is not one we know). */
export function parseTheme(value: string | undefined | null): Theme | null {
  return (THEMES as readonly (string | undefined | null)[]).includes(value) ? (value as Theme) : null
}

/** The `document.cookie` string that stores the choice for a year. */
export function themeCookie(theme: Theme): string {
  return `${THEME_COOKIE}=${theme}; Max-Age=${ONE_YEAR_SECONDS}; Path=/; SameSite=Lax`
}

/**
 * Runs in `<head>` before the first paint when there is no cookie: dark when the device prefers it,
 * so the wrong theme never flashes (SC-004). Never throws, so the page always renders.
 */
export const SYSTEM_THEME_SCRIPT =
  "try{if(window.matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('dark')}catch(e){}"
