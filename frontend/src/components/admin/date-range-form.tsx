'use client'

import { type FormEvent, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useT } from '@/i18n/client'
import { checkRange } from '@/lib/admin/dashboard/range'

interface DateRangeFormProps {
  /** The page the form reloads with `?from=…&to=…`. */
  action: string
  from: string
  to: string
  /** A message from the server for a range read from the address (shown on its field). */
  error?: { field: 'from' | 'to'; message: string }
}

/**
 * Two Cairo calendar dates in a plain GET form (research R12: native date inputs). The browser
 * checks the API's rules first so a bad range is never requested; the server checks again.
 */
export function DateRangeForm({ action, from, to, error }: Readonly<DateRangeFormProps>) {
  const [problem, setProblem] = useState(error)
  const m = useT().admin.dateRange

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    const data = new FormData(event.currentTarget)
    const result = checkRange({ from: String(data.get('from')), to: String(data.get('to')) }, m)
    if (result.ok) {
      setProblem(undefined)
      return
    }
    event.preventDefault()
    setProblem({ field: result.field, message: result.message })
  }

  const field = (name: 'from' | 'to', label: string, value: string) => {
    const message = problem?.field === name ? problem.message : undefined
    const id = `range-${name}`
    return (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>{label}</Label>
        <Input
          id={id}
          name={name}
          type="date"
          required
          defaultValue={value}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? `${id}-error` : undefined}
        />
        {message && (
          <p id={`${id}-error`} className="text-sm text-destructive">
            {message}
          </p>
        )}
      </div>
    )
  }

  return (
    <form action={action} method="get" onSubmit={onSubmit} noValidate className="flex flex-wrap items-start gap-3" aria-label={m.label}>
      {field('from', m.from, from)}
      {field('to', m.to, to)}
      <Button type="submit" variant="outline" className="mt-6">
        {m.show}
      </Button>
    </form>
  )
}
