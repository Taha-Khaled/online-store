import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseTheme, SYSTEM_THEME_SCRIPT, themeCookie } from '@/lib/theme'

function runHeadScript() {
  // The script is a fixed string the layout inlines in <head>; run it as the browser would.
  new Function(SYSTEM_THEME_SCRIPT)()
}

function preferDark(matches: boolean) {
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({ matches: matches && query === '(prefers-color-scheme: dark)' })))
}

afterEach(() => {
  vi.unstubAllGlobals()
  document.documentElement.className = ''
})

describe('parseTheme', () => {
  it.each(['light', 'dark'] as const)('accepts %s', (theme) => {
    expect(parseTheme(theme)).toBe(theme)
  })

  it.each([undefined, null, '', 'Dark', 'system', 'blue'])('ignores %j', (value) => {
    expect(parseTheme(value)).toBeNull()
  })
})

describe('themeCookie', () => {
  it('stores the choice for a year on every page', () => {
    expect(themeCookie('dark')).toBe('theme=dark; Max-Age=31536000; Path=/; SameSite=Lax')
    expect(themeCookie('light')).toBe('theme=light; Max-Age=31536000; Path=/; SameSite=Lax')
  })
})

describe('SYSTEM_THEME_SCRIPT', () => {
  it('turns the page dark when the device prefers dark', () => {
    preferDark(true)
    runHeadScript()
    expect(document.documentElement).toHaveClass('dark')
  })

  it('leaves the page light when the device prefers light', () => {
    preferDark(false)
    runHeadScript()
    expect(document.documentElement).not.toHaveClass('dark')
  })

  it('never throws, so the page still renders, e.g. without matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(runHeadScript).not.toThrow()
    expect(document.documentElement).not.toHaveClass('dark')
  })
})
