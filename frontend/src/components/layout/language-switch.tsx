'use client'

import { Languages } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { useLocale } from '@/i18n/client'
import { LANGUAGE_NAMES, localeCookie } from '@/i18n/config'

/**
 * Switches between English and Arabic (008 contracts/ui.md "Header controls", research R9): shows
 * the other language in its own name, stores the choice in a cookie for a year and renders the same
 * page again on the server in that language.
 */
export function LanguageSwitch() {
  const locale = useLocale()
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const target = locale === 'ar' ? 'en' : 'ar'

  const change = () => {
    document.cookie = localeCookie(target)
    startTransition(() => router.refresh())
  }

  return (
    <Button type="button" variant="ghost" size="sm" onClick={change} disabled={pending} aria-busy={pending}>
      <Languages aria-hidden="true" />
      <span lang={target}>{LANGUAGE_NAMES[target]}</span>
    </Button>
  )
}
