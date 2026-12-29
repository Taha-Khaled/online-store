'use client'

import { Moon, Sun } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'
import { themeCookie } from '@/lib/theme'

// The theme is the `dark` class on <html>, set before the first paint (research R8): the toggle reads
// it from there and follows any change to it.

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

const isDark = () => document.documentElement.classList.contains('dark')
const notDarkOnServer = () => false

/**
 * Switches between the light and dark theme (008 contracts/ui.md "Header controls"): at once, with
 * no server round trip, and remembered in a cookie for a year.
 */
export function ThemeToggle() {
  const t = useT().header
  const dark = useSyncExternalStore(subscribe, isDark, notDarkOnServer)

  const toggle = () => {
    document.documentElement.classList.toggle('dark', !dark)
    document.cookie = themeCookie(dark ? 'light' : 'dark')
  }

  return (
    <Button type="button" variant="ghost" size="icon" onClick={toggle} aria-pressed={dark} aria-label={dark ? t.lightMode : t.darkMode}>
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </Button>
  )
}
