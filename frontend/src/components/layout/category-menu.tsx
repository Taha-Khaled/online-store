'use client'

import { ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'
import type { CategoryNode } from '@/lib/api/types'
import { categoryHref } from '@/lib/catalog/product-query'

/** "Categories" button that opens the category tree (one level of children). */
export function CategoryMenu({ categories }: Readonly<{ categories: CategoryNode[] }>) {
  const { header } = useT()
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  if (categories.length === 0) return null

  return (
    <div ref={rootRef}>
      <Button
        ref={buttonRef}
        variant="ghost"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {header.categories}
        <ChevronDown aria-hidden="true" className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
      </Button>
      <nav
        id={panelId}
        aria-label={header.categories}
        hidden={!open}
        className="absolute inset-x-0 top-full z-40 border-b bg-background shadow-md"
      >
        <ul className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:grid-cols-3">
          {categories.map((parent) => (
            <li key={parent.slug}>
              <Link href={categoryHref(parent.slug)} className="font-semibold hover:underline" onClick={() => setOpen(false)}>
                <bdi>{parent.name}</bdi>
              </Link>
              <ul className="mt-2 flex flex-col gap-1.5 text-sm text-muted-foreground">
                {parent.children.map((child) => (
                  <li key={child.slug}>
                    <Link href={categoryHref(child.slug)} className="hover:text-foreground" onClick={() => setOpen(false)}>
                      <bdi>{child.name}</bdi>
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
