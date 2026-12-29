import { afterEach, describe, expect, it, vi } from 'vitest'
import { browserLocale } from '@/i18n/browser'

afterEach(() => {
  document.cookie = 'locale=; Max-Age=0; Path=/'
  document.cookie = 'theme=; Max-Age=0; Path=/'
})

describe('browserLocale', () => {
  it('uses the stored choice among other cookies', () => {
    document.cookie = 'theme=dark; Path=/'
    document.cookie = 'locale=ar; Path=/'
    expect(browserLocale()).toBe('ar')
  })

  it("falls back to the browser's languages", () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['ar-EG', 'en'])
    expect(browserLocale()).toBe('ar')
  })

  it('ignores an unknown stored value and defaults to English', () => {
    document.cookie = 'locale=fr; Path=/'
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['fr-FR'])
    expect(browserLocale()).toBe('en')
  })
})
